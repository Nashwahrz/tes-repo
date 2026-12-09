import DetailModal from '../../../../shared/components/DetailModal';
import { fmtWaktu } from '../../../../shared/utils/formatDate';
import { formatRp } from '../../utils/formatters';

const STATUS_LABELS = {
  PENDING: 'Menunggu',
  APPROVED: 'Disetujui',
  REJECTED: 'Ditolak',
};

const calcOtr = (kosong, bbn) => (Number(kosong) || 0) + (Number(bbn) || 0);

const buildPriceComparisons = (row) => {
  const otrHitamLama = calcOtr(row.harga_kosong_lama, row.bbn_tnkb_hitam_lama);
  const otrHitamBaru = calcOtr(row.harga_kosong_baru, row.bbn_tnkb_hitam_baru);
  const otrMerahLama = calcOtr(row.harga_kosong_lama, row.bbn_tnkb_merah_lama);
  const otrMerahBaru = calcOtr(row.harga_kosong_baru, row.bbn_tnkb_merah_baru);

  return [
    { label: 'Harga Kosong', lama: Number(row.harga_kosong_lama) || 0, baru: Number(row.harga_kosong_baru) || 0 },
    { label: 'BBN TNKB Hitam', lama: Number(row.bbn_tnkb_hitam_lama) || 0, baru: Number(row.bbn_tnkb_hitam_baru) || 0 },
    { label: 'BBN TNKB Merah', lama: Number(row.bbn_tnkb_merah_lama) || 0, baru: Number(row.bbn_tnkb_merah_baru) || 0 },
    { label: 'OTR Hitam', lama: otrHitamLama, baru: otrHitamBaru },
    { label: 'OTR Merah', lama: otrMerahLama, baru: otrMerahBaru },
  ];
};

const formatDiff = (diff) => {
  if (diff === 0) return 'Tidak berubah';
  const prefix = diff > 0 ? '+' : '-';
  return `${prefix}${formatRp(Math.abs(diff))}`;
};

export default function MotorPriceChangeDetailModal({ row, onClose }) {
  if (!row) return null;

  const comparisons = buildPriceComparisons(row);

  return (
    <DetailModal
      title="Detail Pengajuan Perubahan Harga"
      items={[
        ['Kode Item', row.item_code || '-'],
        ['Nama Pasar', row.motor?.market_name || '-'],
        ['Tipe / Warna', row.motor ? `${row.motor.type_code} - ${row.motor.color_description}` : '-'],
        ['Tahun Produksi', row.tahun_produksi ?? '-'],
        ['Status Pengajuan', STATUS_LABELS[String(row.status || '').toUpperCase()] ?? row.status ?? '-'],
        [
          'Diajukan Oleh',
          row.requested_by
            ? `${row.requested_by.name}${row.requested_by.email ? ` (${row.requested_by.email})` : ''}`
            : '-',
        ],
        ['Waktu Pengajuan', fmtWaktu(row.created_at)],
        ...(row.approved_by ? [['Diproses Oleh', row.approved_by?.name || '-']] : []),
        ...(row.approved_at ? [['Waktu Diproses', fmtWaktu(row.approved_at)]] : []),
        ...(row.catatan ? [['Catatan', row.catatan]] : []),
      ]}
      onClose={onClose}
    >
      <div className="motor-price-detail-section">
        <h4 className="motor-price-detail-title">
          Perbandingan Perubahan Harga
        </h4>
        <div className="dash-table-wrap">
          <table className="dash-table">
            <thead>
              <tr>
                <th>Komponen</th>
                <th>Harga Lama</th>
                <th>Harga Baru</th>
                <th>Selisih</th>
              </tr>
            </thead>
            <tbody>
              {comparisons.map((c) => {
                const diff = c.baru - c.lama;
                const changed = diff !== 0;
                const diffTone = diff > 0 ? 'is-up' : diff < 0 ? 'is-down' : '';
                return (
                  <tr
                    key={c.label}
                    className={changed ? 'motor-price-diff-row is-changed' : undefined}
                  >
                    <td><strong>{c.label}</strong></td>
                    <td className="acc-muted motor-nowrap">{formatRp(c.lama)}</td>
                    <td className="motor-nowrap"><strong>{formatRp(c.baru)}</strong></td>
                    <td className={`motor-price-diff ${diffTone}`.trim()}>
                      {formatDiff(diff)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </DetailModal>
  );
}
