import { Spin } from '../../../../shared/components/Loading';
import { formatRp } from '../../../motor/utils/formatters';

const formatThousands = (val) => {
  if (val === '' || val === null || val === undefined) return '';
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return '';
  return new Intl.NumberFormat('id-ID').format(n);
};

const parseMoneyValue = (raw, maxVal = null) => {
  const digits = String(raw ?? '').replace(/\D/g, '').replace(/^0+/, '');
  if (!digits) return '';
  const n = Number(digits);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (maxVal != null && n > maxVal) return String(Math.max(0, maxVal));
  return String(n);
};

export default function SaleUnitPaymentStep({
  saleForm,
  setSaleForm,
  selectedUnit,
  bbnOptions,
  activeBbnPrice,
  loadingUnits,
  saving,
  onOpenUnitPicker,
  onBack,
  onSubmit,
}) {
  const maxOtr = activeBbnPrice?.hargaOtr ?? null;

  return (
    <form className="dash-form" onSubmit={onSubmit}>
      <div className="dash-card-head">
        <h3>3. Pemilihan Unit & Pembayaran</h3>
        <button
          id="btn-sale-unit-back"
          data-testid="button-sale-unit-back"
          type="button"
          className="dash-btn outline sm"
          disabled={saving}
          onClick={onBack}
        >
          ← Kembali
        </button>
      </div>

      <div className="dash-form-group">
        <label htmlFor="btn-open-sale-unit-picker">Unit Motor Tersedia *</label>
        <div className="konsumen-sale-unit-box">
          <div className="konsumen-sale-unit-info">
            {selectedUnit ? (
              <>
                <div>
                  <strong>{selectedUnit.motor?.market_name || selectedUnit.item_code}</strong>
                  <span className="acc-muted konsumen-sale-unit-code">
                    ({selectedUnit.item_code}
                    {selectedUnit.motor?.color_description ? ` · ${selectedUnit.motor.color_description}` : ''})
                  </span>
                </div>
                <div className="acc-muted konsumen-sale-unit-sub">
                  Rangka: <strong>{selectedUnit.nomor_rangka || '-'}</strong> · Mesin: {selectedUnit.nomor_mesin || '-'}
                </div>
              </>
            ) : (
              <span className="acc-muted">
                {loadingUnits ? 'Memuat unit tersedia...' : 'Belum ada unit motor yang dipilih.'}
              </span>
            )}
          </div>
          <button
            id="btn-open-sale-unit-picker"
            data-testid="btn-open-sale-unit-picker"
            type="button"
            className="dash-btn solid sm"
            disabled={saving}
            onClick={onOpenUnitPicker}
          >
            {selectedUnit ? 'Ganti Unit' : 'Cari & Pilih Unit'}
          </button>
        </div>
      </div>

      <div className="dash-form-row">
        <div className="dash-form-group">
          <label htmlFor="sale-jenis-bbn">Jenis BBN *</label>
          <select
            id="sale-jenis-bbn"
            data-testid="select-sale-jenis-bbn"
            className="dash-input"
            disabled={saving}
            value={saleForm.jenis_bbn}
            onChange={(e) => setSaleForm((s) => ({ ...s, jenis_bbn: e.target.value }))}
          >
            {bbnOptions.map((opt) => (
              <option key={opt.jenis_bbn} value={opt.jenis_bbn}>
                {opt.label || opt.jenis_bbn}
              </option>
            ))}
          </select>
        </div>
        <div className="dash-form-group">
          <label htmlFor="sale-diskon">Diskon (Rp)</label>
          <input
            id="sale-diskon"
            data-testid="input-sale-diskon"
            type="text"
            inputMode="numeric"
            className="dash-input"
            disabled={saving}
            placeholder="0"
            value={formatThousands(saleForm.diskon)}
            onChange={(e) => {
              const nextDiskon = parseMoneyValue(e.target.value, maxOtr);
              setSaleForm((s) => ({ ...s, diskon: nextDiskon }));
            }}
          />
        </div>
      </div>

      {selectedUnit && (
        <div className="konsumen-sale-price-box">
          <div className="konsumen-sale-price-left">
            <span>
              <span className="acc-muted">Harga Kosong: </span>
              <strong>{activeBbnPrice?.hargaKosong != null ? formatRp(activeBbnPrice.hargaKosong) : '-'}</strong>
            </span>
            <span>
              <span className="acc-muted">BBN ({saleForm.jenis_bbn}): </span>
              <strong>{activeBbnPrice?.bbnAmount != null ? formatRp(activeBbnPrice.bbnAmount) : '-'}</strong>
            </span>
          </div>
          <div className="konsumen-sale-price-right">
            <span>
              <span className="acc-muted">Harga OTR: </span>
              <strong className="konsumen-sale-otr-val">
                {activeBbnPrice?.hargaOtr != null ? formatRp(activeBbnPrice.hargaOtr) : '-'}
              </strong>
            </span>
            {Number(saleForm.diskon) > 0 && activeBbnPrice?.hargaOtr != null && (
              <span className="konsumen-sale-after-disc">
                (Setelah diskon: <strong>{formatRp(Math.max(0, activeBbnPrice.hargaOtr - (Number(saleForm.diskon) || 0)))}</strong>)
              </span>
            )}
          </div>
        </div>
      )}

      <div className="dash-form-group">
        <label htmlFor="sale-catatan">Catatan</label>
        <textarea
          id="sale-catatan"
          data-testid="input-sale-catatan"
          rows={2}
          className="dash-input"
          disabled={saving}
          value={saleForm.catatan}
          onChange={(e) => setSaleForm((s) => ({ ...s, catatan: e.target.value }))}
          placeholder="Catatan penjualan (opsional)..."
        />
      </div>

      <div className="dash-modal-actions">
        <button
          id="btn-sale-unit-prev"
          data-testid="button-sale-unit-prev"
          type="button"
          className="dash-btn outline"
          disabled={saving}
          onClick={onBack}
        >
          ← Kembali
        </button>
        <button
          id="btn-sale-submit"
          data-testid="btn-sale-submit"
          type="submit"
          className="dash-btn solid"
          disabled={saving || loadingUnits}
        >
          {saving ? <><Spin />Menyimpan...</> : 'Simpan Penjualan'}
        </button>
      </div>
    </form>
  );
}
