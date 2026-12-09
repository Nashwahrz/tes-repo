import { useEffect, useState } from 'react';
import { getMotorUnitsPage, errorMessage } from '../../../../../api/authServices';
import Modal from '../../../../../shared/components/Modal';
import Pager from '../../../../../shared/components/Pager';
import { Spin } from '../../../../../shared/components/Loading';
import Icon from '../../../../../shared/components/Icon';
import '../../../../../shared/styles/picker.css';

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
      <div className="picker-head-row">
        <label htmlFor={id} style={{ marginBottom: 0 }}>
          {label} {required && <span style={{ color: '#ef4444' }}>*</span>}
        </label>
        {value.length > 0 && (
          <button
            type="button"
            data-testid={`${id}-clear`}
            className="picker-reset-btn"
            onClick={() => onChange?.([])}
          >
            Hapus semua ({value.length})
          </button>
        )}
      </div>

      <button
        id={id}
        data-testid={`${id}-trigger`}
        type="button"
        className={`dash-input picker-trigger${value.length > 0 ? ' is-filled' : ''}${error ? ' dash-input-error' : ''}`}
        onClick={handleOpen}
      >
        <span className="picker-trigger-text">
          {value.length > 0 ? `${value.length} unit motor dipilih` : '-- Pilih Unit Motor Main Dealer --'}
        </span>
        <Icon name="search" size={15} style={{ flexShrink: 0, marginLeft: 8, color: '#64748b' }} />
      </button>

      {value.length > 0 && (
        <div className="picker-selected-box">
          {value.map((u) => (
            <div key={u.id} className="picker-selected-row">
              <div className="picker-selected-text">
                <span className="acc-muted">No. Rangka:</span>{' '}
                <strong>{u.nomor_rangka}</strong>{' '}
                <span className="acc-muted">
                  · {u.motor?.market_name || u.item_code}
                  {u.nomor_mesin ? ` · No. Mesin: ${u.nomor_mesin}` : ''}
                </span>
              </div>
              <button
                type="button"
                data-testid={`${id}-remove-${u.id}`}
                className="picker-selected-remove"
                onClick={() => removeUnit(u.id)}
                aria-label={`Hapus ${u.nomor_rangka}`}
                title="Hapus"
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
              <Icon name="close" size={16} strokeWidth={2.2} />
            </button>
          </div>

          <input
            type="search"
            data-testid={`${id}-search`}
            className="dash-input picker-search"
            placeholder="Cari no. rangka, mesin, kode item, atau model..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <div className="picker-list">
            {loading ? (
              <div className="picker-status">
                <Spin /> <span>Memuat unit Main Dealer...</span>
              </div>
            ) : options.length === 0 ? (
              <div className="picker-status">
                {search ? 'Unit Main Dealer tidak ditemukan.' : 'Tidak ada unit tersedia di Main Dealer.'}
              </div>
            ) : (
              <>
                <label className="picker-select-all">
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
                      className={`picker-option${isSelected ? ' is-checked' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleUnit(u)}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div>
                          <strong>{u.motor?.market_name || u.item_code}</strong>
                          {u.motor?.color_description && (
                            <span className="acc-muted"> · {u.motor.color_description}</span>
                          )}
                        </div>
                        <div className="picker-option-sub">
                          <span>No. Rangka: <strong>{u.nomor_rangka || '-'}</strong></span>
                          {' · '}
                          <span>No. Mesin: <strong>{u.nomor_mesin || '-'}</strong></span>
                          {' · '}
                          <span>Kode: {u.item_code}</span>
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
