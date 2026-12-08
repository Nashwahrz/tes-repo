const UNIT_STATUS_STYLES = {
  AVAILABLE:  { label: 'Tersedia',          bg: '#ecfdf3', color: '#067647', border: '#abefc6' },
  RESERVED:   { label: 'Dipesan',           bg: '#fffaeb', color: '#b54708', border: '#fedf89' },
  IN_TRANSIT: { label: 'Dalam Pengiriman',  bg: '#eff8ff', color: '#175cd3', border: '#b2ddff' },
  SOLD:       { label: 'Terjual',           bg: '#f2f4f7', color: '#344054', border: '#d0d5dd' },
  DAMAGED:    { label: 'Rusak',             bg: '#fef3f2', color: '#b42318', border: '#fecdca' },
};

export const UNIT_STATUS_OPTIONS = [
  { value: '', label: 'Semua Status' },
  { value: 'AVAILABLE', label: 'Tersedia' },
  { value: 'RESERVED', label: 'Dipesan' },
  { value: 'SOLD', label: 'Terjual' },
  { value: 'IN_TRANSIT', label: 'Dalam Pengiriman' },
  { value: 'DAMAGED', label: 'Rusak' },
];

export function getUnitStatusLabel(status) {
  return UNIT_STATUS_STYLES[status]?.label ?? status ?? '-';
}

export default function MotorUnitStatusBadge({ status }) {
  const cfg = UNIT_STATUS_STYLES[status] ?? {
    label: status || '-',
    bg: '#f1f5f9',
    color: '#334155',
    border: '#e2e8f0',
  };

  return (
    <span
      className="motor-badge"
      style={{
        background: cfg.bg,
        color: cfg.color,
        border: `1px solid ${cfg.border}`,
      }}
    >
      {cfg.label}
    </span>
  );
}
