import { useState } from 'react';

const SUMMARY_CARDS = [
  {
    key: 'tersedia',
    label: 'Stok Tersedia',
    tone: 'is-available',
    info: 'Jumlah unit motor berstatus Tersedia yang siap didistribusikan atau dijual.',
  },
  {
    key: 'dalamProses',
    label: 'Dalam Proses',
    tone: 'is-process',
    info: 'Jumlah unit motor berstatus Dipesan  yang sedang dikunci dalam proses transaksi penjualan.',
  },
  {
    key: 'gudang',
    label: 'Total Stok Gudang',
    tone: 'is-warehouse',
    info: 'Total unit yang masih berada di gudang (Stok Tersedia + Dalam Proses).',
  },
  {
    key: 'rusak',
    label: 'Stok Rusak',
    tone: 'is-damaged',
    info: 'Jumlah unit motor yang di Return.',
  },
  {
    key: 'terjual',
    label: 'Terjual',
    tone: '',
    info: 'Jumlah unit motor berstatus Terjual yang sudah selesai terjual.',
  },
];

export default function MotorStockSummary({ totals = null, rows = null, className = '', style }) {
  const [openTip, setOpenTip] = useState('');

  const computed =
    totals ??
    (Array.isArray(rows)
      ? rows.reduce(
          (acc, s) => ({
            tersedia: acc.tersedia + (Number(s.stok_tersedia) || 0),
            dalamProses: acc.dalamProses + (Number(s.stok_dalam_proses) || 0),
            gudang: acc.gudang + (Number(s.stok_gudang) || 0),
            rusak: acc.rusak + (Number(s.stok_rusak) || 0),
            terjual: acc.terjual + (Number(s.stok_terjual) || 0),
          }),
          { tersedia: 0, dalamProses: 0, gudang: 0, rusak: 0, terjual: 0 },
        )
      : null);

  const periodeLabel =
    totals?.periodeLabel ||
    (Array.isArray(rows)
      ? rows.find((r) => r?.periode_penjualan?.label || r?.periode_penjualan?.bulan)?.periode_penjualan?.label ||
        rows.find((r) => r?.periode_penjualan?.bulan)?.periode_penjualan?.bulan
      : '') ||
    '';

  return (
    <div
      className={`motor-stock-summary${className ? ` ${className}` : ''}`}
      style={style}
    >
      {SUMMARY_CARDS.map((card) => {
        const isOpen = openTip === card.key;
        const infoText =
          card.key === 'terjual' && periodeLabel
            ? `Jumlah unit motor berstatus Terjual yang sudah selesai terjual (${periodeLabel}).`
            : card.info;
        return (
          <div
            key={card.key}
            className={`motor-stock-stat ${card.tone}`.trim()}
          >
            <div className="motor-stock-stat-head">
              <div className="motor-stock-stat-label">{card.label}</div>
              <div
                className={`motor-info-wrap${isOpen ? ' is-open' : ''}`}
                onMouseLeave={() => {
                  if (isOpen) setOpenTip('');
                }}
              >
                <button
                  type="button"
                  className="motor-info-btn"
                  aria-label={`Info ${card.label}`}
                  aria-expanded={isOpen}
                  title={infoText}
                  onClick={() => setOpenTip(isOpen ? '' : card.key)}
                  onBlur={() => {
                    if (isOpen) setOpenTip('');
                  }}
                >
                  i
                </button>
                <div
                  className="motor-info-popover"
                  role="tooltip"
                >
                  {infoText}
                </div>
              </div>
            </div>
            <div className="motor-stock-stat-value">{computed ? computed[card.key] : '-'}</div>
            {card.key === 'terjual' && periodeLabel && (
              <div className="acc-muted" style={{ fontSize: 11, marginTop: 2 }}>
                Periode: {periodeLabel}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
