export const rupiah = (n) =>
  `Rp ${new Intl.NumberFormat('id-ID').format(Number(n) || 0)}`;

export const numFmt = (n) =>
  new Intl.NumberFormat('id-ID').format(Number(n) || 0);

export const compactRupiah = (n) => {
  const v = Number(n) || 0;
  const abs = Math.abs(v);
  if (abs >= 1_000_000_000_000) {
    return `Rp ${(v / 1_000_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} T`;
  }
  if (abs >= 1_000_000_000) {
    return `Rp ${(v / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} M`;
  }
  if (abs >= 1_000_000) {
    return `Rp ${(v / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} Jt`;
  }
  return rupiah(v);
};

export const unwrap = (v) =>
  v && typeof v === 'object' && 'data' in v && !Array.isArray(v) ? v.data : v;

export const pickList = (raw, keys = []) => {
  const d = unwrap(raw);
  if (Array.isArray(d)) return d;
  if (!d || typeof d !== 'object') return [];
  for (const k of [...keys, 'items', 'rows', 'list', 'data']) {
    if (Array.isArray(d[k])) return d[k];
  }
  return [];
};

export const labelize = (k) =>
  String(k)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

export const slugify = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
