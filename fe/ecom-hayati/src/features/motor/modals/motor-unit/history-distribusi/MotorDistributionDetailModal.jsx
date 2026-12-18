import { useEffect, useMemo, useState } from 'react';
import { getHistoryDistributeUnit, errorMessage } from '../../../../../api/authServices';
import DetailModal from '../../../../../shared/components/DetailModal';
import Modal from '../../../../../shared/components/Modal';
import Loading from '../../../../../shared/components/Loading';
import Icon from '../../../../../shared/components/Icon';
import { fmtWaktu } from '../../../../../shared/utils/formatDate';
import { isMainDealer } from '../../../utils/formatters';
import { getDistributionStatusStyle } from '../../../components/motor-unit/history-distribusi/MotorDistributionTable';

const CATEGORY_META = {
  all: { title: 'Semua Unit Distribusi', empty: 'Tidak ada unit pada transaksi ini.' },
  confirmed: { title: 'Unit Diterima', empty: 'Belum ada unit yang diterima.' },
  pending: { title: 'Unit Menunggu Konfirmasi', empty: 'Tidak ada unit yang menunggu konfirmasi.' },
  returned: { title: 'Unit Retur', empty: 'Tidak ada unit yang diretur.' },
};

const ITEM_STATUS_CONFIG = {
  RETURNED: { category: 'returned', label: 'Retur', bg: '#fef3f2', color: '#b42318', border: '#fecdca' },
  RETUR: { category: 'returned', label: 'Retur', bg: '#fef3f2', color: '#b42318', border: '#fecdca' },
  DAMAGED: { category: 'returned', label: 'Retur / Rusak', bg: '#fef3f2', color: '#b42318', border: '#fecdca' },
  IN_TRANSIT: { category: 'pending', label: 'Menunggu Konfirmasi', bg: '#eff8ff', color: '#175cd3', border: '#b2ddff' },
  CONFIRMED: { category: 'confirmed', label: 'Diterima', bg: '#ecfdf3', color: '#067647', border: '#abefc6' },
  AVAILABLE: { category: 'confirmed', label: 'Diterima', bg: '#ecfdf3', color: '#067647', border: '#abefc6' },
};

function matchesCategory(item, category) {
  if (category === 'all') return true;
  const statusKey = String(item?.status || '').toUpperCase();
  const cfgCategory = ITEM_STATUS_CONFIG[statusKey]?.category;
  if (category === 'returned') {
    return cfgCategory === 'returned' || Boolean(item?.return_reason);
  }
  return cfgCategory === category;
}

function getItemStatusBadge(item) {
  const statusKey = String(item?.status || '').toUpperCase();
  return ITEM_STATUS_CONFIG[statusKey] ?? (item?.return_reason ? ITEM_STATUS_CONFIG.RETURNED : {
    label: item?.status || '-',
    bg: '#f1f5f9',
    color: '#334155',
    border: '#e2e8f0',
  });
}

export default function MotorDistributionDetailModal({ row, onClose }) {
  const batchCode = row?.batch_code || '';
  const [activeCategory, setActiveCategory] = useState('');
  const [unitItems, setUnitItems] = useState([]);
  const [loadedBatch, setLoadedBatch] = useState('');
  const [loadingUnits, setLoadingUnits] = useState(false);
  const [unitError, setUnitError] = useState('');

  useEffect(() => {
    setActiveCategory('');
    setUnitItems([]);
    setLoadedBatch('');
    setUnitError('');
  }, [batchCode]);

  const handleOpenCategory = async (category) => {
    setActiveCategory(category);
    if (!batchCode || loadedBatch === batchCode) return;
    setLoadingUnits(true);
    setUnitError('');
    try {
      const res = await getHistoryDistributeUnit(batchCode);
      setUnitItems(res.rows);
      setLoadedBatch(batchCode);
    } catch (err) {
      setUnitError(errorMessage(err));
    } finally {
      setLoadingUnits(false);
    }
  };

  const filteredUnits = useMemo(() => {
    if (!activeCategory) return [];
    return unitItems.filter((it) => matchesCategory(it, activeCategory));
  }, [unitItems, activeCategory]);

  if (!row) return null;

  const st = getDistributionStatusStyle(row);
  const dealerLabel = isMainDealer({ dealer_name: row.dealer_name })
    ? 'Main Dealer'
    : (row.dealer_name || '-');

  const renderCountWithInfo = (count, category, label, bold = false) => (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      {bold ? <strong>{count ?? 0} unit</strong> : <span>{count ?? 0} unit</span>}
      <button
        type="button"
        className="motor-info-btn"
        data-testid={`btn-dist-detail-info-${category}`}
        title={`Lihat daftar ${label}`}
        aria-label={`Lihat daftar ${label}`}
        onClick={() => handleOpenCategory(category)}
      >
        i
      </button>
    </span>
  );

  const items = [
    ['Kode Batch', row.batch_code || '-'],
    ['Dealer Tujuan', dealerLabel],
    [
      'Status',
      <span
        key="status"
        className="motor-badge"
        style={{
          background: st.bg,
          color: st.color,
          border: `1px solid ${st.border}`,
        }}
      >
        {row.status_label || row.status || '-'}
      </span>,
      false,
    ],
    ['Total Unit', renderCountWithInfo(row.total_units, 'all', 'Semua Unit', true), false],
    ['Unit Diterima', renderCountWithInfo(row.confirmed_count, 'confirmed', 'Unit Diterima'), false],
    ['Menunggu Konfirmasi', renderCountWithInfo(row.pending_confirm_count, 'pending', 'Menunggu Konfirmasi'), false],
    ['Unit Retur', renderCountWithInfo(row.returned_count, 'returned', 'Unit Retur'), false],
    // ['Didistribusikan Oleh', row.distributed_by || '-', false],
    ['Waktu Distribusi', row.distributed_at ? fmtWaktu(row.distributed_at) : '-', false],
    ['Dikonfirmasi Oleh', row.confirmed_by_name || '-', false],
    ['Waktu Konfirmasi', row.confirmed_at ? fmtWaktu(row.confirmed_at) : '-', false],
    ['Catatan', row.catatan || '-', false],
  ];

  const catInfo = CATEGORY_META[activeCategory] ?? CATEGORY_META.all;

  return (
    <>
      <DetailModal
        title={`Detail Distribusi: ${row.batch_code || '-'}`}
        items={items}
        onClose={onClose}
      />

      {activeCategory && (
        <Modal
          onClose={() => setActiveCategory('')}
          dismissOnBackdrop
          style={{ maxWidth: 820, width: '94vw' }}
        >
          <div className="dash-modal-head">
            <div>
              <h3>{catInfo.title}</h3>
              <div className="acc-muted" style={{ fontSize: 12.5, marginTop: 2 }}>
                Batch <strong>{batchCode}</strong>
                {dealerLabel !== '-' ? ` · ${dealerLabel}` : ''}
              </div>
            </div>
            <button
              type="button"
              className="dash-modal-close"
              onClick={() => setActiveCategory('')}
              aria-label="Tutup"
              title="Tutup"
            >
              <Icon name="close" size={16} strokeWidth={2.2} />
            </button>
          </div>

          {unitError && <div className="motor-alert-error" style={{ marginTop: 10 }}>{unitError}</div>}

          {loadingUnits ? (
            <div style={{ marginTop: 12 }}>
              <Loading rows={3} />
            </div>
          ) : filteredUnits.length === 0 ? (
            <p className="dash-empty" style={{ marginTop: 12 }}>{catInfo.empty}</p>
          ) : (
            <div className="dash-table-wrap" style={{ marginTop: 12, maxHeight: 380, overflowY: 'auto' }}>
              <table className="dash-table">
                <thead>
                  <tr>
                    <th style={{ width: 44, textAlign: 'center' }}>No</th>
                    <th>Motor & Warna</th>
                    <th>No. Rangka / Mesin</th>
                    <th>Status</th>
                    <th>Alasan Retur</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUnits.map((it, idx) => {
                    const unit = it.unit ?? {};
                    const motor = unit.motor ?? {};
                    const itemCode = unit.item_code || '-';
                    const marketName = motor.market_name || itemCode;
                    const colorDesc = motor.color_description || '';
                    const badge = getItemStatusBadge(it);

                    return (
                      <tr key={it.id ?? it.motor_unit_id ?? idx}>
                        <td style={{ textAlign: 'center' }} className="acc-muted">{idx + 1}</td>
                        <td>
                          <div><strong>{marketName}</strong></div>
                          <div className="acc-muted motor-subtext">
                            {itemCode}
                            {colorDesc ? ` · ${colorDesc}` : ''}
                          </div>
                        </td>
                        <td>
                          <div className="motor-nowrap">Rangka: <strong>{unit.nomor_rangka || '-'}</strong></div>
                          <div className="acc-muted motor-subtext motor-nowrap">Mesin: {unit.nomor_mesin || '-'}</div>
                        </td>
                        <td>
                          <span
                            className="motor-badge"
                            style={{
                              background: badge.bg,
                              color: badge.color,
                              border: `1px solid ${badge.border}`,
                            }}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td>
                          <div className="dash-cell-clamp">{it.return_reason || '-'}</div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="dash-modal-actions" style={{ marginTop: 14 }}>
            <button
              type="button"
              className="dash-btn outline"
              onClick={() => setActiveCategory('')}
            >
              Tutup
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
