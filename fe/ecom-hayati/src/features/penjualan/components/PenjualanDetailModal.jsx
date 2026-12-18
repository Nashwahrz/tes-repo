import { useEffect, useState } from 'react';
import { getMasterByKode } from '../../../api/authServices';
import DetailModal from '../../../shared/components/DetailModal';
import { fmtWaktu } from '../../../shared/utils/formatDate';

const rupiah = (n) => `Rp ${new Intl.NumberFormat('id-ID').format(Number(n) || 0)}`;

export default function PenjualanDetailModal({
  row,
  statusMap = {},
  canApprove = false,
  canBatal = false,
  onApprove,
  onCancel,
  onClose,
}) {
  const [showStnkModal, setShowStnkModal] = useState(false);
  const [stnkGeo, setStnkGeo] = useState({ provinsi: '', kabupaten: '', kecamatan: '', kelurahan: '' });

  const stnkData = row?.stnk_data ?? row?.pembeli?.stnk_data ?? row?.konsumen?.stnk_data;
  const stnk = row?.konsumen_stnk ?? stnkData;

  useEffect(() => {
    const geoSrc = stnkData ?? stnk;
    if (!showStnkModal || !geoSrc) {
      setStnkGeo({ provinsi: '', kabupaten: '', kecamatan: '', kelurahan: '' });
      return undefined;
    }
    let active = true;
    const lookup = (path, kode) =>
      kode ? getMasterByKode(path, kode).then((res) => res?.name ?? String(kode)).catch(() => String(kode)) : Promise.resolve('');

    Promise.all([
      lookup('/provinsis', geoSrc.fk_provinsi),
      lookup('/kabupaten-kotas', geoSrc.fk_kabupaten_kota),
      lookup('/kecamatans', geoSrc.fk_kecamatan),
      lookup('/kelurahans', geoSrc.fk_kelurahan),
    ]).then(([provinsi, kabupaten, kecamatan, kelurahan]) => {
      if (active) setStnkGeo({ provinsi, kabupaten, kecamatan, kelurahan });
    });

    return () => {
      active = false;
    };
  }, [showStnkModal, stnkData, stnk]);

  if (!row) return null;

  const statusCfg = statusMap[row.status];
  const motor = row.motor_unit?.motor;

  const items = [
    ['No. SPK', row.no_spk],
    ['Tanggal Penjualan', row.tanggal_penjualan ? fmtWaktu(row.tanggal_penjualan) : '-', false],
    [
      'Status',
      <span className={`dash-status ${statusCfg?.cls ?? ''}`}>
        {statusCfg?.label ?? row.status}
      </span>,
      false,
    ],
    ['Dealer', row.dealer?.dealer_name ?? '-'],
    ['Sales / ME', row.me ? `${row.me.name} (${row.me.email})` : '-', false],
    ['Konsumen', row.pembeli?.konsumen_name ?? '-'],
    ['NIK Konsumen', row.pembeli?.nik ?? '-', false],
    ['No. Telp Konsumen', row.pembeli?.phone ?? '-', false],
    [
      'Data STNK',
      row.stnk_sama_dengan_ktp ? (
        'Sama dengan KTP konsumen'
      ) : (
        <span className="penjualan-stnk-inline">
          <span>Berbeda dengan KTP</span>
          {stnk && (
            <button
              type="button"
              id="btn-penjualan-stnk-detail"
              data-testid="btn-penjualan-stnk-detail"
              className="motor-info-btn"
              title="Lihat Detail Data STNK"
              aria-label="Lihat Detail Data STNK"
              onClick={() => setShowStnkModal(true)}
            >
              i
            </button>
          )}
        </span>
      ),
      false,
    ],
    [
      'Motor',
      motor
        ? `${motor.market_name} (${row.motor_unit.item_code} · ${motor.color_description})`
        : row.motor_unit?.item_code ?? '-',
    ],
    [
      'No. Rangka / Mesin',
      row.motor_unit
        ? `${row.motor_unit.nomor_rangka} / ${row.motor_unit.nomor_mesin} (${row.motor_unit.tahun_produksi})`
        : '-',
      false,
    ],
    ['Jenis BBN', row.jenis_bbn, false],
    ['Metode Pembayaran', row.metode_pembayaran, false],
    ['Harga OTR', rupiah(row.harga_otr)],
    ['Diskon', rupiah(row.diskon), false],
    ['Uang Muka / DP', rupiah(row.uang_muka), false],
    ['Total Bayar', rupiah(row.total_bayar)],
    ['Catatan', row.catatan ?? '-', false],
  ];

  const stnkItems = stnk
    ? [
        ['Nama di STNK', stnk.nama ?? '-'],
        ['NIK STNK', stnk.nik ?? '-', false],
        ['No. Telp', stnk.phone ?? '-', false],
        ['Hubungan', stnk.relation ?? stnkData?.hubungan ?? stnk.hubungan ?? '-', false],
        ['Alamat STNK', stnk.alamat ?? '-', false],
        ['RT / RW', stnkData ? `${stnkData.rt || '-'} / ${stnkData.rw || '-'}` : '-', false],
        ['Kelurahan / Desa', stnkGeo.kelurahan || stnkData?.fk_kelurahan || '-', false],
        ['Kecamatan', stnkGeo.kecamatan || stnkData?.fk_kecamatan || '-', false],
        ['Kabupaten / Kota', stnkGeo.kabupaten || stnkData?.fk_kabupaten_kota || '-', false],
        ['Provinsi', stnkGeo.provinsi || stnkData?.fk_provinsi || '-', false],
      ]
    : [];

  const isPending = row.status === 'MENUNGGU_VERIFIKASI';
  const modalActions = isPending && (canApprove || canBatal) ? (
    <>
      {canBatal && (
        <button
          type="button"
          id="btn-penjualan-cancel-detail"
          data-testid="button-cancel-penjualan"
          className="dash-btn danger"
          onClick={() => onCancel?.(row)}
        >
          Batalkan Penjualan
        </button>
      )}
      {canApprove && (
        <button
          type="button"
          id="btn-penjualan-approve-detail"
          data-testid="button-approve-penjualan"
          className="dash-btn ok"
          onClick={() => onApprove?.(row)}
        >
          Setujui Penjualan
        </button>
      )}
    </>
  ) : null;

  const hasCancelNote = Boolean(row.alasan_batal || row.status === 'DIBATALKAN' || row.status === 'DITOLAK');
  const cancelBanner = hasCancelNote ? (
    <div role="alert" className="penjualan-cancel-banner">
      <div className="penjualan-cancel-title">Alasan Pembatalan</div>
      <div>{row.alasan_batal || '-'}</div>
      {row.dibatalkan_pada && (
        <div className="penjualan-cancel-time">
          Dibatalkan pada: {fmtWaktu(row.dibatalkan_pada)}
        </div>
      )}
    </div>
  ) : null;

  return (
    <>
      <DetailModal
        title={`Detail Penjualan — ${row.no_spk}`}
        banner={cancelBanner}
        items={items}
        actions={modalActions}
        onClose={onClose}
      />

      {showStnkModal && stnk && (
        <DetailModal
          title={`Detail Data STNK — ${row.no_spk}`}
          items={stnkItems}
          onClose={() => setShowStnkModal(false)}
        />
      )}
    </>
  );
}
