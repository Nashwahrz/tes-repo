import { useMemo, useState } from 'react';
import Loading from '../../../../../shared/components/Loading';
import Icon from '../../../../../shared/components/Icon';
import Pager from '../../../../../shared/components/Pager';
import MotorFilterToolbar, { useMotorFilterOptions } from '../../MotorFilterToolbar';

const mapMasterMotor = (m) => ({
  marketName: m.market_name || m.item_code || '',
  color: m.color_description || '',
});

const PAGE_SIZE = 10;

export default function MdStockCatalogPicker({
  dIdx = 0,
  rows = [],
  filterOptionsSource = null,
  loading = false,
  serverMeta = null,
  onPageChange,
  serverSearch,
  onServerSearchChange,
  serverMarketFilter,
  onServerMarketChange,
  serverColorFilter,
  onServerColorChange,
  serverStockFilter,
  onServerStockFilterChange,
  dealer = null,
  dealerStocks = [],
  allocatedElsewhereMap = new Map(),
  items = [],
  onChangeItems,
}) {
  const [localSearch, setLocalSearch] = useState('');
  const search = serverSearch !== undefined ? serverSearch : localSearch;
  const setSearch = onServerSearchChange ?? setLocalSearch;
  const [localMarketFilter, setLocalMarketFilter] = useState('');
  const marketFilter = serverMarketFilter !== undefined ? serverMarketFilter : localMarketFilter;
  const setMarketFilter = onServerMarketChange ?? setLocalMarketFilter;
  const [localColorFilter, setLocalColorFilter] = useState('');
  const colorFilter = serverColorFilter !== undefined ? serverColorFilter : localColorFilter;
  const setColorFilter = onServerColorChange ?? setLocalColorFilter;
  const [localStockFilter, setLocalStockFilter] = useState(serverMeta ? 'all' : 'available');
  const stockFilter = serverStockFilter !== undefined ? serverStockFilter : localStockFilter;
  const setStockFilter = onServerStockFilterChange ?? setLocalStockFilter;
  const [onlySelected, setOnlySelected] = useState(false);
  const [page, setPage] = useState(1);

  const optionSource = useMemo(() => {
    const src =
      Array.isArray(filterOptionsSource) && filterOptionsSource.length > 0
        ? filterOptionsSource
        : rows;
    return src.map((r) => ({
      item_code: r.item_code,
      market_name: r.motor?.market_name || r.market_name || r.item_code,
      color_description: r.motor?.color_description || r.color_description || '',
    }));
  }, [filterOptionsSource, rows]);

  const { marketOptions, colorOptions } = useMotorFilterOptions(
    optionSource,
    mapMasterMotor,
    marketFilter,
    colorFilter,
  );

  const handleMarketChange = (nextMarket) => {
    setMarketFilter(nextMarket);
    setPage(1);
    if (nextMarket && colorFilter) {
      const hasColor = optionSource.some(
        (m) => (m.market_name || m.item_code) === nextMarket && m.color_description === colorFilter,
      );
      if (!hasColor) setColorFilter('');
    }
  };

  const handleColorChange = (nextColor) => {
    setColorFilter(nextColor);
    setPage(1);
    if (nextColor && marketFilter) {
      const hasMarket = optionSource.some(
        (m) => (m.market_name || m.item_code) === marketFilter && m.color_description === nextColor,
      );
      if (!hasMarket) setMarketFilter('');
    }
  };

  const itemByCode = useMemo(() => {
    const map = new Map();
    items.forEach((it) => {
      if (!it.item_code || (Number(it.qty) || 0) <= 0) return;
      map.set(it.item_code, it);
    });
    return map;
  }, [items]);

  const dealerStockMap = useMemo(() => {
    const map = new Map();
    dealerStocks.forEach((s) => map.set(s.item_code, s));
    return map;
  }, [dealerStocks]);

  const selectedEntries = useMemo(
    () =>
      items
        .filter((it) => it.item_code && (Number(it.qty) || 0) > 0)
        .map((it) => ({
          item_code: it.item_code,
          market_name: it.market_name || it.item_code,
          color_description: it.color_description || '',
          max_md_stock: Number(it.max_md_stock) || 0,
          qty: Number(it.qty) || 0,
        })),
    [items],
  );

  const totalSelectedUnits = useMemo(
    () => selectedEntries.reduce((sum, it) => sum + it.qty, 0),
    [selectedEntries],
  );

  const displayRows = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!onlySelected) {
      return rows
        .map((r) => {
          const totalMd = Number(r.stok_tersedia) || 0;
          const usedElsewhere = Number(allocatedElsewhereMap.get(r.item_code)) || 0;
          return {
            item_code: r.item_code,
            market_name: r.motor?.market_name || r.item_code,
            color_description: r.motor?.color_description || '',
            totalMd,
            maxAvail: Math.max(0, totalMd - usedElsewhere),
            dealerAvail: Number(dealerStockMap.get(r.item_code)?.stok_tersedia) || 0,
          };
        })
        .filter((r) => {
          if (marketFilter && r.market_name !== marketFilter) return false;
          if (colorFilter && r.color_description !== colorFilter) return false;
          if (term && !`${r.item_code} ${r.market_name} ${r.color_description}`.toLowerCase().includes(term)) {
            return false;
          }
          if (!onServerStockFilterChange) {
            const selectedQty = Number(itemByCode.get(r.item_code)?.qty) || 0;
            if (stockFilter === 'available' && r.maxAvail <= 0 && selectedQty === 0) return false;
            if (stockFilter === 'empty' && r.maxAvail > 0) return false;
          }
          return true;
        });
    }

    return selectedEntries
      .filter((entry) => {
        if (marketFilter && entry.market_name !== marketFilter) return false;
        if (colorFilter && entry.color_description !== colorFilter) return false;
        if (!term) return true;
        return `${entry.item_code} ${entry.market_name} ${entry.color_description}`
          .toLowerCase()
          .includes(term);
      })
      .map((entry) => {
        const usedElsewhere = Number(allocatedElsewhereMap.get(entry.item_code)) || 0;
        const liveRow = rows.find((r) => r.item_code === entry.item_code);
        const totalMd = liveRow ? Number(liveRow.stok_tersedia) || 0 : entry.max_md_stock;
        return {
          item_code: entry.item_code,
          market_name: entry.market_name,
          color_description: entry.color_description,
          totalMd,
          maxAvail: Math.max(0, totalMd - usedElsewhere),
          dealerAvail: Number(dealerStockMap.get(entry.item_code)?.stok_tersedia) || 0,
        };
      });
  }, [onlySelected, rows, selectedEntries, search, marketFilter, colorFilter, stockFilter, onServerStockFilterChange, itemByCode, allocatedElsewhereMap, dealerStockMap]);

  const setItemQty = (row, nextQty) => {
    const clamped = Math.max(0, Math.min(row.maxAvail, Math.floor(Number(nextQty) || 0)));
    const nextMap = new Map(itemByCode);
    if (clamped <= 0) {
      nextMap.delete(row.item_code);
    } else {
      nextMap.set(row.item_code, {
        market_name: row.market_name,
        item_code: row.item_code,
        color_description: row.color_description,
        max_md_stock: row.totalMd,
        qty: clamped,
      });
    }
    onChangeItems([...nextMap.values()]);
  };

  const toggleRow = (row) => {
    const current = Number(itemByCode.get(row.item_code)?.qty) || 0;
    if (current > 0) {
      setItemQty(row, 0);
    } else if (row.maxAvail > 0) {
      setItemQty(row, 1);
    }
  };

  const isServerPaginated = Boolean(serverMeta && onPageChange && !onlySelected);
  const totalFiltered = isServerPaginated ? serverMeta.total : displayRows.length;
  const lastPage = isServerPaginated
    ? serverMeta.lastPage
    : Math.max(1, Math.ceil(totalFiltered / PAGE_SIZE));
  const safePage = isServerPaginated ? serverMeta.page : Math.min(page, lastPage);
  const pageRows = useMemo(() => {
    if (isServerPaginated) return displayRows;
    const start = (safePage - 1) * PAGE_SIZE;
    return displayRows.slice(start, start + PAGE_SIZE);
  }, [isServerPaginated, displayRows, safePage]);
  const startIdx = totalFiltered === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIdx = isServerPaginated
    ? Math.min(totalFiltered, (safePage - 1) * PAGE_SIZE + pageRows.length)
    : Math.min(totalFiltered, safePage * PAGE_SIZE);

  return (
    <div className="motor-catalog-picker">
      <MotorFilterToolbar
        className="motor-catalog-toolbar"
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Cari nama pasar, warna, atau kode item..."
        searchTestId={`input-distribute-catalog-search-${dIdx}`}
        marketFilter={marketFilter}
        marketOptions={marketOptions}
        onMarketChange={handleMarketChange}
        marketTestId={`select-distribute-catalog-market-${dIdx}`}
        colorFilter={colorFilter}
        colorOptions={colorOptions}
        onColorChange={handleColorChange}
        colorTestId={`select-distribute-catalog-color-${dIdx}`}
      />

      <div className="motor-catalog-filter-row">
        <div className="motor-catalog-checkboxes">
          {[
            { key: 'available', label: 'Stok Tersedia' },
            { key: 'empty', label: 'Stok Kosong' },
            { key: 'all', label: 'Semua Stok' },
          ].map((opt) => (
            <label
              key={opt.key}
              className="motor-catalog-checkbox-label"
            >
              <input
                type="checkbox"
                data-testid={`checkbox-distribute-stock-filter-${opt.key}-${dIdx}`}
                checked={!onlySelected && stockFilter === opt.key}
                onChange={() => {
                  setOnlySelected(false);
                  setStockFilter(opt.key);
                  setPage(1);
                }}
              />
              <span>{opt.label}</span>
            </label>
          ))}

          <label className="motor-catalog-checkbox-label">
            <input
              type="checkbox"
              data-testid={`checkbox-distribute-only-selected-${dIdx}`}
              checked={onlySelected}
              onChange={(e) => {
                setOnlySelected(e.target.checked);
                setPage(1);
              }}
            />
            <span>Hanya yang dipilih ({selectedEntries.length})</span>
          </label>
        </div>

        <span className="acc-muted motor-catalog-count">
          Menampilkan {startIdx}–{endIdx} dari {totalFiltered} varian
        </span>
      </div>

      {selectedEntries.length > 0 && (
        <div className="motor-catalog-selected-bar">
          <span className="motor-catalog-selected-title">
            Dipilih ({selectedEntries.length} varian · {totalSelectedUnits} unit):
          </span>
          {selectedEntries.map((entry) => (
            <span
              key={entry.item_code}
              className="motor-catalog-selected-chip"
            >
              <span>
                {entry.market_name}
                {entry.color_description ? ` (${entry.color_description})` : ''} ×{' '}
                <strong>{entry.qty}</strong>
              </span>
              <button
                type="button"
                onClick={() =>
                  setItemQty(
                    { ...entry, totalMd: entry.max_md_stock, maxAvail: entry.max_md_stock },
                    0,
                  )
                }
                className="motor-catalog-chip-remove"
                title={`Hapus ${entry.market_name}`}
                aria-label={`Hapus ${entry.market_name}`}
              >
                <Icon name="close" size={12} strokeWidth={2.4} />
              </button>
            </span>
          ))}
          <button
            type="button"
            className="dash-btn outline sm motor-catalog-reset-btn"
            onClick={() => onChangeItems([])}
          >
            Reset Pilihan
          </button>
        </div>
      )}

      {loading && !onlySelected ? (
        <div className="motor-catalog-gap-top">
          <Loading rows={4} />
        </div>
      ) : displayRows.length === 0 ? (
        <p className="dash-empty motor-catalog-gap-top">
          {onlySelected
            ? 'Belum ada unit yang dipilih.'
            : search
              ? 'Varian motor tidak ditemukan.'
              : 'Data stok Main Dealer belum tersedia.'}
        </p>
      ) : (
        <div className="dash-table-wrap motor-catalog-gap-top">
          <table className="dash-table">
            <thead>
              <tr>
                <th className="motor-catalog-col-pick">Pilih</th>
                <th>Motor & Warna</th>
                {dealer && <th className="motor-catalog-col-dealer">Stok Dealer</th>}
                <th className="motor-catalog-col-md">Sisa Stok MD</th>
                <th className="motor-catalog-col-qty">Qty Distribusi</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((r) => {
                const qty = Number(itemByCode.get(r.item_code)?.qty) || 0;
                const checked = qty > 0;
                const disabled = r.maxAvail <= 0;

                return (
                  <tr
                    key={r.item_code}
                    className={`motor-catalog-row${checked ? ' is-checked' : ''}${disabled && !checked ? ' is-disabled' : ''}`}
                  >
                    <td className="motor-catalog-cell-center">
                      <input
                        type="checkbox"
                        data-testid={`checkbox-distribute-unit-${dIdx}-${r.item_code}`}
                        checked={checked}
                        disabled={disabled && !checked}
                        onChange={() => toggleRow(r)}
                        aria-label={`Pilih ${r.market_name} ${r.color_description}`}
                      />
                    </td>
                    <td
                      onClick={() => !disabled && toggleRow(r)}
                      className={`motor-catalog-cell-clickable${disabled ? ' is-disabled' : ''}`}
                    >
                      <div><strong>{r.market_name}</strong></div>
                      <div className="acc-muted motor-subtext">
                        {r.item_code}
                        {r.color_description ? ` · ${r.color_description}` : ''}
                      </div>
                    </td>
                    {dealer && (
                      <td className="motor-catalog-cell-center">
                        <span className="motor-qty-pill">{r.dealerAvail}</span>
                      </td>
                    )}
                    <td className="motor-catalog-cell-center">
                      <span className={`motor-qty-pill ${r.maxAvail > 0 ? 'is-available' : ''}`}>
                        {r.maxAvail}
                      </span>
                    </td>
                    <td>
                      <div className="motor-catalog-qty-wrap">
                        <button
                          type="button"
                          className="dash-btn outline sm motor-catalog-qty-btn"
                          disabled={qty <= 0}
                          onClick={() => setItemQty(r, qty - 1)}
                          aria-label={`Kurangi qty ${r.item_code}`}
                        >
                          -
                        </button>
                        <input
                          type="number"
                          data-testid={`input-distribute-qty-${dIdx}-${r.item_code}`}
                          className="dash-input motor-catalog-qty-input"
                          min={0}
                          max={r.maxAvail}
                          disabled={disabled && !checked}
                          value={qty === 0 ? '' : qty}
                          placeholder="0"
                          onChange={(e) => setItemQty(r, e.target.value)}
                        />
                        <button
                          type="button"
                          className="dash-btn outline sm motor-catalog-qty-btn"
                          disabled={disabled || qty >= r.maxAvail}
                          onClick={() => setItemQty(r, qty + 1)}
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

      <Pager
        page={safePage}
        lastPage={lastPage}
        onPageChange={isServerPaginated ? onPageChange : setPage}
      />
    </div>
  );
}
