import { useEffect, useMemo, useState } from 'react';
import {
  getAllMotors,
  getMotorStocksPage,
  distributeMotorUnits,
  errorMessage,
} from '../../../../../api/authServices';
import Loading, { Spin } from '../../../../../shared/components/Loading';
import Modal from '../../../../../shared/components/Modal';
import Icon from '../../../../../shared/components/Icon';
import { isMainDealer } from '../../../utils/formatters';
import DealerSelect from '../../DealerSelect';
import MotorStockSummary from '../MotorStockSummary';
import DealerStockListModal from '../../../modals/motor-unit/distribute/DealerStockListModal';
import MdStockBulkPickerModal from '../../../modals/motor-unit/distribute/MdStockBulkPickerModal';
import '../../../../../shared/styles/picker.css';

function SearchableSelect({
  id,
  label,
  placeholder,
  searchPlaceholder,
  modalTitle,
  value,
  options,
  disabled = false,
  onChange,
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const selected = useMemo(
    () => options.find((opt) => String(opt.value) === String(value)) ?? null,
    [options, value],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) =>
      `${opt.label ?? ''} ${opt.sublabel ?? ''}`.toLowerCase().includes(q),
    );
  }, [options, search]);

  return (
    <div className="dash-field" style={{ marginBottom: 0 }}>
      <label htmlFor={id}>{label}</label>
      <div className="picker-wrap">
        <button
          id={id}
          data-testid={id}
          type="button"
          disabled={disabled}
          className={`dash-input picker-trigger${selected ? ' is-filled has-clear' : ''}`}
          style={{ marginBottom: 0, opacity: disabled ? 0.6 : 1, cursor: disabled ? 'not-allowed' : 'pointer' }}
          onClick={() => {
            if (disabled) return;
            setSearch('');
            setOpen(true);
          }}
        >
          <span className="picker-trigger-text">
            {selected ? selected.label : placeholder}
          </span>
          {!selected && (
            <Icon name="search" size={14} style={{ flexShrink: 0, marginLeft: 8, color: '#64748b' }} />
          )}
        </button>
        {selected && !disabled && (
          <button
            type="button"
            className="picker-clear"
            onClick={(e) => {
              e.stopPropagation();
              onChange?.('');
            }}
            aria-label={`Hapus ${label}`}
            title="Hapus pilihan"
          >
            <Icon name="close" size={14} strokeWidth={2.2} />
          </button>
        )}
      </div>

      {open && (
        <Modal onClose={() => setOpen(false)} dismissOnBackdrop>
          <div className="dash-modal-head">
            <h3>{modalTitle}</h3>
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
            className="dash-input picker-search"
            placeholder={searchPlaceholder}
            value={search}
            autoFocus
            onChange={(e) => setSearch(e.target.value)}
          />

          <div className="picker-list">
            {filtered.length === 0 ? (
              <div className="picker-status">Data tidak ditemukan.</div>
            ) : (
              filtered.map((opt) => {
                const isSelected = String(opt.value) === String(value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={opt.disabled}
                    className={`picker-option${isSelected ? ' is-selected' : ''}`}
                    style={opt.disabled ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
                    onClick={() => {
                      onChange?.(opt.value);
                      setOpen(false);
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div><strong>{opt.label}</strong></div>
                      {opt.sublabel && <div className="picker-option-sub">{opt.sublabel}</div>}
                    </div>
                    {isSelected && <span className="picker-option-tag">Terpilih</span>}
                  </button>
                );
              })
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const createEmptyItem = () => ({
  key: uid(),
  market_name: '',
  item_code: '',
  qty: 1,
});

const createEmptyDistribution = () => ({
  key: uid(),
  dealer_id: '',
  catatan: '',
  items: [createEmptyItem()],
});


export default function MotorDistributePanel({ dealers = [], onSuccess }) {
  const mainDealer = useMemo(() => dealers.find((d) => isMainDealer(d)) ?? null, [dealers]);

  const [motors, setMotors] = useState([]);
  const [mdStocks, setMdStocks] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [dealerStocksMap, setDealerStocksMap] = useState({});
  const [loadingDealerMap, setLoadingDealerMap] = useState({});
  const [stockModalDealerId, setStockModalDealerId] = useState('');
  const [bulkPickerDistKey, setBulkPickerDistKey] = useState('');

  const [distributions, setDistributions] = useState([createEmptyDistribution()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadCatalogAndMdStocks = async () => {
    setLoadingCatalog(true);
    try {
      const [allMotors, firstStock] = await Promise.all([
        getAllMotors(),
        getMotorStocksPage({
          page: 1,
          per_page: 100,
          ...(mainDealer?.id ? { dealer_id: mainDealer.id } : {}),
        }),
      ]);

      let allStocks = firstStock.rows;
      if (firstStock.meta.lastPage > 1) {
        const rest = await Promise.all(
          Array.from({ length: firstStock.meta.lastPage - 1 }, (_, i) =>
            getMotorStocksPage({
              page: i + 2,
              per_page: 100,
              ...(mainDealer?.id ? { dealer_id: mainDealer.id } : {}),
            }),
          ),
        );
        allStocks = [firstStock, ...rest].flatMap((p) => p.rows);
      }

      setMotors(allMotors);
      setMdStocks(allStocks.filter((s) => isMainDealer(s.dealer)));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoadingCatalog(false);
    }
  };

  const loadDealerStocks = async (targetDealerId) => {
    if (!targetDealerId) return;
    setLoadingDealerMap((prev) => ({ ...prev, [targetDealerId]: true }));
    try {
      const first = await getMotorStocksPage({
        page: 1,
        per_page: 100,
        dealer_id: targetDealerId,
      });
      let all = first.rows;
      if (first.meta.lastPage > 1) {
        const rest = await Promise.all(
          Array.from({ length: first.meta.lastPage - 1 }, (_, i) =>
            getMotorStocksPage({
              page: i + 2,
              per_page: 100,
              dealer_id: targetDealerId,
            }),
          ),
        );
        all = [first, ...rest].flatMap((p) => p.rows);
      }
      setDealerStocksMap((prev) => ({ ...prev, [targetDealerId]: all }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoadingDealerMap((prev) => ({ ...prev, [targetDealerId]: false }));
    }
  };

  useEffect(() => {
    loadCatalogAndMdStocks();
  }, [mainDealer?.id]);

  const mdStockMap = useMemo(() => {
    const map = new Map();
    mdStocks.forEach((s) => map.set(s.item_code, s));
    return map;
  }, [mdStocks]);

  const marketOptions = useMemo(() => {
    const groups = new Map();
    motors.forEach((m) => {
      const name = m.market_name || m.item_code;
      const stockQty = Number(mdStockMap.get(m.item_code)?.stok_tersedia) || 0;
      const prev = groups.get(name) ?? { market_name: name, totalStok: 0 };
      prev.totalStok += stockQty;
      groups.set(name, prev);
    });
    return [...groups.values()].sort((a, b) => a.market_name.localeCompare(b.market_name));
  }, [motors, mdStockMap]);

  const colorsForMarket = (marketName) => {
    if (!marketName) return [];
    return motors
      .filter((m) => (m.market_name || m.item_code) === marketName)
      .map((m) => ({
        ...m,
        stok_tersedia: Number(mdStockMap.get(m.item_code)?.stok_tersedia) || 0,
      }));
  };
  const allocatedByCode = useMemo(() => {
    const map = new Map();
    distributions.forEach((dist) => {
      dist.items.forEach((it) => {
        if (!it.item_code) return;
        map.set(it.item_code, (map.get(it.item_code) || 0) + (Number(it.qty) || 0));
      });
    });
    return map;
  }, [distributions]);

  const updateDistribution = (distKey, updater) => {
    setDistributions((prev) => prev.map((d) => (d.key === distKey ? updater(d) : d)));
    setError('');
  };

  const handleAddDistribution = () => {
    setDistributions((prev) => [...prev, createEmptyDistribution()]);
    setError('');
  };

  const handleRemoveDistribution = (distKey) => {
    setDistributions((prev) =>
      prev.length > 1 ? prev.filter((d) => d.key !== distKey) : [createEmptyDistribution()],
    );
    setError('');
  };

  const handleSelectDealer = (distKey, nextDealerId) => {
    updateDistribution(distKey, (d) => ({ ...d, dealer_id: nextDealerId }));
    if (nextDealerId && !dealerStocksMap[nextDealerId]) {
      loadDealerStocks(nextDealerId);
    }
  };

  const handleAddItem = (distKey) => {
    updateDistribution(distKey, (d) => ({ ...d, items: [...d.items, createEmptyItem()] }));
  };

  const handleApplyBulkPicker = (distKey, selectedEntries) => {
    updateDistribution(distKey, (d) => ({
      ...d,
      items:
        selectedEntries.length > 0
          ? selectedEntries.map((entry) => ({
              ...createEmptyItem(),
              market_name: entry.market_name,
              item_code: entry.item_code,
              qty: entry.qty,
            }))
          : [createEmptyItem()],
    }));
    setBulkPickerDistKey('');
  };

  const bulkPickerDist = useMemo(
    () => distributions.find((d) => d.key === bulkPickerDistKey) ?? null,
    [distributions, bulkPickerDistKey],
  );

  const bulkAllocatedElsewhereMap = useMemo(() => {
    const map = new Map();
    distributions.forEach((d) => {
      if (d.key === bulkPickerDistKey) return;
      d.items.forEach((it) => {
        if (!it.item_code) return;
        map.set(it.item_code, (map.get(it.item_code) || 0) + (Number(it.qty) || 0));
      });
    });
    return map;
  }, [distributions, bulkPickerDistKey]);

  const handleRemoveItem = (distKey, itemKey) => {
    updateDistribution(distKey, (d) => ({
      ...d,
      items: d.items.length > 1 ? d.items.filter((it) => it.key !== itemKey) : [createEmptyItem()],
    }));
  };

  const handleChangeMarket = (distKey, itemKey, nextMarket) => {
    const dist = distributions.find((d) => d.key === distKey);
    const usedInBlock = new Set((dist?.items ?? []).map((it) => it.item_code).filter(Boolean));
    const variants = colorsForMarket(nextMarket);
    const availableVariants = variants.filter(
      (v) => v.stok_tersedia > 0 && !usedInBlock.has(v.item_code),
    );
    const autoVariant = availableVariants.length === 1 ? availableVariants[0] : null;
    const nextCode = autoVariant?.item_code ?? '';

    updateDistribution(distKey, (d) => ({
      ...d,
      items: d.items.map((it) =>
        it.key === itemKey
          ? { ...it, market_name: nextMarket, item_code: nextCode, qty: 1 }
          : it,
      ),
    }));
  };

  const handleChangeItemCode = (distKey, itemKey, nextCode) => {
    const totalMd = Number(mdStockMap.get(nextCode)?.stok_tersedia) || 0;
    const currentRow = distributions
      .find((d) => d.key === distKey)
      ?.items.find((it) => it.key === itemKey);
    const maxQty = Math.max(0, totalMd - ((allocatedByCode.get(nextCode) || 0) - (Number(currentRow?.qty) || 0)));
    const nextQty = maxQty > 0 ? Math.min(Math.max(1, Number(currentRow?.qty) || 1), maxQty) : 1;

    updateDistribution(distKey, (d) => ({
      ...d,
      items: d.items.map((it) =>
        it.key === itemKey ? { ...it, item_code: nextCode, qty: nextQty } : it,
      ),
    }));
  };

  const handleChangeQty = (distKey, itemKey, rawVal) => {
    const parsed = rawVal === '' ? '' : Math.max(0, Math.floor(Number(rawVal) || 0));
    updateDistribution(distKey, (d) => ({
      ...d,
      items: d.items.map((it) => (it.key === itemKey ? { ...it, qty: parsed } : it)),
    }));
  };

  const validationError = useMemo(() => {
    const seenDealers = new Set();
    for (let i = 0; i < distributions.length; i += 1) {
      const dist = distributions[i];
      if (!dist.dealer_id) {
        return `Pilih dealer tujuan untuk blok distribusi #${i + 1}.`;
      }
      if (seenDealers.has(String(dist.dealer_id))) {
        return 'Dealer tujuan tidak boleh duplikat pada daftar distribusi.';
      }
      seenDealers.add(String(dist.dealer_id));

      const filledItems = dist.items.filter((it) => it.item_code);
      if (filledItems.length === 0) {
        return `Tambahkan minimal 1 unit motor pada blok distribusi #${i + 1}.`;
      }

      for (let j = 0; j < filledItems.length; j += 1) {
        const it = filledItems[j];
        const qtyNum = Number(it.qty) || 0;
        const mdStock = mdStockMap.get(it.item_code);
        const label = mdStock?.motor?.market_name || it.item_code;
        if (qtyNum < 1) {
          return `Qty untuk ${label} minimal 1 unit.`;
        }
      }
    }

    for (const [code, totalReq] of allocatedByCode.entries()) {
      const mdStock = mdStockMap.get(code);
      const maxQty = Number(mdStock?.stok_tersedia) || 0;
      if (totalReq > maxQty) {
        const label = mdStock?.motor?.market_name || code;
        return `Total qty untuk ${label} (${code}) sebesar ${totalReq} melebihi stok Main Dealer (${maxQty}).`;
      }
    }

    return '';
  }, [distributions, allocatedByCode, mdStockMap]);

  const totalUnitsAll = useMemo(
    () =>
      distributions.reduce(
        (sum, d) =>
          sum + d.items.reduce((s, it) => s + (it.item_code ? Number(it.qty) || 0 : 0), 0),
        0,
      ),
    [distributions],
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    setError('');
    try {
      const payload = {
        distributions: distributions.map((d) => ({
          dealer_id: Number(d.dealer_id),
          items: d.items
            .filter((it) => it.item_code && (Number(it.qty) || 0) >= 1)
            .map((it) => ({
              item_code: it.item_code,
              qty: Number(it.qty),
            })),
          ...(d.catatan.trim() ? { catatan: d.catatan.trim() } : {}),
        })),
      };

      const targetIds = distributions.map((d) => d.dealer_id).filter(Boolean);
      const res = await distributeMotorUnits(payload);

      setDistributions([createEmptyDistribution()]);
      await Promise.all([
        loadCatalogAndMdStocks(),
        ...targetIds.map((id) => loadDealerStocks(id)),
      ]);
      onSuccess?.(res);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <p className="dash-card-desc">
        Pilih <strong>Dealer Tujuan</strong> terlebih dahulu untuk melihat stok saat ini, lalu tambahkan unit motor (<strong>Nama Pasar</strong>, <strong>Warna</strong>, dan <strong>Qty</strong>). Sistem backend akan memilih unit secara otomatis (FIFO).
      </p>

      {error && <div className="motor-alert-error">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {distributions.map((dist, dIdx) => {
            const dealerStocks = dealerStocksMap[dist.dealer_id] ?? [];
            const loadingDealerStocks = !!loadingDealerMap[dist.dealer_id];
            const usedCodesInBlock = new Set(dist.items.map((it) => it.item_code).filter(Boolean));
            const otherSelectedDealers = new Set(
              distributions
                .filter((other) => other.key !== dist.key && other.dealer_id)
                .map((other) => String(other.dealer_id)),
            );
            const availableDealersForBlock = dealers.filter(
              (d) => !otherSelectedDealers.has(String(d.id)),
            );

            return (
              <div
                key={dist.key}
                style={{
                  padding: 16,
                  borderRadius: 10,
                  border: '1px solid #e2e8f0',
                  background: '#f8fafc',
                }}
              >
                <div className="picker-head-row" style={{ marginBottom: 12 }}>
                  <strong>Distribusi Dealer #{dIdx + 1}</strong>
                  {distributions.length > 1 && (
                    <button
                      type="button"
                      className="picker-reset-btn"
                      onClick={() => handleRemoveDistribution(dist.key)}
                    >
                      Hapus Dealer
                    </button>
                  )}
                </div>

                <div style={{ maxWidth: 420, marginBottom: 14 }}>
                  <DealerSelect
                    id={`distribute-dealer-id-${dIdx}`}
                    label="1. Pilih Dealer Tujuan"
                    value={dist.dealer_id}
                    dealers={availableDealersForBlock}
                    excludeMainDealer
                    onChange={(id) => handleSelectDealer(dist.key, id)}
                    onError={setError}
                  />
                </div>

                {dist.dealer_id && (
                  <>
                    <div style={{ marginBottom: 16 }}>
                      <div className="picker-head-row" style={{ marginBottom: 8 }}>
                        <h4 className="motor-price-detail-title" style={{ margin: 0 }}>
                          Stok Dealer Tujuan Saat Ini
                        </h4>
                        {!loadingDealerStocks && dealerStocks.length > 0 && (
                          <button
                            type="button"
                            data-testid={`btn-distribute-dealer-stock-modal-${dIdx}`}
                            className="dash-btn outline sm"
                            onClick={() => setStockModalDealerId(String(dist.dealer_id))}
                          >
                            <Icon name="view" size={14} />
                            <span>Lihat Daftar Stok ({dealerStocks.length})</span>
                          </button>
                        )}
                      </div>
                      {loadingDealerStocks ? (
                        <Loading rows={2} />
                      ) : (
                        <MotorStockSummary rows={dealerStocks} style={{ marginBottom: 0 }} />
                      )}
                    </div>

                    <div className="picker-head-row" style={{ marginBottom: 10 }}>
                      <strong>2. Tambah Unit untuk Didistribusikan</strong>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          id={`btn-distribute-bulk-pick-${dIdx}`}
                          data-testid={`btn-distribute-bulk-pick-${dIdx}`}
                          className="dash-btn solid sm"
                          onClick={() => setBulkPickerDistKey(dist.key)}
                          disabled={loadingCatalog || marketOptions.length === 0}
                        >
                          <Icon name="list" size={14} strokeWidth={2.2} />
                          <span>Pilih dari Katalog Stok</span>
                        </button>
                        <button
                          type="button"
                          id={`btn-distribute-add-unit-${dIdx}`}
                          data-testid={`btn-distribute-add-unit-${dIdx}`}
                          className="dash-btn outline sm"
                          onClick={() => handleAddItem(dist.key)}
                          disabled={loadingCatalog || marketOptions.length === 0}
                        >
                          <Icon name="plus" size={14} strokeWidth={2.2} />
                          <span>Tambah Baris</span>
                        </button>
                      </div>
                    </div>

                    {loadingCatalog ? (
                      <Loading rows={2} />
                    ) : marketOptions.length === 0 ? (
                      <p className="dash-empty">Master data motor belum tersedia.</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {dist.items.map((it, idx) => {
                          const variants = colorsForMarket(it.market_name);
                          const mdStock = mdStockMap.get(it.item_code);
                          const totalMd = Number(mdStock?.stok_tersedia) || 0;
                          const usedElsewhere =
                            (allocatedByCode.get(it.item_code) || 0) - (Number(it.qty) || 0);
                          const remainingMax = Math.max(0, totalMd - usedElsewhere);
                          const isOver = it.item_code && ((Number(it.qty) || 0) > remainingMax || totalMd === 0);

                          return (
                            <div
                              key={it.key}
                              style={{
                                padding: 12,
                                borderRadius: 8,
                                background: '#fff',
                                border: `1px solid ${isOver ? '#fca5a5' : '#e2e8f0'}`,
                              }}
                            >
                              <div
                                style={{
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  gap: 10,
                                  alignItems: 'flex-end',
                                }}
                              >
                                <div style={{ flex: '1 1 220px' }}>
                                  <SearchableSelect
                                    id={`distribute-market-${dIdx}-${idx}`}
                                    label="Nama Pasar"
                                    placeholder="-- Pilih Nama Pasar --"
                                    searchPlaceholder="Cari nama pasar motor..."
                                    modalTitle="Pilih Nama Pasar"
                                    value={it.market_name}
                                    options={marketOptions.map((m) => ({
                                      value: m.market_name,
                                      label: m.market_name,
                                      sublabel: `Stok MD: ${m.totalStok} unit`,
                                    }))}
                                    onChange={(val) => handleChangeMarket(dist.key, it.key, val)}
                                  />
                                </div>

                                <div style={{ flex: '1 1 230px' }}>
                                  <SearchableSelect
                                    id={`distribute-color-${dIdx}-${idx}`}
                                    label="Warna Unit"
                                    placeholder="-- Pilih Warna --"
                                    searchPlaceholder="Cari warna atau kode item..."
                                    modalTitle={`Pilih Warna (${it.market_name || 'Motor'})`}
                                    disabled={!it.market_name}
                                    value={it.item_code}
                                    options={variants.map((v) => {
                                      const dupInBlock =
                                        usedCodesInBlock.has(v.item_code) && v.item_code !== it.item_code;
                                      return {
                                        value: v.item_code,
                                        label: v.color_description || v.item_code,
                                        sublabel: `${v.item_code} · Stok MD: ${v.stok_tersedia} unit`,
                                        disabled: dupInBlock || v.stok_tersedia === 0,
                                      };
                                    })}
                                    onChange={(val) => handleChangeItemCode(dist.key, it.key, val)}
                                  />
                                </div>

                                <div className="dash-field" style={{ width: 145, marginBottom: 0 }}>
                                  <label htmlFor={`distribute-qty-${dIdx}-${idx}`}>
                                    Qty {it.item_code ? `(Maks ${remainingMax})` : ''}
                                  </label>
                                  <input
                                    id={`distribute-qty-${dIdx}-${idx}`}
                                    data-testid={`input-distribute-qty-${dIdx}-${idx}`}
                                    type="number"
                                    className={`dash-input${isOver ? ' invalid' : ''}`}
                                    style={{ marginBottom: 0 }}
                                    min={1}
                                    max={remainingMax || undefined}
                                    disabled={!it.item_code || totalMd === 0}
                                    value={it.qty}
                                    onChange={(e) => handleChangeQty(dist.key, it.key, e.target.value)}
                                  />
                                </div>

                                <button
                                  type="button"
                                  className="motor-filter-clear"
                                  onClick={() => handleRemoveItem(dist.key, it.key)}
                                  title="Hapus baris"
                                  aria-label="Hapus baris"
                                >
                                  <Icon name="close" size={15} strokeWidth={2.2} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="dash-field" style={{ marginTop: 14, marginBottom: 0 }}>
                      <label htmlFor={`distribute-catatan-${dIdx}`}>Catatan Distribusi (Opsional)</label>
                      <textarea
                        id={`distribute-catatan-${dIdx}`}
                        data-testid={`input-distribute-catatan-${dIdx}`}
                        className="dash-input"
                        style={{ marginBottom: 0 }}
                        rows={2}
                        maxLength={255}
                        value={dist.catatan}
                        onChange={(e) =>
                          updateDistribution(dist.key, (d) => ({ ...d, catatan: e.target.value }))
                        }
                        placeholder="Contoh: Pengiriman batch pagi ke dealer..."
                      />
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>

        {validationError && totalUnitsAll > 0 && (
          <p className="dash-field-error" style={{ marginTop: 10 }}>{validationError}</p>
        )}

        <div
          className="dash-modal-actions"
          style={{ marginTop: 16 }}
        >
          <button
            type="submit"
            data-testid="btn-motor-unit-distribute-submit"
            className="dash-btn solid"
            disabled={saving || !!validationError || totalUnitsAll === 0}
          >
            {saving ? (
              <Spin />
            ) : (
              <>
                <Icon name="truck" size={15} style={{ flexShrink: 0 }} />
                <span>Distribusikan ({totalUnitsAll} Unit)</span>
              </>
            )}
          </button>
        </div>
      </form>

      {stockModalDealerId && (
        <DealerStockListModal
          dealer={dealers.find((d) => String(d.id) === String(stockModalDealerId))}
          stocks={dealerStocksMap[stockModalDealerId] ?? []}
          onClose={() => setStockModalDealerId('')}
        />
      )}

      {bulkPickerDist && (
        <MdStockBulkPickerModal
          dealer={
            bulkPickerDist.dealer_id
              ? dealers.find((d) => String(d.id) === String(bulkPickerDist.dealer_id)) ?? null
              : null
          }
          motors={motors}
          mdStockMap={mdStockMap}
          dealerStocks={
            bulkPickerDist.dealer_id ? (dealerStocksMap[bulkPickerDist.dealer_id] ?? []) : []
          }
          allocatedElsewhereMap={bulkAllocatedElsewhereMap}
          initialItems={bulkPickerDist.items}
          onApply={(entries) => handleApplyBulkPicker(bulkPickerDist.key, entries)}
          onClose={() => setBulkPickerDistKey('')}
        />
      )}
    </div>
  );
}
