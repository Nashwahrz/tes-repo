// src/features/motor/components/MotorPriceSelect.jsx
import { useEffect, useState } from 'react';
import { getMotorPricesAktifPage, errorMessage } from '../../../api/authServices';
import Modal from '../../../shared/components/Modal';
import { Spin } from '../../../shared/components/Loading';
import Icon from '../../../shared/components/Icon';
import { formatRp } from '../utils/formatters';
import '../../../shared/styles/picker.css';

const formatPriceLabel = (p) =>
  `${p.item_code} — ${p.motor?.market_name || '-'} (${p.tahun_produksi})`;

export default function MotorPriceSelect({
  id = 'motor-price-select',
  label = 'Harga Motor',
  required = true,
  value = '',
  valueKey = 'item_code',
  itemCode = '',
  disabled = false,
  placeholder = '-- Pilih Harga Motor --',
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
    if (disabled && open) {
      setOpen(false);
    }
  }, [disabled, open]);

  useEffect(() => {
    if (!open || disabled) return undefined;
    let active = true;

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await getMotorPricesAktifPage({
          page: 1,
          per_page: 10,
          search: search.trim() || undefined,
          item_code: itemCode || undefined,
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
  }, [open, disabled, search, itemCode, onError]);

  const handleOpen = () => {
    if (disabled) return;
    setSearch('');
    setOpen(true);
  };

  const handleSelect = (p) => {
    setSelected(p);
    onChange?.(valueKey === 'id' ? p.id : p.item_code, p);
    setOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    setSelected(null);
    onChange?.('', null);
  };

  const displayText = selected
    ? formatPriceLabel(selected)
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
          disabled={disabled}
          className={`dash-input picker-trigger${displayText ? ' is-filled' : ''}${displayText && !disabled ? ' has-clear' : ''}${disabled ? ' is-disabled' : ''}${error ? ' dash-input-error' : ''}`}
          onClick={handleOpen}
        >
          <span className="picker-trigger-text">
            {displayText || placeholder}
          </span>
          {!displayText && <Icon name="search" size={15} style={{ flexShrink: 0, marginLeft: 8, color: '#64748b' }} />}
        </button>

        {displayText && !disabled && (
          <button
            type="button"
            data-testid={`${id}-clear`}
            className="picker-clear"
            onClick={handleClear}
            aria-label="Hapus pilihan harga motor"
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
            <h3>Pilih Harga Motor</h3>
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
            placeholder="Cari kode item, tipe, nama pasar, atau tahun..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <div className="picker-list">
            {loading ? (
              <div className="picker-status">
                <Spin /> <span>Mencari harga motor...</span>
              </div>
            ) : options.length === 0 ? (
              <div className="picker-status">
                Harga motor tidak ditemukan.
              </div>
            ) : (
              <>
                {options.map((p) => {
                  const isSelected = selected
                    ? selected.id === p.id
                    : String(value) === String(valueKey === 'id' ? p.id : p.item_code);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      data-testid={`${id}-option-${p.id}`}
                      className={`picker-option${isSelected ? ' is-selected' : ''}`}
                      onClick={() => handleSelect(p)}
                    >
                      <div>
                        <div>
                          <strong>{p.item_code}</strong> — {p.motor?.market_name || '-'} ({p.tahun_produksi})
                        </div>
                        <div className="picker-option-sub">
                          {p.motor ? `${p.motor.type_code} · ${p.motor.color_description} · ` : ''}
                          OTR Hitam: {formatRp(p.otr_hitam)} · OTR Merah: {formatRp(p.otr_merah)}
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
