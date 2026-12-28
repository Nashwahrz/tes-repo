import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../../../shared/components/Icon';
import '../styles/motor.css';

export function useMotorFilterOptions(rows = [], mapRow, marketFilter = '', colorFilter = '') {
  const mapped = useMemo(
    () => rows.map((row) => ({ row, ...mapRow(row) })),
    [rows, mapRow],
  );

  const marketOptions = useMemo(() => {
    const set = new Set();
    mapped.forEach((m) => {
      if (colorFilter && m.color !== colorFilter) return;
      if (m.marketName) set.add(m.marketName);
    });
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [mapped, colorFilter]);

  const colorOptions = useMemo(() => {
    const set = new Set();
    mapped.forEach((m) => {
      if (marketFilter && m.marketName !== marketFilter) return;
      if (m.color) set.add(m.color);
    });
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [mapped, marketFilter]);

  return { mapped, marketOptions, colorOptions };
}

/**
 * Hook filter bersama untuk pencarian teks, Nama Motor, dan Warna Motor (two-way cascading).
 * @param {Array} rows Daftar data mentah
 * @param {(row: any) => { marketName?: string, color?: string, searchText?: string }} mapRow
 */
export function useMotorFilter(rows = [], mapRow) {
  const [search, setSearch] = useState('');
  const [marketFilter, setMarketFilter] = useState('');
  const [colorFilter, setColorFilter] = useState('');

  const { mapped, marketOptions, colorOptions } = useMotorFilterOptions(
    rows,
    mapRow,
    marketFilter,
    colorFilter,
  );

  const handleMarketChange = (nextMarket) => {
    setMarketFilter(nextMarket);
    if (nextMarket && colorFilter) {
      const hasColor = mapped.some(
        (m) => m.marketName === nextMarket && m.color === colorFilter,
      );
      if (!hasColor) setColorFilter('');
    }
  };

  const handleColorChange = (nextColor) => {
    setColorFilter(nextColor);
    if (nextColor && marketFilter) {
      const hasMarket = mapped.some(
        (m) => m.marketName === marketFilter && m.color === nextColor,
      );
      if (!hasMarket) setMarketFilter('');
    }
  };

  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return mapped
      .filter((m) => {
        if (marketFilter && m.marketName !== marketFilter) return false;
        if (colorFilter && m.color !== colorFilter) return false;
        if (!term) return true;
        return (m.searchText ?? `${m.marketName ?? ''} ${m.color ?? ''}`)
          .toLowerCase()
          .includes(term);
      })
      .map((m) => m.row);
  }, [mapped, search, marketFilter, colorFilter]);

  const resetFilters = () => {
    setSearch('');
    setMarketFilter('');
    setColorFilter('');
  };

  return {
    search,
    setSearch,
    marketFilter,
    setMarketFilter: handleMarketChange,
    colorFilter,
    setColorFilter: handleColorChange,
    marketOptions,
    colorOptions,
    filteredRows,
    resetFilters,
    hasActiveFilter: Boolean(search.trim() || marketFilter || colorFilter),
  };
}

export function SearchableFilterSelect({
  value = '',
  options = [],
  placeholder = 'Semua',
  searchPlaceholder = 'Cari...',
  clearLabel = 'Hapus filter',
  testId,
  onChange,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.toLowerCase().includes(q));
  }, [options, query]);

  return (
    <div
      ref={wrapRef}
      className="motor-filter-group"
      style={{ position: 'relative' }}
    >
      <button
        type="button"
        data-testid={testId}
        className="dash-select"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          minWidth: 165,
          textAlign: 'left',
          cursor: 'pointer',
        }}
        onClick={() => {
          setQuery('');
          setOpen((v) => !v);
        }}
      >
        <span
          style={{
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            maxWidth: 180,
          }}
        >
          {value || placeholder}
        </span>
      </button>

      {value && (
        <button
          type="button"
          className="motor-filter-clear"
          onClick={() => {
            onChange?.('');
            setOpen(false);
          }}
          title={clearLabel}
          aria-label={clearLabel}
        >
          <Icon name="close" size={15} strokeWidth={2.2} />
        </button>
      )}

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            zIndex: 40,
            minWidth: 230,
            maxWidth: 300,
            background: '#fff',
            border: '1px solid #cbd5e1',
            borderRadius: 8,
            boxShadow: '0 10px 25px rgba(15, 23, 42, 0.14)',
            padding: 8,
          }}
        >
          <input
            type="search"
            className="dash-input"
            style={{ marginBottom: 6, padding: '6px 8px', fontSize: 12.5 }}
            placeholder={searchPlaceholder}
            value={query}
            autoFocus
            onChange={(e) => setQuery(e.target.value)}
          />
          <div style={{ maxHeight: 210, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
            <button
              type="button"
              onClick={() => {
                onChange?.('');
                setOpen(false);
              }}
              style={{
                textAlign: 'left',
                padding: '6px 8px',
                borderRadius: 6,
                border: 'none',
                background: !value ? '#eff6ff' : 'transparent',
                fontWeight: !value ? 600 : 400,
                fontSize: 12.5,
                cursor: 'pointer',
              }}
            >
              {placeholder}
            </button>
            {filteredOptions.length === 0 ? (
              <div className="acc-muted" style={{ padding: '8px', fontSize: 12 }}>
                Tidak ditemukan
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const active = opt === value;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      onChange?.(opt);
                      setOpen(false);
                    }}
                    style={{
                      textAlign: 'left',
                      padding: '6px 8px',
                      borderRadius: 6,
                      border: 'none',
                      background: active ? '#eff6ff' : 'transparent',
                      color: active ? '#1d4ed8' : '#1e293b',
                      fontWeight: active ? 600 : 400,
                      fontSize: 12.5,
                      cursor: 'pointer',
                    }}
                  >
                    {opt}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Toolbar filter bersama: pencarian teks + dropdown Nama Motor & Warna Motor yang bisa di-search.
 */
export default function MotorFilterToolbar({
  search = '',
  onSearchChange,
  searchPlaceholder = 'Cari kode item, nama motor, atau warna...',
  searchTestId,
  marketFilter = '',
  marketOptions = [],
  onMarketChange,
  marketTestId,
  colorFilter = '',
  colorOptions = [],
  onColorChange,
  colorTestId,
  className = '',
  style,
  children,
}) {
  return (
    <div className={`motor-toolbar${className ? ` ${className}` : ''}`} style={style}>
      <input
        type="search"
        data-testid={searchTestId}
        className="dash-input dash-input-search"
        style={{ marginBottom: 0, flex: '1 1 200px' }}
        placeholder={searchPlaceholder}
        value={search}
        onChange={(e) => onSearchChange?.(e.target.value)}
      />

      <SearchableFilterSelect
        value={marketFilter}
        options={marketOptions}
        placeholder="Semua Nama Motor"
        searchPlaceholder="Cari nama motor..."
        clearLabel="Hapus filter nama motor"
        testId={marketTestId}
        onChange={onMarketChange}
      />

      <SearchableFilterSelect
        value={colorFilter}
        options={colorOptions}
        placeholder="Semua Warna"
        searchPlaceholder="Cari warna motor..."
        clearLabel="Hapus filter warna"
        testId={colorTestId}
        onChange={onColorChange}
      />

      {children}
    </div>
  );
}
