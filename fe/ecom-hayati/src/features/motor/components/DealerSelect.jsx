import { useEffect, useMemo, useState } from 'react';
import { getDealers, errorMessage } from '../../../api/authServices';
import Modal from '../../../shared/components/Modal';
import { Spin } from '../../../shared/components/Loading';

export default function DealerSelect({
  id = 'dealer-select',
  label = 'Dealer Tujuan',
  required = true,
  value = '',
  dealers = [],
  placeholder = '-- Pilih Dealer Tujuan --',
  error = '',
  onChange,
  onError,
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [dealerOptions, setDealerOptions] = useState(dealers);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (dealers.length > 0) {
      setDealerOptions(dealers);
      return undefined;
    }
    let active = true;
    setLoading(true);
    getDealers()
      .then((res) => { if (active) setDealerOptions(res); })
      .catch((err) => { if (active) onError?.(errorMessage(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [dealers, onError]);

  const selected = useMemo(
    () => dealerOptions.find((d) => String(d.id) === String(value)) ?? null,
    [dealerOptions, value],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return dealerOptions;
    return dealerOptions.filter((d) =>
      `${d.dealer_name ?? ''} ${d.address ?? ''} ${d.dealer_code ?? ''}`
        .toLowerCase()
        .includes(q),
    );
  }, [dealerOptions, search]);

  const handleOpen = () => {
    setSearch('');
    setOpen(true);
  };

  const handleSelect = (d) => {
    onChange?.(String(d.id), d);
    setOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange?.('', null);
  };

  const displayText = selected
    ? selected.dealer_name
    : value
      ? `Dealer #${value}`
      : '';

  return (
    <div className={`dash-field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>
        {label} {required && <span style={{ color: '#ef4444' }}>*</span>}
      </label>

      <div style={{ position: 'relative' }}>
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
            paddingRight: displayText ? 34 : 12,
            cursor: 'pointer',
            background: '#fff',
            color: displayText ? 'var(--ink, #1e293b)' : '#94a3b8',
          }}
          onClick={handleOpen}
        >
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {displayText || placeholder}
          </span>
          {!displayText && (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginLeft: 8 }}>
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          )}
        </button>

        {displayText && (
          <button
            type="button"
            data-testid={`${id}-clear`}
            onClick={handleClear}
            aria-label="Hapus pilihan dealer"
            title="Hapus pilihan"
            style={{
              position: 'absolute',
              right: 8,
              top: '50%',
              transform: 'translateY(-50%)',
              background: 'none',
              border: 0,
              cursor: 'pointer',
              color: '#64748b',
              padding: 4,
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        )}
      </div>

      {error && <p className="dash-field-error">{error}</p>}

      {open && (
        <Modal onClose={() => setOpen(false)} dismissOnBackdrop>
          <div className="dash-modal-head">
            <h3>Pilih Dealer Tujuan</h3>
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
            placeholder="Cari nama dealer atau alamat..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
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
                <Spin /> <span>Memuat daftar dealer...</span>
              </div>
            ) : filtered.length === 0 ? (
              <div style={{ padding: '20px 14px', fontSize: '0.9em', color: '#64748b', textAlign: 'center' }}>
                Dealer tidak ditemukan.
              </div>
            ) : (
              filtered.map((d) => {
                const isSelected = String(value) === String(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    data-testid={`${id}-option-${d.id}`}
                    onClick={() => handleSelect(d)}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '10px 14px',
                      border: 0,
                      borderBottom: '1px solid #f1f5f9',
                      background: isSelected ? '#fff0e6' : '#fff',
                      color: '#1e293b',
                      cursor: 'pointer',
                      fontSize: '0.9em',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                    onMouseEnter={(e) => { if (!isSelected) e.currentTarget.style.background = '#f8fafc'; }}
                    onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.background = '#fff'; }}
                  >
                    <div>
                      <div>
                        <strong>{d.dealer_name}</strong>
                      </div>
                      {d.address && (
                        <div style={{ fontSize: '0.84em', color: '#64748b', marginTop: 2 }}>
                          {d.address}
                        </div>
                      )}
                    </div>
                    {isSelected && (
                      <span style={{ color: 'var(--accent, #c42d00)', fontWeight: 600, fontSize: '0.85em', flexShrink: 0 }}>
                        Terpilih
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          <div className="dash-modal-actions" style={{ marginTop: 14 }}>
            <button type="button" className="dash-btn outline" onClick={() => setOpen(false)}>
              Tutup
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
