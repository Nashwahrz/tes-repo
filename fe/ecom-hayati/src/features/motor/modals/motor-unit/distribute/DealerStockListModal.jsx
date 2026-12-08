import { useMemo, useState } from 'react';
import Modal from '../../../../../shared/components/Modal';
import Icon from '../../../../../shared/components/Icon';


export default function DealerStockListModal({ dealer, stocks = [], onClose }) {
  const [search, setSearch] = useState('');
  const [marketFilter, setMarketFilter] = useState('');
  const [colorFilter, setColorFilter] = useState('');

  const marketOptions = useMemo(() => {
    const set = new Set();
    stocks.forEach((s) => {
      const name = s.motor?.market_name;
      if (name) set.add(name);
    });
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [stocks]);

  const colorOptions = useMemo(() => {
    const set = new Set();
    stocks.forEach((s) => {
      if (marketFilter && s.motor?.market_name !== marketFilter) return;
      const color = s.motor?.color_description;
      if (color) set.add(color);
    });
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [stocks, marketFilter]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return stocks.filter((s) => {
      if (marketFilter && s.motor?.market_name !== marketFilter) return false;
      if (colorFilter && s.motor?.color_description !== colorFilter) return false;
      if (!term) return true;
      return `${s.item_code ?? ''} ${s.motor?.market_name ?? ''} ${s.motor?.color_description ?? ''}`
        .toLowerCase()
        .includes(term);
    });
  }, [stocks, search, marketFilter, colorFilter]);

  const handleMarketChange = (nextMarket) => {
    setMarketFilter(nextMarket);
    if (nextMarket && colorFilter) {
      const hasColor = stocks.some(
        (s) => s.motor?.market_name === nextMarket && s.motor?.color_description === colorFilter,
      );
      if (!hasColor) setColorFilter('');
    }
  };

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

      <div className="motor-toolbar" style={{ marginTop: 10 }}>
        <input
          type="search"
          data-testid="input-dealer-stock-modal-search"
          className="dash-input dash-input-search"
          style={{ marginBottom: 0, flex: '1 1 200px' }}
          placeholder="Cari kode item, nama motor, atau warna..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="motor-filter-group">
          <select
            data-testid="select-dealer-stock-modal-market"
            className="dash-select"
            value={marketFilter}
            onChange={(e) => handleMarketChange(e.target.value)}
          >
            <option value="">Semua Nama Motor</option>
            {marketOptions.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
          {marketFilter && (
            <button
              type="button"
              className="motor-filter-clear"
              onClick={() => handleMarketChange('')}
              title="Hapus filter nama motor"
              aria-label="Hapus filter nama motor"
            >
              <Icon name="close" size={15} strokeWidth={2.2} />
            </button>
          )}
        </div>

        <div className="motor-filter-group">
          <select
            data-testid="select-dealer-stock-modal-color"
            className="dash-select"
            value={colorFilter}
            onChange={(e) => setColorFilter(e.target.value)}
          >
            <option value="">Semua Warna</option>
            {colorOptions.map((color) => (
              <option key={color} value={color}>{color}</option>
            ))}
          </select>
          {colorFilter && (
            <button
              type="button"
              className="motor-filter-clear"
              onClick={() => setColorFilter('')}
              title="Hapus filter warna"
              aria-label="Hapus filter warna"
            >
              <Icon name="close" size={15} strokeWidth={2.2} />
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="dash-empty">
          {search || marketFilter || colorFilter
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
