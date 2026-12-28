const METODE_OPTIONS = ['CASH', 'TRANSFER'];

const rupiah = (n) => `Rp ${new Intl.NumberFormat('id-ID').format(Number(n) || 0)}`;

const formatRibuan = (digits) =>
  digits ? new Intl.NumberFormat('id-ID').format(Number(digits)) : '';

const sanitizeNominal = (raw) =>
  String(raw ?? '')
    .replace(/\D/g, '')
    .replace(/^0+/, '');

export default function PembayaranInputStep({
  noFaktur,
  pembeliName,
  sisaTagihan,
  payForm,
  setPayForm,
  saving,
  onErrorClear,
  onFileError,
  onBack,
  onSubmit,
}) {
  return (
    <form className="dash-form" onSubmit={onSubmit}>
      <div className="dash-card-head">
        <h3>2. Input & Konfirmasi Pembayaran</h3>
        <button
          id="btn-pembayaran-input-back"
          type="button"
          data-testid="button-pembayaran-input-back"
          className="dash-btn outline sm"
          onClick={onBack}
        >
          ← Kembali
        </button>
      </div>

      <p className="dash-alert dash-alert-big yellow" role="status">
        Faktur: {noFaktur} · {pembeliName} · Sisa Tagihan: {rupiah(sisaTagihan)}
      </p>

      <div className="dash-grid-2" style={{ marginTop: 14 }}>
        <div className="dash-form-group">
          <label htmlFor="select-metode-bayar">Metode Pembayaran *</label>
          <select
            id="select-metode-bayar"
            data-testid="select-metode-bayar"
            className="dash-input"
            value={payForm.metode_pembayaran}
            disabled={saving}
            onChange={(e) => setPayForm((p) => ({ ...p, metode_pembayaran: e.target.value }))}
          >
            {METODE_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="dash-form-group">
          <label htmlFor="input-jumlah-bayar">Nominal Pembayaran (Rp) *</label>
          <input
            id="input-jumlah-bayar"
            readOnly
            data-testid="input-jumlah-bayar"
            type="text"
            inputMode="numeric"
            className="dash-input"
            value={formatRibuan(payForm.jumlah_bayar)}
            disabled={saving}
            onChange={(e) => {
              onErrorClear();
              setPayForm((p) => ({ ...p, jumlah_bayar: sanitizeNominal(e.target.value) }));
            }}
            placeholder="Masukkan nominal pembayaran"
          />
        </div>
      </div>

      <div className="dash-form-group">
        <label htmlFor="input-bukti-transfer">
          Bukti Transfer (Opsional — JPG, PNG, PDF maks 5 MB)
        </label>
        <input
          id="input-bukti-transfer"
          data-testid="input-bukti-transfer"
          type="file"
          accept=".jpg,.jpeg,.png,.pdf"
          className="dash-input"
          disabled={saving}
          onChange={(e) => {
            const file = e.target.files?.[0] ?? null;
            if (file && file.size > 5 * 1024 * 1024) {
              onFileError('Ukuran bukti transfer maksimal 5 MB.');
              e.target.value = '';
              return;
            }
            onErrorClear();
            setPayForm((p) => ({ ...p, bukti_transfer: file }));
          }}
        />
        {payForm.bukti_transfer && (
          <small className="acc-muted" style={{ display: 'inline-flex', gap: 8, marginTop: 4 }}>
            <span>File dipilih: {payForm.bukti_transfer.name}</span>
            <button
              id="btn-pembayaran-clear-file"
              type="button"
              data-testid="button-pembayaran-clear-file"
              className="dash-btn outline sm"
              onClick={() => setPayForm((p) => ({ ...p, bukti_transfer: null }))}
            >
              Hapus
            </button>
          </small>
        )}
      </div>

      <div className="dash-form-group">
        <label htmlFor="input-catatan-bayar">Catatan (Opsional)</label>
        <textarea
          id="input-catatan-bayar"
          data-testid="input-catatan-bayar"
          className="dash-input"
          rows={3}
          maxLength={1000}
          value={payForm.catatan}
          disabled={saving}
          onChange={(e) => setPayForm((p) => ({ ...p, catatan: e.target.value }))}
          placeholder="Catatan tambahan pembayaran..."
        />
      </div>

      <div className="dash-modal-actions" style={{ marginTop: 20 }}>
        <button
          id="btn-pembayaran-prev"
          type="button"
          data-testid="button-pembayaran-prev"
          className="dash-btn outline"
          disabled={saving}
          onClick={onBack}
        >
          ← Kembali
        </button>
        <button
          id="btn-pembayaran-submit"
          data-testid="button-pembayaran-submit"
          type="submit"
          className="dash-btn solid"
          disabled={saving}
        >
          {saving ? 'Menyimpan...' : 'Simpan Pembayaran'}
        </button>
      </div>
    </form>
  );
}
