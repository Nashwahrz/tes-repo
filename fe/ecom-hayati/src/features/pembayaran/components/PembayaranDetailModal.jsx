import { useEffect, useState } from 'react';
import {
  buktiTransferUrl,
  getPembayaran,
  ktpUrl,
} from '../../../api/authServices';
import DetailModal from '../../../shared/components/DetailModal';
import ImagePreviewModal from '../../../shared/components/ImagePreviewModal';
import { fmtWaktu } from '../../../shared/utils/formatDate';
import PenjualanInfoModals from './PenjualanInfoModals';

const rupiah = (n) => `Rp ${new Intl.NumberFormat('id-ID').format(Number(n) || 0)}`;

export default function PembayaranDetailModal({
  row,
  onDownloadKwitansi,
  downloading = false,
  onClose,
}) {
  const [detail, setDetail] = useState(row);
  const [previewImg, setPreviewImg] = useState(null);
  const [showKonsumenModal, setShowKonsumenModal] = useState(false);
  const [showMotorModal, setShowMotorModal] = useState(false);
  const [showStnkModal, setShowStnkModal] = useState(false);

  useEffect(() => {
    setDetail(row);
    setPreviewImg(null);
    setShowKonsumenModal(false);
    setShowMotorModal(false);
    setShowStnkModal(false);
    if (!row?.id) return undefined;
    let active = true;
    getPembayaran(row.id)
      .then((res) => {
        const d = res?.data ?? res;
        if (active && d) setDetail(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [row]);

  if (!row) return null;

  const d = detail ?? row;
  const penjualan = d.penjualan ?? null;
  const pembeli = penjualan?.pembeli ?? null;
  const stnk = penjualan?.konsumen_stnk ?? null;
  const motorUnit = penjualan?.motor_unit ?? null;
  const motor = motorUnit?.motor ?? null;

  const buktiSrc = buktiTransferUrl(d);
  const isBuktiPdf = /\.pdf(\?|$)/i.test(d.bukti_transfer ?? buktiSrc);
  const ktpSrc = ktpUrl(pembeli);

  const items = [
    ['No. Kwitansi', d.no_kwitansi],
    ['No. Faktur', penjualan?.no_faktur ?? '-'],
    ['No. SPK', penjualan?.no_spk ?? '-'],
    ['Tanggal Faktur', penjualan?.tanggal_faktur ? fmtWaktu(penjualan.tanggal_faktur) : '-', false],
    ['Tanggal Bayar', d.tanggal_bayar ? fmtWaktu(d.tanggal_bayar) : '-', false],
    ['Dealer', d.dealer?.dealer_name ?? '-'],
    ['Kasir', d.kasir ? `${d.kasir.name} (${d.kasir.email})` : '-', false],
    [
      'Konsumen',
      pembeli ? (
        <span className="penjualan-stnk-inline">
          <span>{pembeli.konsumen_name}</span>
          <button
            type="button"
            id="btn-pembayaran-konsumen-detail"
            data-testid="button-pembayaran-konsumen-detail"
            className="motor-info-btn"
            title="Lihat Detail Data Konsumen"
            aria-label="Lihat Detail Data Konsumen"
            onClick={() => setShowKonsumenModal(true)}
          >
            i
          </button>
        </span>
      ) : '-',
    ],
    ['NIK Konsumen', pembeli?.nik ?? '-', false],
    [
      'Data STNK',
      penjualan ? (
        <span className="penjualan-stnk-inline">
          <span>{penjualan.stnk_sama_dengan_ktp ? 'Sama dengan KTP konsumen' : 'Berbeda dengan KTP'}</span>
          {stnk && (
            <button
              type="button"
              id="btn-pembayaran-stnk-detail"
              data-testid="button-pembayaran-stnk-detail"
              className="motor-info-btn"
              title="Lihat Detail Data STNK"
              aria-label="Lihat Detail Data STNK"
              onClick={() => setShowStnkModal(true)}
            >
              i
            </button>
          )}
        </span>
      ) : '-',
      false,
    ],
    [
      'Motor',
      motor ? (
        <span className="penjualan-stnk-inline">
          <span>{motor.market_name} ({motorUnit.item_code} · {motor.color_description})</span>
          <button
            type="button"
            id="btn-pembayaran-motor-detail"
            data-testid="button-pembayaran-motor-detail"
            className="motor-info-btn"
            title="Lihat Detail Unit Motor"
            aria-label="Lihat Detail Unit Motor"
            onClick={() => setShowMotorModal(true)}
          >
            i
          </button>
        </span>
      ) : '-',
    ],
    [
      'No. Rangka / Mesin',
      motorUnit ? `${motorUnit.nomor_rangka} / ${motorUnit.nomor_mesin} (${motorUnit.tahun_produksi})` : '-',
      false,
    ],
    ['Status Penjualan', penjualan?.status ?? '-', false],
    ['Metode Pembayaran', d.metode_pembayaran, false],
    ['Total Tagihan', rupiah(d.total_tagihan)],
    ['Nominal Dibayar', rupiah(d.jumlah_bayar)],
    ['Kembalian', rupiah(d.kembalian), false],
    ['Catatan', d.catatan ?? '-', false],
  ];

  const topBanner =
    buktiSrc || ktpSrc ? (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 14 }}>
        {buktiSrc && (
          <div className="konsumen-sale-ktp-wrap">
            {isBuktiPdf ? (
              <a
                id="link-pembayaran-bukti-pdf"
                href={buktiSrc}
                data-testid="link-pembayaran-bukti-pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="dash-btn outline sm"
              >
                Lihat Bukti Pembayaran (PDF)
              </a>
            ) : (
              <>
                <img
                  className="dash-ktp-big konsumen-sale-ktp-img"
                  src={buktiSrc}
                  alt={`Bukti Pembayaran ${d.no_kwitansi}`}
                  title="Klik untuk memperbesar bukti pembayaran"
                  onClick={() =>
                    setPreviewImg({
                      src: buktiSrc,
                      alt: `Bukti Pembayaran ${d.no_kwitansi}`,
                    })
                  }
                />
                <small className="acc-muted konsumen-sale-ktp-hint">
                  Bukti Pembayaran — klik gambar untuk zoom in / zoom out.
                </small>
              </>
            )}
          </div>
        )}
        {ktpSrc && (
          <div className="konsumen-sale-ktp-wrap">
            <img
              className="dash-ktp-big konsumen-sale-ktp-img"
              src={ktpSrc}
              alt={`Foto KTP ${pembeli.konsumen_name}`}
              title="Klik untuk memperbesar foto KTP"
              onClick={() =>
                setPreviewImg({
                  src: ktpSrc,
                  alt: `Foto KTP ${pembeli.konsumen_name}`,
                })
              }
            />
            <small className="acc-muted konsumen-sale-ktp-hint">
              Foto KTP Konsumen — klik foto untuk zoom in / zoom out.
            </small>
          </div>
        )}
      </div>
    ) : null;

  const actions = onDownloadKwitansi ? (
    <button
      id="btn-pembayaran-kwitansi-detail"
      data-testid="button-download-kwitansi-detail"
      type="button"
      className="dash-btn solid"
      disabled={downloading}
      onClick={() => onDownloadKwitansi(d)}
    >
      {downloading ? 'Mengunduh...' : 'Unduh Kwitansi PDF'}
    </button>
  ) : null;

  return (
    <>
      <DetailModal
        title={`Detail Pembayaran — ${d.no_kwitansi}`}
        banner={topBanner}
        items={items}
        actions={actions}
        onClose={onClose}
      />

      <PenjualanInfoModals
        refLabel={d.no_kwitansi}
        pembeli={pembeli}
        motorUnit={motorUnit}
        stnk={stnk}
        showKonsumen={showKonsumenModal}
        showMotor={showMotorModal}
        showStnk={showStnkModal}
        onCloseKonsumen={() => setShowKonsumenModal(false)}
        onCloseMotor={() => setShowMotorModal(false)}
        onCloseStnk={() => setShowStnkModal(false)}
      />

      {previewImg && (
        <ImagePreviewModal
          src={previewImg.src}
          alt={previewImg.alt}
          onClose={() => setPreviewImg(null)}
        />
      )}
    </>
  );
}
