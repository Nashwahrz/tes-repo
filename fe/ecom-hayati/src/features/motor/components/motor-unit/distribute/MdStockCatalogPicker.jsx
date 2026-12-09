import { useEffect, useMemo, useState } from 'react';
import { getAllMotors, getMotorStocksPage, errorMessage } from '../../../../../api/authServices';
import Loading from '../../../../../shared/components/Loading';
import Icon from '../../../../../shared/components/Icon';
import Pager from '../../../../../shared/components/Pager';
import MotorFilterToolbar, { useMotorFilterOptions } from '../../MotorFilterToolbar';

const mapMasterMotor = (m) => ({
  marketName: m.market_name || m.item_code || '',
  color: m.color_description || '',
});


export default function MdStockCatalogPicker({
  dIdx = 0,
  mainDealerId = '',
  dealer = null,
  dealerStocks = [],
  allocatedElsewhereMap = new Map(),
  items = [],
  reloadKey = 0,
  onLoadedStocks,
  onChangeItems,
}) {
  const [search, setSearch] = useState('');
  const [marketFilter, setMarketFilter] = useState('');
  const [colorFilter, setColorFilter] = useState('');
  const [stockFilter, setStockFilter] = useState('available');
  const [onlySelected, setOnlySelected] = useState(false);
  const [allMotors, setAllMotors] = useState([]);
  const [rows, setRows] = useState([]);
  const [perPage, setPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getAllMotors()
      .then((list) => {
        if (active) setAllMotors(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const optionSource = useMemo(() => {
    if (allMotors.length > 0) return allMotors;
    return rows.map((r) => ({
      item_code: r.item_code,
      market_name: r.motor?.market_name || r.item_code,
      color_description: r.motor?.color_description || '',
    }));
  }, [allMotors, rows]);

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

  const loadAllStocks = async () => {
    if (!mainDealerId) {
      setRows([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const first = await getMotorStocksPage({
        page: 1,
        dealer_id: mainDealerId,
      });
      let all = first.rows;
      if (first.meta.lastPage > 1) {
        const rest = await Promise.all(
          Array.from({ length: first.meta.lastPage - 1 }, (_, i) =>
            getMotorStocksPage({
              page: i + 2,
              dealer_id: mainDealerId,
            }),
          ),
        );
        all = [first, ...rest].flatMap((p) => p.rows);
      }
      setRows(all);
      setPerPage(first.meta.perPage || 10);
      onLoadedStocks?.(all);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllStocks();
  }, [mainDealerId, reloadKey]);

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
          const selectedQty = Number(itemByCode.get(r.item_code)?.qty) || 0;
          if (stockFilter === 'available' && r.maxAvail <= 0 && selectedQty === 0) return false;
          if (stockFilter === 'empty' && r.maxAvail > 0) return false;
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
  }, [onlySelected, rows, selectedEntries, search, marketFilter, colorFilter, stockFilter, itemByCode, allocatedElsewhereMap, dealerStockMap]);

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

  const totalFiltered = displayRows.length;
  const lastPage = Math.max(1, Math.ceil(totalFiltered / perPage));
  const safePage = Math.min(page, lastPage);
  const pageRows = useMemo(() => {
    const start = (safePage - 1) * perPage;
    return displayRows.slice(start, start + perPage);
  }, [displayRows, safePage, perPage]);
  const startIdx = totalFiltered === 0 ? 0 : (safePage - 1) * perPage + 1;
  const endIdx = Math.min(totalFiltered, safePage * perPage);

  return (
    <div
      style={{
        background: '#fff',
        border: '1px solid #e2e8f0',
        borderRadius: 8,
        padding: 12,
      }}
    >
      <MotorFilterToolbar
        style={{ marginTop: 0 }}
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

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          marginTop: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          {[
            { key: 'available', label: 'Stok Tersedia' },
            { key: 'empty', label: 'Stok Kosong' },
            { key: 'all', label: 'Semua Stok' },
          ].map((opt) => (
            <label
              key={opt.key}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12.5,
                color: '#475569',
                cursor: 'pointer',
              }}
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

          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12.5,
              color: '#475569',
              cursor: 'pointer',
            }}
          >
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

        <span className="acc-muted" style={{ fontSize: 12.5 }}>
          Menampilkan {startIdx}–{endIdx} dari {totalFiltered} varian
        </span>
      </div>

      {selectedEntries.length > 0 && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 6,
            padding: '8px 10px',
            marginTop: 10,
            marginBottom: 10,
            borderRadius: 8,
            background: '#f0fdf4',
            border: '1px solid #bbf7d0',
          }}
        >
          <span style={{ fontSize: 12.5, fontWeight: 600, color: '#166534', marginRight: 4 }}>
            Dipilih ({selectedEntries.length} varian · {totalSelectedUnits} unit):
          </span>
          {selectedEntries.map((entry) => (
            <span
              key={entry.item_code}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '2px 8px',
                borderRadius: 999,
                background: '#fff',
                border: '1px solid #86efac',
                fontSize: 12,
                color: '#14532d',
              }}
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
                style={{
                  border: 'none',
                  background: 'transparent',
                  padding: 0,
                  cursor: 'pointer',
                  color: '#15803d',
                  display: 'inline-flex',
                  alignItems: 'center',
                }}
                title={`Hapus ${entry.market_name}`}
                aria-label={`Hapus ${entry.market_name}`}
              >
                <Icon name="close" size={12} strokeWidth={2.4} />
              </button>
            </span>
          ))}
          <button
            type="button"
            className="dash-btn outline sm"
            style={{ marginLeft: 'auto' }}
            onClick={() => onChangeItems([])}
          >
            Reset Pilihan
          </button>
        </div>
      )}

      {error && <div className="motor-alert-error" style={{ marginTop: 10 }}>{error}</div>}

      {loading && !onlySelected ? (
        <div style={{ marginTop: 10 }}>
          <Loading rows={4} />
        </div>
      ) : displayRows.length === 0 ? (
        <p className="dash-empty" style={{ marginTop: 10 }}>
          {onlySelected
            ? 'Belum ada unit yang dipilih.'
            : search
              ? 'Varian motor tidak ditemukan.'
              : 'Data stok Main Dealer belum tersedia.'}
        </p>
      ) : (
        <div className="dash-table-wrap" style={{ marginTop: 10 }}>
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
              {pageRows.map((r) => {
                const qty = Number(itemByCode.get(r.item_code)?.qty) || 0;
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
                        data-testid={`checkbox-distribute-unit-${dIdx}-${r.item_code}`}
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
                          onClick={() => setItemQty(r, qty - 1)}
                          aria-label={`Kurangi qty ${r.item_code}`}
                        >
                          -
                        </button>
                        <input
                          type="number"
                          data-testid={`input-distribute-qty-${dIdx}-${r.item_code}`}
                          className="dash-input"
                          style={{ width: 60, textAlign: 'center', marginBottom: 0, padding: '4px 6px' }}
                          min={0}
                          max={r.maxAvail}
                          disabled={disabled && !checked}
                          value={qty === 0 ? '' : qty}
                          placeholder="0"
                          onChange={(e) => setItemQty(r, e.target.value)}
                        />
                        <button
                          type="button"
                          className="dash-btn outline sm"
                          style={{ minWidth: 28, padding: '2px 8px' }}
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
        onPageChange={setPage}
      />
    </div>
  );
}
