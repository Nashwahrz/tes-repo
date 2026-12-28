import { ktpUrl } from '../../../../api/authServices';
import { fmtWaktu } from '../../../../shared/utils/formatDate';

const rupiah = (n) => `Rp ${new Intl.NumberFormat('id-ID').format(Number(n) || 0)}`;

export default function FakturCheckStep({
  noFaktur,
  onChangeNoFaktur,
  checking,
  onCheck,
  penjualan,
  pembeli,
  motorUnit,
  stnk,
  totalTagihan,
  siapBayar,
  canBayar,
  ktpUrlData,
  onPreviewKtp,
  onOpenKonsumen,
  onOpenStnk,
  onOpenMotor,
  onClose,
  onNext,
}) {
  const ktpSrc = ktpUrl(ktpUrlData ?? pembeli);

  return (
    <form className="dash-form" onSubmit={onCheck}>
      <div className="dash-card-head">
        <h3>1. Cek Faktur Penjualan</h3>
        <button
          id="btn-pembayaran-back"
          data-testid="button-pembayaran-back"
          type="button"
          className="dash-btn outline sm"
          onClick={onClose}
        >
          ← Kembali
        </button>
      </div>

      <div className="dash-form-group">
        <label htmlFor="input-cek-faktur">Nomor Faktur *</label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            id="input-cek-faktur"
            data-testid="input-cek-faktur"
            className="dash-input"
            style={{ flex: 1, minWidth: 220 }}
            value={noFaktur}
            onChange={(e) => onChangeNoFaktur(e.target.value)}
            placeholder="Masukkan nomor faktur (contoh: FKT-...)"
            autoFocus
          />
          <button
            id="btn-cek-faktur"
            data-testid="button-cek-faktur"
            type="submit"
            className="dash-btn solid"
            disabled={checking}
          >
            {checking ? 'Memeriksa...' : 'Cek Faktur'}
          </button>
        </div>
      </div>

      {penjualan && (
        <div className="dash-card" style={{ marginTop: 14, padding: 16 }}>
          {siapBayar && (
            <p className="dash-alert dash-alert-big yellow" role="status" style={{ marginBottom: 12 }}>
              <strong>✓</strong> Faktur ditemukan dan siap dibayar.
            </p>
          )}
          {ktpSrc && (
            <div className="konsumen-sale-ktp-wrap" style={{ marginBottom: 14 }}>
              <img
                className="dash-ktp-big konsumen-sale-ktp-img"
                src={ktpSrc}
                alt={`Foto KTP ${pembeli.konsumen_name}`}
                title="Klik untuk memperbesar foto KTP"
                onClick={() => onPreviewKtp(ktpSrc)}
              />
              <small className="acc-muted konsumen-sale-ktp-hint">
                Foto KTP Konsumen — klik foto untuk zoom in / zoom out.
              </small>
            </div>
          )}
          <dl className="dash-detail">
            <div><dt>No. Faktur</dt><dd><strong>{penjualan.no_faktur}</strong></dd></div>
            <div><dt>No. SPK</dt><dd>{penjualan.no_spk}</dd></div>
            <div><dt>Tanggal Faktur</dt><dd>{fmtWaktu(penjualan.tanggal_faktur)}</dd></div>
            <div><dt>Status</dt><dd>{penjualan.status}</dd></div>
            <div>
              <dt>Konsumen</dt>
              <dd>
                <span className="penjualan-stnk-inline">
                  <strong>{pembeli.konsumen_name}</strong>
                  <button
                    type="button"
                    id="btn-faktur-konsumen-detail"
                    data-testid="button-faktur-konsumen-detail"
                    className="motor-info-btn"
                    title="Lihat Detail Data Konsumen"
                    aria-label="Lihat Detail Data Konsumen"
                    onClick={onOpenKonsumen}
                  >
                    i
                  </button>
                </span>
              </dd>
            </div>
            <div><dt>NIK</dt><dd>{pembeli.nik}</dd></div>
            <div>
              <dt>Data STNK</dt>
              <dd>
                <span className="penjualan-stnk-inline">
                  <span>{penjualan.stnk_sama_dengan_ktp ? 'Sama dengan KTP konsumen' : 'Berbeda dengan KTP'}</span>
                  {stnk && (
                    <button
                      type="button"
                      id="btn-faktur-stnk-detail"
                      data-testid="button-faktur-stnk-detail"
                      className="motor-info-btn"
                      title="Lihat Detail Data STNK"
                      aria-label="Lihat Detail Data STNK"
                      onClick={onOpenStnk}
                    >
                      i
                    </button>
                  )}
                </span>
              </dd>
            </div>
            <div>
              <dt>Motor</dt>
              <dd>
                <span className="penjualan-stnk-inline">
                  <span>
                    {motorUnit.motor.market_name} ({motorUnit.item_code} · {motorUnit.motor.color_description})
                  </span>
                  <button
                    type="button"
                    id="btn-faktur-motor-detail"
                    data-testid="button-faktur-motor-detail"
                    className="motor-info-btn"
                    title="Lihat Detail Unit Motor"
                    aria-label="Lihat Detail Unit Motor"
                    onClick={onOpenMotor}
                  >
                    i
                  </button>
                </span>
              </dd>
            </div>
            <div><dt>No. Rangka</dt><dd>{motorUnit.nomor_rangka}</dd></div>
            <div><dt>Dealer</dt><dd>{penjualan.dealer.dealer_name}</dd></div>
            <div><dt>Harga OTR</dt><dd>{rupiah(penjualan.harga_otr)}</dd></div>
            <div><dt>Diskon</dt><dd>{rupiah(penjualan.diskon)}</dd></div>
            <div><dt>Total Tagihan</dt><dd><strong>{rupiah(totalTagihan)}</strong></dd></div>
          </dl>
        </div>
      )}

      <div className="dash-modal-actions" style={{ marginTop: 20 }}>
        <button
          id="btn-pembayaran-cancel"
          type="button"
          data-testid="button-pembayaran-cancel"
          className="dash-btn outline"
          onClick={onClose}
        >
          {canBayar ? 'Batal' : 'Tutup'}
        </button>
        {canBayar && (
          <button
            id="btn-pembayaran-next"
            data-testid="button-pembayaran-next"
            type="button"
            className="dash-btn solid"
            disabled={!siapBayar}
            onClick={onNext}
          >
            Lanjut ke Pembayaran →
          </button>
        )}
      </div>
    </form>
  );
}
