import { useEffect, useMemo, useState } from 'react';
import {
  getHistoryDistributeUnit,
  confirmDistributionMotorUnits,
  returnDistributionMotorUnits,
  errorMessage,
} from '../../../../../api/authServices';
import Modal from '../../../../../shared/components/Modal';
import Loading, { Spin } from '../../../../../shared/components/Loading';
import Icon from '../../../../../shared/components/Icon';
import MotorFilterToolbar, { useMotorFilter } from '../../../components/MotorFilterToolbar';

const mapDistUnitRow = (u) => {
  const unit = u.unit ?? {};
  const motor = unit.motor ?? {};
  return {
    marketName: motor.market_name ?? '',
    color: motor.color_description ?? '',
    searchText: `${unit.item_code ?? ''} ${motor.market_name ?? ''} ${motor.color_description ?? ''} ${unit.nomor_rangka ?? ''} ${unit.nomor_mesin ?? ''}`,
  };
};

export default function MotorDistributionConfirmModal({
  target,
  canConfirm = true,
  canReturn = true,
  onSuccess,
  onClose,
}) {
  const batchCode = target?.batch_code || '';

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [decisions, setDecisions] = useState({});
  const [batchNote, setBatchNote] = useState('');

  const {
    search,
    setSearch,
    marketFilter,
    setMarketFilter,
    colorFilter,
    setColorFilter,
    marketOptions,
    colorOptions,
    filteredRows,
    resetFilters,
  } = useMotorFilter(rows, mapDistUnitRow);

  const loadUnits = async () => {
    if (!batchCode) return;
    setLoading(true);
    setError('');
    try {
      const res = await getHistoryDistributeUnit(batchCode);
      setRows(res.rows);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setDecisions({});
    setBatchNote('');
    resetFilters();
    loadUnits();
  }, [batchCode]);

  const getUnitId = (u, idx) => u.motor_unit_id ?? u.id ?? idx;

  const setUnitDecision = (unitId, patch) => {
    setDecisions((prev) => {
      const cur = prev[unitId] ?? { id: unitId, action: 'ACC', note: '' };
      return {
        ...prev,
        [unitId]: { ...cur, id: unitId, ...patch },
      };
    });
  };

  const resetAllAcc = () => {
    setDecisions((prev) => {
      const next = {};
      Object.entries(prev).forEach(([k, val]) => {
        if (val.note?.trim()) {
          next[k] = { ...val, action: 'ACC' };
        }
      });
      return next;
    });
  };

  const summary = useMemo(() => {
    const entries = Object.values(decisions);
    const returnCount = entries.filter((e) => e.action === 'RETURN').length;
    const notedCount = entries.filter((e) => e.note?.trim()).length;
    const totalLoaded = rows.length;
    const accCount = Math.max(0, totalLoaded - returnCount);
    return { returnCount, notedCount, accCount, totalLoaded };
  }, [decisions, rows.length]);

  const submitConfirm = async (forceAccAll = false) => {
    if (!batchCode) return;

    const entries = Object.values(decisions);
    if (!forceAccAll) {
      const missingReturnNote = entries.find((e) => e.action === 'RETURN' && !e.note?.trim());
      if (missingReturnNote) {
        setError('Harap isi catatan alasan return untuk setiap unit yang dipilih Return.');
        return;
      }
    }

    setSubmitting(true);
    setError('');
    try {
      const returnedEntries = forceAccAll ? [] : entries.filter((e) => e.action === 'RETURN');
      let lastRes = null;

      if (returnedEntries.length > 0) {
        lastRes = await returnDistributionMotorUnits({
          batch_code: batchCode,
          motor_unit_ids: returnedEntries.map((e) => e.id),
          reason: returnedEntries.map((e) => e.note.trim()).join('; '),
          items: returnedEntries.map((e) => ({
            motor_unit_id: e.id,
            reason: e.note.trim(),
          })),
        });
      }

      if (summary.accCount > 0 || returnedEntries.length === 0) {
        const payload = batchNote.trim() ? { catatan: batchNote.trim() } : {};
        lastRes = await confirmDistributionMotorUnits(payload, batchCode);
      }

      onSuccess?.(lastRes);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (!target) return null;

  return (
    <Modal
      onClose={submitting ? undefined : onClose}
      dismissOnBackdrop={!submitting}
      style={{ maxWidth: 920, width: '95vw' }}
    >
      <div className="dash-modal-head">
        <div>
          <h3>Konfirmasi & Cek Unit Distribusi</h3>
          <div
            className="acc-muted"
            style={{ fontSize: 12.5, marginTop: 2 }}
          >
            Batch <strong>{batchCode}</strong>
            {target.dealer_name ? ` · ${target.dealer_name}` : ''} ({target.total_units ?? 0} unit)
          </div>
        </div>
        {!submitting && (
          <button
            type="button"
            data-testid="btn-motor-dist-confirm-close"
            className="dash-modal-close"
            onClick={onClose}
            aria-label="Tutup"
            title="Tutup"
          >
            <Icon
              name="close"
              size={16}
              strokeWidth={2.2}
            />
          </button>
        )}
      </div>

      {error && (
        <div
          className="motor-alert-error"
          style={{ marginTop: 10 }}
        >
          {error}
        </div>
      )}

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          marginTop: 12,
          marginBottom: 8,
        }}
      >
        <div style={{ fontSize: 13, color: '#334155' }}>
          Default semua unit berstatus <strong>ACC (Terima)</strong>. Ubah ke <strong>Return</strong> dan isi catatan jika ada unit yang cacat/bermasalah.
        </div>
        {summary.returnCount > 0 && (
          <button
            type="button"
            className="dash-btn outline sm"
            onClick={resetAllAcc}
            disabled={submitting}
          >
            Reset ke ACC Semua
          </button>
        )}
      </div>

      {loading ? (
        <Loading rows={4} />
      ) : rows.length === 0 ? (
        <p className="dash-empty">Daftar unit untuk batch ini belum tersedia. Anda tetap dapat langsung mengonfirmasi penerimaan batch.</p>
      ) : (
        <>
          <MotorFilterToolbar
            style={{ marginBottom: 10 }}
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Cari nama motor, warna, kode, rangka, atau mesin..."
            searchTestId="input-dist-confirm-search"
            marketFilter={marketFilter}
            marketOptions={marketOptions}
            onMarketChange={setMarketFilter}
            marketTestId="select-dist-confirm-market"
            colorFilter={colorFilter}
            colorOptions={colorOptions}
            onColorChange={setColorFilter}
            colorTestId="select-dist-confirm-color"
          />

          {filteredRows.length === 0 ? (
            <p className="dash-empty">Unit motor tidak ditemukan.</p>
          ) : (
            <div
              className="dash-table-wrap"
              style={{ maxHeight: 340, overflowY: 'auto' }}
            >
              <table className="dash-table">
                <thead>
                  <tr>
                    <th style={{ width: 44, textAlign: 'center' }}>No</th>
                    <th>Motor & Warna</th>
                    <th>No. Rangka / Mesin</th>
                    <th style={{ width: 175, textAlign: 'center' }}>Keputusan</th>
                    <th style={{ width: 220 }}>Catatan Unit</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((u, idx) => {
                const unit = u.unit ?? {};
                const motor = unit.motor ?? {};
                const unitId = getUnitId(u, idx);
                const dec = decisions[unitId] ?? {
                  id: unitId,
                  action: canConfirm ? 'ACC' : 'RETURN',
                  note: '',
                };
                const isReturn = dec.action === 'RETURN';
                const itemCode = unit.item_code || '-';
                const marketName = motor.market_name || itemCode;
                const colorDesc = motor.color_description || '';
                const noRangka = unit.nomor_rangka || '-';
                const noMesin = unit.nomor_mesin || '-';

                return (
                  <tr
                    key={unitId}
                    style={{
                      background: isReturn ? '#fef2f2' : undefined,
                    }}
                  >
                    <td
                      style={{ textAlign: 'center' }}
                      className="acc-muted"
                    >
                      {idx + 1}
                    </td>
                    <td>
                      <div>
                        <strong>{marketName}</strong>
                      </div>
                      <div className="acc-muted motor-subtext">
                        {itemCode}
                        {colorDesc ? ` · ${colorDesc}` : ''}
                      </div>
                    </td>
                    <td>
                      <div className="motor-nowrap">
                        Rangka: <strong>{noRangka}</strong>
                      </div>
                      <div className="acc-muted motor-subtext motor-nowrap">Mesin: {noMesin}</div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', justifyContent: 'center', gap: 6 }}>
                        {canConfirm && (
                          <button
                            type="button"
                            data-testid={`btn-unit-acc-${unitId}`}
                            className={`dash-btn sm ${!isReturn ? 'ok' : 'ok-outline'}`}
                            disabled={submitting}
                            onClick={() => setUnitDecision(unitId, { action: 'ACC' })}
                          >
                            ACC
                          </button>
                        )}
                        {canReturn && (
                          <button
                            type="button"
                            data-testid={`btn-unit-return-${unitId}`}
                            className={`dash-btn sm ${isReturn ? 'danger' : 'danger-outline'}`}
                            disabled={submitting}
                            onClick={() => setUnitDecision(unitId, { action: 'RETURN' })}
                          >
                            Return
                          </button>
                        )}
                      </div>
                    </td>
                    <td>
                      <input
                        type="text"
                        data-testid={`input-unit-note-${unitId}`}
                        className="dash-input"
                        style={{ marginBottom: 0, padding: '5px 8px', fontSize: 12.5 }}
                        maxLength={255}
                        value={dec.note}
                        disabled={submitting}
                        placeholder={isReturn ? 'Wajib: alasan return...' : 'Catatan unit (opsional)...'}
                        onChange={(e) => setUnitDecision(unitId, { note: e.target.value })}
                      />
                    </td>
                  </tr>
                );
              })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      <div
        className="dash-field"
        style={{ marginTop: 12, marginBottom: 0 }}
      >
        <label htmlFor="motor-dist-confirm-note">Catatan Batch (Opsional)</label>
        <textarea
          id="motor-dist-confirm-note"
          data-testid="input-motor-dist-confirm-note"
          className="dash-input"
          style={{ marginBottom: 0 }}
          rows={2}
          maxLength={255}
          value={batchNote}
          disabled={submitting}
          onChange={(e) => setBatchNote(e.target.value)}
          placeholder="Catatan penerimaan batch secara keseluruhan (opsional)..."
        />
      </div>

      <div
        className="dash-modal-actions"
        style={{
          marginTop: 14,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div style={{ fontSize: 12.5, color: '#475569' }}>
          ACC: <strong>{summary.accCount}</strong> · Return: <strong style={{ color: summary.returnCount > 0 ? '#b91c1c' : undefined }}>{summary.returnCount}</strong>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            data-testid="btn-motor-dist-confirm-cancel"
            className="dash-btn outline"
            onClick={onClose}
            disabled={submitting}
          >
            Batal
          </button>
          {summary.returnCount > 0 ? (
            <button
              type="button"
              data-testid="btn-motor-dist-confirm-submit"
              className="dash-btn ok"
              disabled={submitting}
              onClick={() => submitConfirm(false)}
            >
              {submitting ? <Spin /> : `Konfirmasi (${summary.accCount} ACC, ${summary.returnCount} Return)`}
            </button>
          ) : (
            <button
              type="button"
              data-testid="btn-motor-dist-confirm-submit"
              className="dash-btn ok"
              disabled={submitting}
              onClick={() => submitConfirm(false)}
            >
              {submitting ? <Spin /> : 'ACC Semua & Konfirmasi'}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
