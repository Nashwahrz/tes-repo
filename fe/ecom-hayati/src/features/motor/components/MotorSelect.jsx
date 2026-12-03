import { useEffect, useState } from 'react';
import { getMotorsPage, errorMessage } from '../../../api/authServices';
import Modal from '../../../shared/components/Modal';
import { Spin } from '../../../shared/components/Loading';
import Icon from '../../../shared/components/Icon';
import '../../../shared/styles/picker.css';

const formatMotorLabel = (m) =>
  `${m.item_code} — ${m.market_name} (${m.type_code} · ${m.color_description})`;

export default function MotorSelect({
  id = 'motor-select',
  label = 'Model Motor (Kode Item)',
  required = true,
  value = '',
  error = '',
  onChange,
  onError,
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [options, setOptions] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!value && selected) {
      setSelected(null);
    }
  }, [value, selected]);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await getMotorsPage({
          page: 1,
          per_page: 10,
          search: search.trim() || undefined,
        });
        if (!active) return;
        setOptions(res.rows);
        setTotal(res.meta?.total ?? res.rows.length);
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
  }, [open, search, onError]);

  const handleOpen = () => {
    setSearch('');
    setOpen(true);
  };

  const handleSelect = (m) => {
    setSelected(m);
    onChange?.(m.item_code, m);
    setOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    setSelected(null);
    onChange?.('', null);
  };

  const displayText = selected
    ? formatMotorLabel(selected)
    : value
      ? value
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
            {displayText || '-- Pilih Model Motor --'}
          </span>
          {!displayText && <Icon name="search" size={15} style={{ flexShrink: 0, marginLeft: 8, color: '#64748b' }} />}
        </button>

        {displayText && (
          <button
            type="button"
            data-testid={`${id}-clear`}
            className="picker-clear"
            onClick={handleClear}
            aria-label="Hapus pilihan motor"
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
            <h3>Pilih Model Motor</h3>
            <button
              type="button"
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
            placeholder="Cari kode item, tipe, warna, atau nama pasar..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <div className="picker-list">
            {loading ? (
              <div className="picker-status">
                <Spin /> <span>Mencari model motor...</span>
              </div>
            ) : options.length === 0 ? (
              <div className="picker-status">
                Model motor tidak ditemukan.
              </div>
            ) : (
              <>
                {options.map((m) => {
                  const isSelected = value === m.item_code;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      data-testid={`${id}-option-${m.item_code}`}
                      className={`picker-option${isSelected ? ' is-selected' : ''}`}
                      onClick={() => handleSelect(m)}
                    >
                      <div>
                        <div>
                          <strong>{m.item_code}</strong> — {m.market_name}
                        </div>
                        <div className="picker-option-sub">
                          {m.type_code} · {m.color_description} ({m.class})
                        </div>
                      </div>
                      {isSelected && <span className="picker-option-tag">Terpilih</span>}
                    </button>
                  );
                })}
                {total > options.length && (
                  <div className="picker-list-footer">
                    Menampilkan {options.length} dari {total} hasil — ketik lebih spesifik untuk menyaring
                  </div>
                )}
              </>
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
