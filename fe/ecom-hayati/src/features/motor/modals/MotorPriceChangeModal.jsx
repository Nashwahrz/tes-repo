import { useEffect, useState } from 'react';
import {
  updateMotorPriceNew,
  getMotorPricesAktifPage,
  errorMessage,
} from '../../../api/authServices';
import Modal from '../../../shared/components/Modal';
import Loading, { Spin } from '../../../shared/components/Loading';
import MotorSelect from '../components/MotorSelect';
import { formatRp, formatThousands } from '../utils/formatters';

const toDigits = (val) => String(Math.round(Number(val) || 0));

const isRowChanged = (r) =>
  r.harga_kosong !== r.orig_harga_kosong ||
  r.bbn_tnkb_hitam !== r.orig_bbn_tnkb_hitam ||
  r.bbn_tnkb_merah !== r.orig_bbn_tnkb_merah;

export default function MotorPriceChangeModal({ onSuccess, onClose }) {
  const [itemCode, setItemCode] = useState('');
  const [rows, setRows] = useState([]);
  const [loadingPrices, setLoadingPrices] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!itemCode) {
      setRows([]);
      return undefined;
    }

    let active = true;
    setLoadingPrices(true);
    setFormError('');
    getMotorPricesAktifPage({ item_code: itemCode, per_page: 100 })
      .then((res) => {
        if (!active) return;
        const sorted = [...(res.rows || [])].sort(
          (a, b) => Number(b.tahun_produksi) - Number(a.tahun_produksi),
        );
        setRows(
          sorted.map((p) => ({
            id: p.id,
            tahun_produksi: p.tahun_produksi,
            harga_kosong: toDigits(p.harga_kosong),
            bbn_tnkb_hitam: toDigits(p.bbn_tnkb_hitam),
            bbn_tnkb_merah: toDigits(p.bbn_tnkb_merah),
            orig_harga_kosong: toDigits(p.harga_kosong),
            orig_bbn_tnkb_hitam: toDigits(p.bbn_tnkb_hitam),
            orig_bbn_tnkb_merah: toDigits(p.bbn_tnkb_merah),
          })),
        );
      })
      .catch((err) => {
        if (active) setFormError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoadingPrices(false);
      });

    return () => { active = false; };
  }, [itemCode]);

  const setRowField = (tahun, key) => (e) => {
    const digits = e.target.value.replace(/\D/g, '');
    setRows((prev) =>
      prev.map((row) => (row.tahun_produksi === tahun ? { ...row, [key]: digits } : row)),
    );
    setFormError('');
  };

  const changedRows = rows.filter(isRowChanged);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!itemCode) {
      setFormError('Unit motor wajib dipilih.');
      return;
    }
    if (changedRows.length === 0) {
      setFormError('Belum ada perubahan harga pada tahun mana pun.');
      return;
    }

    const invalidRow = changedRows.find(
      (r) => r.harga_kosong === '' || r.bbn_tnkb_hitam === '' || r.bbn_tnkb_merah === '',
    );
    if (invalidRow) {
      setFormError(`Semua nominal harga pada tahun ${invalidRow.tahun_produksi} wajib diisi.`);
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      const updatedItems = [];
      for (const row of changedRows) {
        const res = await updateMotorPriceNew({
          item_code: itemCode.trim().toUpperCase(),
          tahun_produksi: Number(row.tahun_produksi),
          harga_kosong: Number(row.harga_kosong),
          bbn_tnkb_hitam: Number(row.bbn_tnkb_hitam),
          bbn_tnkb_merah: Number(row.bbn_tnkb_merah),
        });
        if (res?.data) updatedItems.push(res.data);
      }
      onSuccess?.({
        item_code: itemCode.trim().toUpperCase(),
        updatedItems,
      });
      onClose?.();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal onClose={saving ? undefined : onClose} dismissOnBackdrop={!saving}>
      <div className="dash-modal-head">
        <h3>Pembaruan Harga Motor</h3>
        {!saving && (
          <button
            type="button"
            data-testid="btn-motor-price-change-close"
            className="dash-modal-close"
            onClick={onClose}
            aria-label="Tutup"
            title="Tutup"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        )}
      </div>

      {formError && (
        <div style={{ padding: '10px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6, color: '#dc2626', fontSize: '0.9em', margin: '10px 0' }}>
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ marginTop: 12 }}>
        <MotorSelect
          id="price-change-item-code"
          data-testid="price-change-item-code"
          label="Pilih Unit Motor"
          value={itemCode}
          onChange={(code) => {
            setItemCode(code);
            setFormError('');
          }}
          onError={setFormError}
        />

        {itemCode && (
          <div style={{ marginTop: 12 }}>
            {loadingPrices ? (
              <Loading rows={3} />
            ) : rows.length === 0 ? (
              <p className="dash-empty" style={{ margin: '8px 0' }}>
                Belum ada data harga aktif untuk unit motor ini.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: 380, overflowY: 'auto', paddingRight: 2 }}>
                {rows.map((row) => {
                  const modified = isRowChanged(row);
                  const rowOtrHitam = (Number(row.harga_kosong) || 0) + (Number(row.bbn_tnkb_hitam) || 0);
                  const rowOtrMerah = (Number(row.harga_kosong) || 0) + (Number(row.bbn_tnkb_merah) || 0);
                  return (
                    <div
                      key={row.id}
                      data-testid={`price-change-card-${row.tahun_produksi}`}
                      style={{
                        padding: 12,
                        borderRadius: 8,
                        border: `1px solid ${modified ? '#86efac' : '#e2e8f0'}`,
                        background: modified ? '#f0fdf4' : '#f8fafc',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <strong>Tahun Produksi {row.tahun_produksi}</strong>
                        <span
                          style={{
                            fontSize: '0.75em',
                            fontWeight: 600,
                            padding: '2px 8px',
                            borderRadius: 4,
                            background: modified ? '#16a34a' : '#e2e8f0',
                            color: modified ? '#fff' : '#475569',
                          }}
                        >
                          {modified ? 'Diubah' : 'Tidak berubah'}
                        </span>
                      </div>

                      <div className="dash-field" style={{ marginBottom: 8 }}>
                        <label htmlFor={`price-kosong-${row.tahun_produksi}`}>Harga Kosong</label>
                        <input
                          id={`price-kosong-${row.tahun_produksi}`}
                          data-testid={`price-kosong-${row.tahun_produksi}`}
                          type="text"
                          inputMode="numeric"
                          className="dash-input"
                          value={formatThousands(row.harga_kosong)}
                          onChange={setRowField(row.tahun_produksi, 'harga_kosong')}
                        />
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 12px' }}>
                        <div className="dash-field" style={{ marginBottom: 6 }}>
                          <label htmlFor={`price-bbn-hitam-${row.tahun_produksi}`}>BBN TNKB Hitam</label>
                          <input
                            id={`price-bbn-hitam-${row.tahun_produksi}`}
                            data-testid={`price-bbn-hitam-${row.tahun_produksi}`}
                            type="text"
                            inputMode="numeric"
                            className="dash-input"
                            value={formatThousands(row.bbn_tnkb_hitam)}
                            onChange={setRowField(row.tahun_produksi, 'bbn_tnkb_hitam')}
                          />
                        </div>

                        <div className="dash-field" style={{ marginBottom: 6 }}>
                          <label htmlFor={`price-bbn-merah-${row.tahun_produksi}`}>BBN TNKB Merah</label>
                          <input
                            id={`price-bbn-merah-${row.tahun_produksi}`}
                            data-testid={`price-bbn-merah-${row.tahun_produksi}`}
                            type="text"
                            inputMode="numeric"
                            className="dash-input"
                            value={formatThousands(row.bbn_tnkb_merah)}
                            onChange={setRowField(row.tahun_produksi, 'bbn_tnkb_merah')}
                          />
                        </div>
                      </div>

                      <div style={{ fontSize: '0.84em', color: '#475569', display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                        <span>OTR Hitam: <strong>{formatRp(rowOtrHitam)}</strong></span>
                        <span>OTR Merah: <strong>{formatRp(rowOtrMerah)}</strong></span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="dash-modal-actions" style={{ marginTop: 18 }}>
          <button
            type="button"
            data-testid="btn-motor-price-change-cancel"
            className="dash-btn outline"
            onClick={onClose}
            disabled={saving}
          >
            Batal
          </button>
          <button
            type="submit"
            data-testid="btn-motor-price-change-submit"
            className="dash-btn solid"
            disabled={saving || loadingPrices || changedRows.length === 0}
          >
            {saving ? <Spin /> : `Simpan Perubahan (${changedRows.length})`}
          </button>
        </div>
      </form>
    </Modal>
  );
}
