export const RECENT_ROW_STYLE = {
  background: '#f0fdf4',
  transition: 'background 0.3s ease',
};

export default function NewBadge({ show = true, label = 'Baru' }) {
  if (!show) return null;

  return (
    <span
      style={{
        marginLeft: 6,
        padding: '1px 6px',
        fontSize: '0.72em',
        fontWeight: 700,
        borderRadius: 4,
        background: '#16a34a',
        color: '#fff',
        verticalAlign: 'middle',
      }}
    >
      {label}
    </span>
  );
}
