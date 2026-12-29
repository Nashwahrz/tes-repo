import { useEffect, useState } from 'react';
import {
  errorMessage,
  getKonsumen,
  getPenjualanDetailLogs,
  ktpUrl,
} from '../../../api/authServices';
import DetailModal from '../../../shared/components/DetailModal';
import ImagePreviewModal from '../../../shared/components/ImagePreviewModal';
import Loading from '../../../shared/components/Loading';
import Toast from '../../../shared/components/Toast';
import { fmtWaktu } from '../../../shared/utils/formatDate';
import { googleMapsUrl } from '../../../shared/utils/maps';
import { tglLahirOf } from '../../konsumen/form/konsumenFormConfig';

const rupiah = (n) => `Rp ${new Intl.NumberFormat('id-ID').format(Number(n) || 0)}`;

const fmtLogStatus = (log) => {
  const awal = log.status_awal ?? log.old_status;
  const akhir = log.status_akhir ?? log.new_status ?? log.status;
  if (awal && akhir) return `${awal} → ${akhir}`;
  return akhir ?? awal ?? '-';
};

export default function PenjualanDetailModal({
  row,
  statusMap = {},
  statusAdhMap = {},
  canApprove = false,
  canBatal = false,
  canRevisi = false,
  canVerifikasiAdh = false,
  canLogs = false,
  canLihatKonsumen = false,
  onApprove,
  onCancel,
  onRevise,
  onVerifikasiAdh,
  onClose,
}) {
  const [showStnkModal, setShowStnkModal] = useState(false);
  const [showKonsumenModal, setShowKonsumenModal] = useState(false);
  const [konsumenDetail, setKonsumenDetail] = useState(null);
  const [ktpPreviewOpen, setKtpPreviewOpen] = useState(false);
  const [logs, setLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsError, setLogsError] = useState('');

  const rawPembeli = row?.pembeli ?? row?.konsumen ?? null;
  const pembeli = rawPembeli
    ? {
        ...(konsumenDetail ?? {}),
        ...rawPembeli,
        foto_ktp_url: rawPembeli.foto_ktp_url ?? row?.konsumen?.foto_ktp_url ?? konsumenDetail?.foto_ktp_url,
      }
    : null;
  const stnkData = row?.stnk_data ?? row?.pembeli?.stnk_data ?? row?.konsumen?.stnk_data;
  const stnk = row?.konsumen_stnk ?? stnkData;

  useEffect(() => {
    setKonsumenDetail(null);
    setKtpPreviewOpen(false);
    setShowKonsumenModal(false);
    if (!row) return undefined;
    let active = true;
    const p = row.pembeli ?? row.konsumen;
    const konsumenId = p?.fk_konsumen ?? row.fk_konsumen ?? row.konsumen?.id ?? p?.id;
    const hasKtpUrl = Boolean(p?.foto_ktp_url ?? row.konsumen?.foto_ktp_url);
    const hasDetails = Boolean(p?.ktp_address || p?.birth_date || p?.fk_pekerjaan);

    if (canLihatKonsumen && konsumenId && (!hasKtpUrl || !hasDetails)) {
      getKonsumen(konsumenId)
        .then((res) => {
          if (active && res) setKonsumenDetail(res);
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [row, canLihatKonsumen]);

  useEffect(() => {
    setLogs([]);
    setLogsError('');
    if (!row?.id || !canLogs) {
      setLogsLoading(false);
      return undefined;
    }
    let active = true;
    setLogsLoading(true);
    getPenjualanDetailLogs(row.id, { per_page: 50 })
      .then((res) => {
        if (active) setLogs(Array.isArray(res?.rows) ? res.rows : []);
      })
      .catch((err) => {
        if (active) setLogsError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLogsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [row?.id, canLogs]);

  if (!row) return null;

  const statusCfg = statusMap[row.status];
  const adhCfg =
    row.status === 'SELESAI'
      ? (statusAdhMap[row.status_adh] ?? {
          label: 'Menunggu Verifikasi',
          cls: 'pending',
        })
      : null;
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
    [
      'Status ADH',
      adhCfg ? (
        <span className={`dash-status ${adhCfg.cls}`}>
          {adhCfg.label}
        </span>
      ) : (
        '-'
      ),
      false,
    ],
    ...(row.status === 'SELESAI' && row.status_adh === 'TERVERIFIKASI_ADH'
      ? [
          ['Diverifikasi ADH Oleh', row.diverifikasi_adh_oleh?.name ?? '-', false],
          ...(row.diverifikasi_adh_pada
            ? [['Diverifikasi ADH Pada', fmtWaktu(row.diverifikasi_adh_pada), false]]
            : []),
          ...(row.catatan_adh ? [['Catatan ADH', row.catatan_adh, false]] : []),
        ]
      : []),
    ['Dealer', row.dealer?.dealer_name ?? '-'],
    ['Sales / ME', row.me ? `${row.me.name} (${row.me.email})` : '-', false],
    [
      'Konsumen',
      <span className="penjualan-stnk-inline">
        <span>{pembeli?.konsumen_name ?? '-'}</span>
        {pembeli && (
          <button
            type="button"
            id="btn-penjualan-konsumen-detail"
            data-testid="btn-penjualan-konsumen-detail"
            className="motor-info-btn"
            title="Lihat Detail Data Konsumen"
            aria-label="Lihat Detail Data Konsumen"
            onClick={() => setShowKonsumenModal(true)}
          >
            i
          </button>
        )}
      </span>,
    ],
    ['NIK Konsumen', pembeli?.nik ?? '-', false],
    ['No. Telp Konsumen', pembeli?.phone ?? '-', false],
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
    //['Metode Pembayaran', row.metode_pembayaran, false],
    ['Harga OTR', rupiah(row.harga_otr)],
    ['Diskon', rupiah(row.diskon), false],
   // ['Uang Muka / DP', rupiah(row.uang_muka), false],
    ['Total Bayar', rupiah(row.total_bayar)],
    ['Catatan', row.catatan ?? '-', false],
  ];

  const konsumenItems = pembeli
    ? [
        ['Nama Lengkap', pembeli.konsumen_name ?? '-'],
        ['NIK', pembeli.nik ?? '-', false],
        ['No. Telp', pembeli.phone ?? '-', false],
        ['Email', pembeli.email ?? '-', false],
        [
          'Tempat / Tgl Lahir',
          [pembeli.fk_temp_lahir, tglLahirOf(pembeli.birth_date)]
            .filter(Boolean)
            .join(', ') || '-',
          false,
        ],
        ['Jenis Kelamin', pembeli.gender ?? '-', false],
        ['Status Perkawinan', pembeli.marital_status ?? '-', false],
        ['Agama', pembeli.fk_agama || '-', false],
        ['Pekerjaan', pembeli.fk_pekerjaan || '-', false],
        ['Kewarganegaraan', pembeli.nationality ?? '-', false],
        ['Alamat KTP', pembeli.ktp_address ?? '-', false],
        [
          'RT / RW',
          pembeli.rt || pembeli.rw ? `${pembeli.rt || '-'} / ${pembeli.rw || '-'}` : '-',
          false,
        ],
        ['Kelurahan / Desa', pembeli.fk_kelurahan || '-', false],
        ['Kecamatan', pembeli.fk_kecamatan || '-', false],
        ['Kabupaten / Kota', pembeli.fk_kabupaten_kota || '-', false],
        ['Provinsi', pembeli.fk_provinsi || '-', false],
        ['Alamat Domisili', pembeli.domicile_address ?? '-', false],
        ...(pembeli.latitude && pembeli.longitude
          ? [
              [
                'Koordinat',
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span>{pembeli.latitude}, {pembeli.longitude}</span>
                  <a
                    className="dash-btn sm outline"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5, textDecoration: 'none' }}
                    href={googleMapsUrl(pembeli.latitude, pembeli.longitude)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Buka di Maps
                  </a>
                </span>,
                false,
              ],
            ]
          : []),
      ]
    : [];

  const stnkItems = stnk
    ? [
        ['Nama di STNK', stnk.nama ?? '-'],
        ['NIK STNK', stnk.nik ?? '-', false],
        ['No. Telp', stnk.phone ?? '-', false],
        ['Hubungan', stnk.relation ?? stnkData?.hubungan ?? stnk.hubungan ?? '-', false],
        ['Alamat STNK', stnk.alamat ?? '-', false],
        ['RT / RW', stnkData ? `${stnkData?.rt || '-'} / ${stnkData?.rw || '-'}` : '-', false],
        ['Kelurahan / Desa', stnkData?.fk_kelurahan || stnk.fk_kelurahan || '-', false],
        ['Kecamatan', stnkData?.fk_kecamatan || stnk.fk_kecamatan || '-', false],
        ['Kabupaten / Kota', stnkData?.fk_kabupaten_kota || stnk.fk_kabupaten_kota || '-', false],
        ['Provinsi', stnkData?.fk_provinsi || stnk.fk_provinsi || '-', false],
      ]
    : [];

  const isPending = row.status === 'MENUNGGU_VERIFIKASI';
  const canVerifyAdhNow =
    row.status === 'SELESAI' && row.status_adh !== 'TERVERIFIKASI_ADH' && canVerifikasiAdh;
  const modalActions =
    isPending && (canApprove || canBatal || canRevisi) ? (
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
        {canRevisi && (
          <button
            type="button"
            id="btn-penjualan-revise-detail"
            data-testid="button-revise-penjualan"
            className="dash-btn amber"
            onClick={() => onRevise?.(row)}
          >
            Minta Revisi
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
    ) : canVerifyAdhNow ? (
      <button
        type="button"
        id="btn-penjualan-verifikasi-adh-detail"
        data-testid="button-verifikasi-adh-penjualan-detail"
        className="dash-btn ok"
        onClick={() => onVerifikasiAdh?.(row)}
      >
        Verifikasi ADH
      </button>
    ) : null;

  const hasCancelNote = Boolean(row.alasan_batal || row.status === 'DIBATALKAN' || row.status === 'DITOLAK');
  const reviseNote = row.catatan;
  const hasReviseNote = Boolean(reviseNote || row.status === 'DIREVISI' || row.status === 'REVISI' || row.status === 'PERLU_REVISI');
  const statusBanner = hasCancelNote ? (
    <div role="alert" className="penjualan-cancel-banner">
      <div className="penjualan-cancel-title">Alasan Pembatalan</div>
      <div>{row.alasan_batal || '-'}</div>
      {row.dibatalkan_pada && (
        <div className="penjualan-cancel-time">
          Dibatalkan pada: {fmtWaktu(row.dibatalkan_pada)}
        </div>
      )}
    </div>
  ) : hasReviseNote ? (
    <div role="alert" className="dash-alert warning" style={{ marginTop: 12 }}>
      <div>
        <strong>Catatan Revisi:</strong> {reviseNote || '-'}
      </div>
    </div>
  ) : null;

  const ktpSrc = ktpUrl(pembeli);
  const ktpBanner = ktpSrc ? (
    <div className="konsumen-sale-ktp-wrap" style={{ marginTop: 14, marginBottom: 4 }}>
      <img
        className="dash-ktp-big konsumen-sale-ktp-img"
        src={ktpSrc}
        alt={`Foto KTP ${pembeli?.konsumen_name ?? 'Konsumen'}`}
        title="Klik untuk memperbesar foto KTP"
        onClick={() => setKtpPreviewOpen(true)}
      />
      <small className="acc-muted konsumen-sale-ktp-hint">
        Foto KTP Konsumen — klik foto untuk zoom in / zoom out.
      </small>
    </div>
  ) : null;

  const topBanner =
    statusBanner || ktpBanner ? (
      <>
        {statusBanner}
        {ktpBanner}
      </>
    ) : null;

  return (
    <>
      <DetailModal
        title={`Detail Penjualan — ${row.no_spk}`}
        banner={topBanner}
        items={items}
        actions={modalActions}
        showCloseButton={!isPending}
        onClose={onClose}
      >
        {canLogs && (
          <div className="penjualan-log-section" data-testid="penjualan-detail-logs">
            <h4 className="penjualan-log-title">Riwayat Log Penjualan</h4>
            <Toast kind="error" message={logsError} onClose={() => setLogsError('')} />
            {logsLoading ? (
              <Loading rows={3} />
            ) : logs.length === 0 ? (
              <p className="dash-empty penjualan-log-empty">Belum ada riwayat log penjualan.</p>
            ) : (
              <div className="dash-table-wrap">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>Waktu</th>
                      <th>Aktivitas</th>
                      <th>Status</th>
                      <th>Catatan</th>
                      <th>Oleh</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((m, idx) => (
                      <tr key={m.id ?? idx}>
                        <td>{fmtWaktu(m.created_at ?? m.waktu)}</td>
                        <td>{m.deskripsi ?? m.aksi ?? m.jenis_pergerakan ?? m.event ?? m.activity ?? '-'}</td>
                        <td>{fmtLogStatus(m)}</td>
                        <td>{m.catatan ?? m.note ?? m.keterangan ?? '-'}</td>
                        <td>{m.user?.name ?? m.pelaku?.name ?? m.causer?.name ?? m.oleh ?? 'Sistem'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </DetailModal>

      {showKonsumenModal && pembeli && (
        <DetailModal
          title={`Detail Data Konsumen — ${row.no_spk}`}
          items={konsumenItems}
          onClose={() => setShowKonsumenModal(false)}
        />
      )}

      {ktpPreviewOpen && ktpSrc && (
        <ImagePreviewModal
          src={ktpSrc}
          alt={`Foto KTP ${pembeli?.konsumen_name ?? 'Konsumen'}`}
          onClose={() => setKtpPreviewOpen(false)}
        />
      )}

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
