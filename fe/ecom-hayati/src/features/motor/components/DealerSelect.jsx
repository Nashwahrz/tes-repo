import { useEffect, useMemo, useState } from 'react';
import { getDealers, errorMessage } from '../../../api/authServices';
import Modal from '../../../shared/components/Modal';
import { Spin } from '../../../shared/components/Loading';
import Icon from '../../../shared/components/Icon';
import { isMainDealer } from '../utils/formatters';
import '../../../shared/styles/picker.css';

export default function DealerSelect({
  id = 'dealer-select',
  label = 'Dealer Tujuan',
  required = true,
  value = '',
  dealers = [],
  excludeMainDealer = false,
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

  const availableDealers = useMemo(
    () => (excludeMainDealer ? dealerOptions.filter((d) => !isMainDealer(d)) : dealerOptions),
    [dealerOptions, excludeMainDealer],
  );

  const selected = useMemo(
    () => availableDealers.find((d) => String(d.id) === String(value)) ?? null,
    [availableDealers, value],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return availableDealers;
    return availableDealers.filter((d) =>
      `${d.dealer_name ?? ''} ${d.address ?? ''} ${d.dealer_code ?? ''}`
        .toLowerCase()
        .includes(q),
    );
  }, [availableDealers, search]);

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

      <div className="picker-wrap">
        <button
          id={id}
          data-testid={`${id}-trigger`}
          type="button"
          className={`dash-input picker-trigger${displayText ? ' is-filled has-clear' : ''}${error ? ' dash-input-error' : ''}`}
          onClick={handleOpen}
        >
          <span className="picker-trigger-text">
            {displayText || placeholder}
          </span>
          {!displayText && <Icon name="search" size={15} style={{ flexShrink: 0, marginLeft: 8, color: '#64748b' }} />}
        </button>

        {displayText && (
          <button
            type="button"
            data-testid={`${id}-clear`}
            className="picker-clear"
            onClick={handleClear}
            aria-label="Hapus pilihan dealer"
            title="Hapus pilihan"
          >
            <Icon name="close" size={14} strokeWidth={2.2} />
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
              <Icon name="close" size={16} strokeWidth={2.2} />
            </button>
          </div>

          <input
            type="search"
            data-testid={`${id}-search`}
            className="dash-input picker-search"
            placeholder="Cari nama dealer atau alamat..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <div className="picker-list">
            {loading ? (
              <div className="picker-status">
                <Spin /> <span>Memuat daftar dealer...</span>
              </div>
            ) : filtered.length === 0 ? (
              <div className="picker-status">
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
                    className={`picker-option${isSelected ? ' is-selected' : ''}`}
                    onClick={() => handleSelect(d)}
                  >
                    <div>
                      <div>
                        <strong>{d.dealer_name}</strong>
                      </div>
                      {d.address && (
                        <div className="picker-option-sub">
                          {d.address}
                        </div>
                      )}
                    </div>
                    {isSelected && <span className="picker-option-tag">Terpilih</span>}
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
