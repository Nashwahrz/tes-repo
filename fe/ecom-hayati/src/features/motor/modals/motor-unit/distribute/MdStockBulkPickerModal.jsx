import { useMemo, useState } from 'react';
import Modal from '../../../../../shared/components/Modal';
import Icon from '../../../../../shared/components/Icon';

export default function MdStockBulkPickerModal({
  dealer = null,
  motors = [],
  mdStockMap = new Map(),
  dealerStocks = [],
  allocatedElsewhereMap = new Map(),
  initialItems = [],
  onApply,
  onClose,
}) {
  const [search, setSearch] = useState('');
  const [marketFilter, setMarketFilter] = useState('');
  const [colorFilter, setColorFilter] = useState('');
  const [showZeroStock, setShowZeroStock] = useState(false);

  const [qtyByCode, setQtyByCode] = useState(() => {
    const map = {};
    initialItems.forEach((it) => {
      if (!it.item_code) return;
      const q = Math.max(1, Math.floor(Number(it.qty) || 1));
      map[it.item_code] = (map[it.item_code] || 0) + q;
    });
    return map;
  });

  const dealerStockMap = useMemo(() => {
    const map = new Map();
    dealerStocks.forEach((s) => map.set(s.item_code, s));
    return map;
  }, [dealerStocks]);

  const rows = useMemo(
    () =>
      motors
        .map((m) => {
          const totalMd = Number(mdStockMap.get(m.item_code)?.stok_tersedia) || 0;
          const usedElsewhere = Number(allocatedElsewhereMap.get(m.item_code)) || 0;
          const maxAvail = Math.max(0, totalMd - usedElsewhere);
          const dealerAvail = Number(dealerStockMap.get(m.item_code)?.stok_tersedia) || 0;
          return {
            item_code: m.item_code,
            market_name: m.market_name || m.item_code,
            color_description: m.color_description || '',
            totalMd,
            maxAvail,
            dealerAvail,
          };
        })
        .sort((a, b) => {
          const cmpMarket = a.market_name.localeCompare(b.market_name);
          if (cmpMarket !== 0) return cmpMarket;
          return (a.color_description || a.item_code).localeCompare(
            b.color_description || b.item_code,
          );
        }),
    [motors, mdStockMap, allocatedElsewhereMap, dealerStockMap],
  );

  const marketOptions = useMemo(() => {
    const set = new Set();
    rows.forEach((r) => {
      if (!showZeroStock && r.maxAvail === 0 && !(qtyByCode[r.item_code] > 0)) return;
      set.add(r.market_name);
    });
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [rows, showZeroStock, qtyByCode]);

  const colorOptions = useMemo(() => {
    const set = new Set();
    rows.forEach((r) => {
      if (!showZeroStock && r.maxAvail === 0 && !(qtyByCode[r.item_code] > 0)) return;
      if (marketFilter && r.market_name !== marketFilter) return;
      if (r.color_description) set.add(r.color_description);
    });
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [rows, marketFilter, showZeroStock, qtyByCode]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((r) => {
      const selectedQty = Number(qtyByCode[r.item_code]) || 0;
      if (!showZeroStock && r.maxAvail === 0 && selectedQty === 0) return false;
      if (marketFilter && r.market_name !== marketFilter) return false;
      if (colorFilter && r.color_description !== colorFilter) return false;
      if (!term) return true;
      return `${r.item_code} ${r.market_name} ${r.color_description}`
        .toLowerCase()
        .includes(term);
    });
  }, [rows, search, marketFilter, colorFilter, showZeroStock, qtyByCode]);

  const handleMarketChange = (nextMarket) => {
    setMarketFilter(nextMarket);
    if (nextMarket && colorFilter) {
      const hasColor = rows.some(
        (r) => r.market_name === nextMarket && r.color_description === colorFilter,
      );
      if (!hasColor) setColorFilter('');
    }
  };

  const setItemQty = (itemCode, nextQty, maxAvail) => {
    const clamped = Math.max(0, Math.min(maxAvail, Math.floor(Number(nextQty) || 0)));
    setQtyByCode((prev) => {
      const next = { ...prev };
      if (clamped <= 0) {
        delete next[itemCode];
      } else {
        next[itemCode] = clamped;
      }
      return next;
    });
  };

  const toggleRow = (row) => {
    const current = Number(qtyByCode[row.item_code]) || 0;
    if (current > 0) {
      setItemQty(row.item_code, 0, row.maxAvail);
    } else if (row.maxAvail > 0) {
      setItemQty(row.item_code, 1, row.maxAvail);
    }
  };

  const selectedEntries = useMemo(() => {
    const rowMap = new Map(rows.map((r) => [r.item_code, r]));
    return Object.entries(qtyByCode)
      .filter(([, q]) => Number(q) > 0)
      .map(([code, q]) => {
        const info = rowMap.get(code);
        return {
          market_name: info?.market_name || code,
          item_code: code,
          qty: Number(q),
        };
      });
  }, [qtyByCode, rows]);

  const totalSelectedUnits = useMemo(
    () => selectedEntries.reduce((sum, it) => sum + it.qty, 0),
    [selectedEntries],
  );

  const handleApply = () => {
    onApply(selectedEntries);
  };

  return (
    <Modal onClose={onClose} dismissOnBackdrop style={{ maxWidth: 880, width: '95vw' }}>
      <div className="dash-modal-head">
        <div>
          <h3>Pilih Unit dari Stok Main Dealer</h3>
          <div className="acc-muted" style={{ fontSize: 12.5, marginTop: 2 }}>
            {dealer
              ? `Tujuan: ${dealer.dealer_name} — centang varian atau atur Qty langsung.`
              : 'Centang beberapa varian motor sekaligus dan atur Qty distribusi.'}
          </div>
        </div>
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
          data-testid="input-bulk-picker-search"
          className="dash-input dash-input-search"
          style={{ marginBottom: 0, flex: '1 1 200px' }}
          placeholder="Cari nama pasar, warna, atau kode item..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="motor-filter-group">
          <select
            data-testid="select-bulk-picker-market"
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
            data-testid="select-bulk-picker-color"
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

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '6px 0 10px' }}>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: '#475569', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={showZeroStock}
            onChange={(e) => setShowZeroStock(e.target.checked)}
          />
          <span>Tampilkan stok MD kosong (0)</span>
        </label>
        <span className="acc-muted" style={{ fontSize: 12.5 }}>
          Menampilkan {filtered.length} varian
        </span>
      </div>

      {filtered.length === 0 ? (
        <p className="dash-empty">
          {search || marketFilter || colorFilter
            ? 'Varian motor tidak ditemukan.'
            : 'Tidak ada stok Main Dealer yang tersedia untuk didistribusikan.'}
        </p>
      ) : (
        <div className="dash-table-wrap" style={{ maxHeight: 380, overflowY: 'auto' }}>
          <table className="dash-table">
            <thead>
              <tr>
                <th style={{ width: 42, textAlign: 'center' }}>Pilih</th>
                <th>Motor & Warna</th>
                {dealer && <th style={{ width: 110, textAlign: 'center' }}>Stok Dealer</th>}
                <th style={{ width: 120, textAlign: 'center' }}>Sisa Stok MD</th>
                <th style={{ width: 165, textAlign: 'center' }}>Qty Distribusi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const qty = Number(qtyByCode[r.item_code]) || 0;
                const checked = qty > 0;
                const disabled = r.maxAvail <= 0;

                return (
                  <tr
                    key={r.item_code}
                    style={{
                      background: checked ? '#f0fdf4' : undefined,
                      opacity: disabled && !checked ? 0.6 : 1,
                    }}
                  >
                    <td style={{ textAlign: 'center' }}>
                      <input
                        type="checkbox"
                        data-testid={`checkbox-bulk-unit-${r.item_code}`}
                        checked={checked}
                        disabled={disabled && !checked}
                        onChange={() => toggleRow(r)}
                        aria-label={`Pilih ${r.market_name} ${r.color_description}`}
                      />
                    </td>
                    <td
                      onClick={() => !disabled && toggleRow(r)}
                      style={{ cursor: disabled ? 'default' : 'pointer' }}
                    >
                      <div><strong>{r.market_name}</strong></div>
                      <div className="acc-muted motor-subtext">
                        {r.item_code}
                        {r.color_description ? ` · ${r.color_description}` : ''}
                      </div>
                    </td>
                    {dealer && (
                      <td style={{ textAlign: 'center' }}>
                        <span className="motor-qty-pill">{r.dealerAvail}</span>
                      </td>
                    )}
                    <td style={{ textAlign: 'center' }}>
                      <span className={`motor-qty-pill ${r.maxAvail > 0 ? 'is-available' : ''}`}>
                        {r.maxAvail}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                        <button
                          type="button"
                          className="dash-btn outline sm"
                          style={{ minWidth: 28, padding: '2px 8px' }}
                          disabled={qty <= 0}
                          onClick={() => setItemQty(r.item_code, qty - 1, r.maxAvail)}
                          aria-label={`Kurangi qty ${r.item_code}`}
                        >
                          -
                        </button>
                        <input
                          type="number"
                          data-testid={`input-bulk-qty-${r.item_code}`}
                          className="dash-input"
                          style={{ width: 60, textAlign: 'center', marginBottom: 0, padding: '4px 6px' }}
                          min={0}
                          max={r.maxAvail}
                          disabled={disabled && !checked}
                          value={qty === 0 ? '' : qty}
                          placeholder="0"
                          onChange={(e) => setItemQty(r.item_code, e.target.value, r.maxAvail)}
                        />
                        <button
                          type="button"
                          className="dash-btn outline sm"
                          style={{ minWidth: 28, padding: '2px 8px' }}
                          disabled={disabled || qty >= r.maxAvail}
                          onClick={() => setItemQty(r.item_code, qty + 1, r.maxAvail)}
                          aria-label={`Tambah qty ${r.item_code}`}
                        >
                          +
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div
        className="dash-modal-actions"
        style={{
          marginTop: 14,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
          <span>
            <strong>{selectedEntries.length}</strong> varian dipilih · Total{' '}
            <strong>{totalSelectedUnits}</strong> unit
          </span>
          {selectedEntries.length > 0 && (
            <button
              type="button"
              className="dash-btn outline sm"
              onClick={() => setQtyByCode({})}
            >
              Reset Pilihan
            </button>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="dash-btn outline"
            onClick={onClose}
          >
            Batal
          </button>
          <button
            type="button"
            data-testid="btn-bulk-picker-apply"
            className="dash-btn solid"
            onClick={handleApply}
          >
            Terapkan ({totalSelectedUnits} unit)
          </button>
        </div>
      </div>
    </Modal>
  );
}
