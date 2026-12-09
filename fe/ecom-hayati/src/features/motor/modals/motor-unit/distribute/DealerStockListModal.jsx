import Modal from '../../../../../shared/components/Modal';
import Icon from '../../../../../shared/components/Icon';
import MotorFilterToolbar, { useMotorFilter } from '../../../components/MotorFilterToolbar';

const mapStockRow = (s) => ({
  marketName: s.motor?.market_name ?? '',
  color: s.motor?.color_description ?? '',
  searchText: `${s.item_code ?? ''} ${s.motor?.market_name ?? ''} ${s.motor?.color_description ?? ''}`,
});

export default function DealerStockListModal({ dealer, stocks = [], onClose }) {
  const {
    search,
    setSearch,
    marketFilter,
    setMarketFilter,
    colorFilter,
    setColorFilter,
    marketOptions,
    colorOptions,
    filteredRows: filtered,
    hasActiveFilter,
  } = useMotorFilter(stocks, mapStockRow);

  return (
    <Modal onClose={onClose} dismissOnBackdrop>
      <div className="dash-modal-head">
        <h3>Stok Dealer: {dealer?.dealer_name || '-'}</h3>
        <button
          type="button"
          className="dash-modal-close"
          onClick={onClose}
          aria-label="Tutup"
          title="Tutup"
        >
          <Icon name="close" size={16} strokeWidth={2.2} />
        </button>
      </div>

      <MotorFilterToolbar
        style={{ marginTop: 10 }}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari kode item, nama motor, atau warna..."
        searchTestId="input-dealer-stock-modal-search"
        marketFilter={marketFilter}
        marketOptions={marketOptions}
        onMarketChange={setMarketFilter}
        marketTestId="select-dealer-stock-modal-market"
        colorFilter={colorFilter}
        colorOptions={colorOptions}
        onColorChange={setColorFilter}
        colorTestId="select-dealer-stock-modal-color"
      />

      {filtered.length === 0 ? (
        <p className="dash-empty">
          {hasActiveFilter
            ? 'Data stok tidak ditemukan.'
            : 'Dealer ini belum memiliki stok motor.'}
        </p>
      ) : (
        <div className="dash-table-wrap" style={{ maxHeight: 380, overflowY: 'auto' }}>
          <table className="dash-table">
            <thead>
              <tr>
                <th style={{ width: 46, textAlign: 'center' }}>No</th>
                <th>Motor</th>
                <th style={{ textAlign: 'center' }}>Tersedia</th>
                <th style={{ textAlign: 'center' }}>Dalam Proses</th>
                <th style={{ textAlign: 'center' }}>Stok Gudang</th>
                <th style={{ textAlign: 'center' }}>Stok Rusak</th>
                <th style={{ textAlign: 'center' }}>Terjual</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s, idx) => (
                <tr key={s.id}>
                  <td style={{ textAlign: 'center' }} className="acc-muted">{idx + 1}</td>
                  <td>
                    <div><strong>{s.motor?.market_name || s.item_code}</strong></div>
                    <div className="acc-muted motor-subtext">
                      {s.item_code}
                      {s.motor?.color_description ? ` · ${s.motor.color_description}` : ''}
                    </div>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <span className="motor-qty-pill is-available">{s.stok_tersedia ?? 0}</span>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <span className="motor-qty-pill is-process">{s.stok_dalam_proses ?? 0}</span>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <span className="motor-qty-pill is-warehouse">{s.stok_gudang ?? 0}</span>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <span className="motor-qty-pill is-damaged">{s.stok_rusak ?? 0}</span>
                  </td>
                  {/* <td style={{ textAlign: 'center' }}>
                    <span className="motor-qty-pill">{s.stok_rusak ?? 0}</span>
                  </td> */}
                  <td style={{ textAlign: 'center' }}>
                    <span className="motor-qty-pill">{s.stok_terjual ?? 0}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="dash-modal-actions" style={{ marginTop: 14 }}>
        <button
          type="button"
          className="dash-btn outline"
          onClick={onClose}
        >
          Tutup
        </button>
      </div>
    </Modal>
  );
}
