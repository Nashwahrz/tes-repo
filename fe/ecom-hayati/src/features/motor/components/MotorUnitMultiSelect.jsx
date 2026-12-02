import { useEffect, useState } from 'react';
import { getMotorUnitsPage, errorMessage } from '../../../api/authServices';
import Modal from '../../../shared/components/Modal';
import Pager from '../../../shared/components/Pager';
import { Spin } from '../../../shared/components/Loading';

export default function MotorUnitMultiSelect({
  id = 'motor-unit-multi-select',
  label = 'Unit Motor (Main Dealer)',
  required = true,
  value = [],
  error = '',
  onChange,
  onError,
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [options, setOptions] = useState([]);
  const [meta, setMeta] = useState({ page: 1, lastPage: 1, total: 0, perPage: 10 });
  const [loading, setLoading] = useState(false);

  const selectedIds = new Set(value.map((u) => u.id));

  useEffect(() => {
    if (!open) return undefined;
    let active = true;

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await getMotorUnitsPage({
          page,
          per_page: 10,
          unassigned_dealer: 1,
          status: 'AVAILABLE',
          search: search.trim() || undefined,
        });
        if (!active) return;
        setOptions(res.rows);
        setMeta(res.meta);
      } catch (err) {
        if (active) onError?.(errorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, page, search, onError]);

  const handleOpen = () => {
    setSearch('');
    setPage(1);
    setOpen(true);
  };

  const toggleUnit = (unit) => {
    if (selectedIds.has(unit.id)) {
      onChange?.(value.filter((u) => u.id !== unit.id));
    } else {
      onChange?.([...value, unit]);
    }
  };

  const allOnPageSelected =
    options.length > 0 && options.every((u) => selectedIds.has(u.id));

  const toggleAllOnPage = () => {
    if (allOnPageSelected) {
      const pageIds = new Set(options.map((u) => u.id));
      onChange?.(value.filter((u) => !pageIds.has(u.id)));
    } else {
      const merged = [...value];
      options.forEach((u) => {
        if (!selectedIds.has(u.id)) merged.push(u);
      });
      onChange?.(merged);
    }
  };

  const removeUnit = (idToRemove) => {
    onChange?.(value.filter((u) => u.id !== idToRemove));
  };

  return (
    <div className={`dash-field ${error ? 'has-error' : ''}`}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <label htmlFor={id} style={{ marginBottom: 0 }}>
          {label} {required && <span style={{ color: '#ef4444' }}>*</span>}
        </label>
        {value.length > 0 && (
          <button
            type="button"
            data-testid={`${id}-clear`}
            onClick={() => onChange?.([])}
            style={{
              background: 'none',
              border: 0,
              color: '#dc2626',
              cursor: 'pointer',
              fontSize: '0.82em',
              textDecoration: 'underline',
              padding: 0,
            }}
          >
            Hapus semua ({value.length})
          </button>
        )}
      </div>

      <button
        id={id}
        data-testid={`${id}-trigger`}
        type="button"
        className={`dash-input ${error ? 'dash-input-error' : ''}`}
        style={{
          width: '100%',
          textAlign: 'left',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: 'pointer',
          background: '#fff',
          color: value.length > 0 ? 'var(--ink, #1e293b)' : '#94a3b8',
        }}
        onClick={handleOpen}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {value.length > 0 ? `${value.length} unit motor dipilih` : '-- Pilih Unit Motor Main Dealer --'}
        </span>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginLeft: 8 }}>
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
      </button>

      {value.length > 0 && (
        <div
          style={{
            marginTop: 8,
            maxHeight: 130,
            overflowY: 'auto',
            border: '1px solid #e2e8f0',
            borderRadius: 8,
            background: '#f8fafc',
            padding: '6px 10px',
            fontSize: '0.85em',
          }}
        >
          {value.map((u) => (
            <div
              key={u.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '4px 0',
                borderBottom: '1px solid #e2e8f0',
              }}
            >
              <div style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                <strong>{u.nomor_rangka}</strong>{' '}
                <span className="acc-muted">· {u.motor?.market_name || u.item_code}</span>
              </div>
              <button
                type="button"
                data-testid={`${id}-remove-${u.id}`}
                onClick={() => removeUnit(u.id)}
                aria-label={`Hapus ${u.nomor_rangka}`}
                title="Hapus"
                style={{
                  background: 'none',
                  border: 0,
                  cursor: 'pointer',
                  color: '#64748b',
                  padding: 2,
                  lineHeight: 1,
                  flexShrink: 0,
                }}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      {error && <p className="dash-field-error">{error}</p>}

      {open && (
        <Modal onClose={() => setOpen(false)} dismissOnBackdrop>
          <div className="dash-modal-head">
            <h3>Pilih Unit Motor Main Dealer</h3>
            <button
              type="button"
              data-testid={`${id}-close`}
              className="dash-modal-close"
              onClick={() => setOpen(false)}
              aria-label="Tutup"
              title="Tutup"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          <input
            type="search"
            data-testid={`${id}-search`}
            className="dash-input"
            style={{ marginTop: 10, marginBottom: 12 }}
            placeholder="Cari no. rangka, mesin, kode item, atau model..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <div
            style={{
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              maxHeight: 320,
              overflowY: 'auto',
              background: '#fff',
            }}
          >
            {loading ? (
              <div style={{ padding: '18px 14px', fontSize: '0.9em', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <Spin /> <span>Memuat unit Main Dealer...</span>
              </div>
            ) : options.length === 0 ? (
              <div style={{ padding: '20px 14px', fontSize: '0.9em', color: '#64748b', textAlign: 'center' }}>
                {search ? 'Unit Main Dealer tidak ditemukan.' : 'Tidak ada unit tersedia di Main Dealer.'}
              </div>
            ) : (
              <>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '9px 14px',
                    borderBottom: '1px solid #e2e8f0',
                    background: '#f8fafc',
                    fontSize: '0.85em',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    data-testid={`${id}-select-all`}
                    checked={allOnPageSelected}
                    onChange={toggleAllOnPage}
                  />
                  <span>Pilih semua di halaman ini ({options.length})</span>
                </label>

                {options.map((u) => {
                  const isSelected = selectedIds.has(u.id);
                  return (
                    <label
                      key={u.id}
                      data-testid={`${id}-option-${u.id}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '10px 14px',
                        borderBottom: '1px solid #f1f5f9',
                        background: isSelected ? '#fffbeb' : '#fff',
                        cursor: 'pointer',
                        fontSize: '0.9em',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleUnit(u)}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div>
                          <strong>{u.nomor_rangka}</strong>{' '}
                          <span className="acc-muted">· {u.nomor_mesin}</span>
                        </div>
                        <div style={{ fontSize: '0.84em', color: '#64748b', marginTop: 2 }}>
                          {u.motor?.market_name || u.item_code} ({u.item_code})
                          {u.motor?.color_description ? ` · ${u.motor.color_description}` : ''}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </>
            )}
          </div>

          {!loading && meta.total > 0 && (
            <div style={{ marginTop: 10 }}>
              <Pager
                page={meta.page}
                lastPage={meta.lastPage}
                total={meta.total}
                unit="unit"
                onPage={setPage}
              />
            </div>
          )}

          <div className="dash-modal-actions" style={{ marginTop: 14 }}>
            <button
              type="button"
              data-testid={`${id}-done`}
              className="dash-btn solid"
              onClick={() => setOpen(false)}
            >
              Selesai ({value.length} dipilih)
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
