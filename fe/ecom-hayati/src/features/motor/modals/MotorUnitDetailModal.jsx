import { useEffect, useState } from 'react';
import { getMotorUnit, errorMessage } from '../../../api/authServices';
import DetailModal from '../../../shared/components/DetailModal';
import Loading from '../../../shared/components/Loading';
import Toast from '../../../shared/components/Toast';
import { formatRp } from '../utils/formatters';

const STATUS_LABELS = {
  AVAILABLE: 'Tersedia',
  RESERVED: 'Dipesan',
  IN_TRANSIT: 'Dalam Pengiriman',
  SOLD: 'Terjual',
  DAMAGED: 'Rusak',
};

const JENIS_PERGERAKAN = {
  UNIT_MASUK: 'Unit Masuk',
  DIKUNCI: 'Dikunci',
  LEPAS_KUNCI: 'Lepas Kunci',
  TERJUAL: 'Terjual',
  UBAH_STATUS: 'Ubah Status',
  DIHAPUS: 'Dihapus',
};

const fmtWaktu = (iso) => (
  iso ? new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '-'
);

const fmtStatus = (awal, akhir) => {
  if (awal && akhir) return `${awal} → ${akhir}`;
  return akhir ?? awal ?? '-';
};

export default function MotorUnitDetailModal({ unit, onClose }) {
  const [detail, setDetail] = useState(unit);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!unit?.id) return undefined;
    let active = true;
    setLoading(true);
    setError('');
    getMotorUnit(unit.id)
      .then((res) => {
        if (active && res) setDetail(res);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [unit?.id]);

  const priceObj = detail.motor_price ?? detail.motor_prices?.[0];
  const otrHitam = priceObj?.otr_hitam
    ?? (priceObj?.harga_kosong != null && priceObj?.bbn_tnkb_hitam != null
      ? Number(priceObj.harga_kosong) + Number(priceObj.bbn_tnkb_hitam)
      : null);
  const otrMerah = priceObj?.otr_merah
    ?? (priceObj?.harga_kosong != null && priceObj?.bbn_tnkb_merah != null
      ? Number(priceObj.harga_kosong) + Number(priceObj.bbn_tnkb_merah)
      : null);
  const lockedBy = detail.temp_motor?.dikunci_oleh?.name
    || detail.dikunci_oleh?.name
    || detail.dikunciOleh?.name;
  const tahunProduksi = priceObj?.tahun_produksi ?? detail.detected_tahun_produksi;
  const movements = Array.isArray(detail.movements) ? detail.movements : [];

  const items = [
    ['Nama Pasar', detail.motor?.market_name || '-'],
    ['Kode Item', detail.item_code || '-'],
    [
      'Tipe',
      detail.motor
        ? `${detail.motor.type_code}${detail.motor.type_description ? ` (${detail.motor.type_description})` : ''}`
        : '-',
    ],
    ['Warna', detail.motor?.color_description || '-'],
    ['Nomor Rangka', detail.nomor_rangka || '-'],
    ['Nomor Mesin', detail.nomor_mesin || '-'],
    ['Dealer', detail.dealer?.dealer_name || '-'],
    ['Status', STATUS_LABELS[detail.status] ?? detail.status ?? '-'],
    ...(tahunProduksi ? [['Tahun Produksi', String(tahunProduksi)]] : []),
    ['Harga Dasar', priceObj?.harga_kosong != null ? formatRp(priceObj.harga_kosong) : '-'],
    ['BBN TNKB Hitam', priceObj?.bbn_tnkb_hitam != null ? formatRp(priceObj.bbn_tnkb_hitam) : '-'],
    ['BBN TNKB Merah', priceObj?.bbn_tnkb_merah != null ? formatRp(priceObj.bbn_tnkb_merah) : '-'],
    ['OTR Hitam', otrHitam != null ? formatRp(otrHitam) : '-'],
    ['OTR Merah', otrMerah != null ? formatRp(otrMerah) : '-'],
    ...(lockedBy ? [['Dikunci Oleh', lockedBy]] : []),
    ...(detail.temp_motor?.dikunci_sampai ? [['Dikunci Sampai', fmtWaktu(detail.temp_motor.dikunci_sampai)]] : []),
    ...(detail.tanggal_terjual ? [['Tanggal Terjual', fmtWaktu(detail.tanggal_terjual)]] : []),
    ...(detail.created_at ? [['Tanggal Input', fmtWaktu(detail.created_at)]] : []),
  ];

  return (
    <DetailModal title="Detail Motor Unit" items={items} onClose={onClose}>
      <div style={{ marginTop: 18 }}>
        <h4 style={{ margin: '0 0 8px', fontSize: '0.95rem', fontWeight: 600 }}>
          Riwayat Pergerakan Unit
        </h4>

        <Toast kind="error" message={error} onClose={() => setError('')} />

        {loading ? (
          <Loading rows={3} />
        ) : movements.length === 0 ? (
          <p className="dash-empty" style={{ margin: '8px 0 0' }}>
            Belum ada riwayat pergerakan unit.
          </p>
        ) : (
          <div className="dash-table-wrap">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Pergerakan</th>
                  <th>Status</th>
                  <th>Catatan</th>
                  <th>Oleh</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td>{fmtWaktu(m.created_at)}</td>
                    <td>{JENIS_PERGERAKAN[m.jenis_pergerakan] ?? m.jenis_pergerakan ?? '-'}</td>
                    <td>{fmtStatus(m.status_awal, m.status_akhir)}</td>
                    <td>{m.catatan || '-'}</td>
                    <td>{m.user?.name ?? 'Sistem'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DetailModal>
  );
}
