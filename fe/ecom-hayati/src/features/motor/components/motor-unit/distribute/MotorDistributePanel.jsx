import { useEffect, useMemo, useState } from 'react';
import useDebouncedEffect from '../../../../../shared/hooks/useDebouncedEffect';
import {
  getAllMotors,
  getMotorStocksPage,
  distributeMotorUnits,
  errorMessage,
} from '../../../../../api/authServices';
import Loading, { Spin } from '../../../../../shared/components/Loading';
import Icon from '../../../../../shared/components/Icon';
import { isMainDealer } from '../../../utils/formatters';
import DealerSelect from '../../DealerSelect';
import MotorStockSummary from '../MotorStockSummary';
import DealerStockListModal from '../../../modals/motor-unit/distribute/DealerStockListModal';
import MdStockCatalogPicker from './MdStockCatalogPicker';
import '../../../../../shared/styles/picker.css';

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


const STOCK_STATUS_BY_FILTER = {
  available: 'tersedia',
  empty: 'kosong',
  all: 'semua',
};

const FILTER_BY_STOCK_STATUS = {
  tersedia: 'available',
  kosong: 'empty',
  semua: 'all',
};

export default function MotorDistributePanel({ dealers = [], onSuccess }) {
  const mainDealer = useMemo(() => dealers.find((d) => isMainDealer(d)) ?? null, [dealers]);

  const [mdStocks, setMdStocks] = useState([]);
  const [allMotors, setAllMotors] = useState([]);
  const [mdMeta, setMdMeta] = useState({ page: 1, lastPage: 1, total: 0, perPage: 10 });
  const [mdPage, setMdPage] = useState(1);
  const [mdSearch, setMdSearch] = useState('');
  const [mdMarket, setMdMarket] = useState('');
  const [mdColor, setMdColor] = useState('');
  const [mdStockStatus, setMdStockStatus] = useState('tersedia');
  const [knownMdStocks, setKnownMdStocks] = useState({});
  const [loadingMdStocks, setLoadingMdStocks] = useState(true);

  useEffect(() => {
    let active = true;
    getAllMotors()
      .then((list) => {
        if (active) setAllMotors(Array.isArray(list) ? list : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const [dealerStocksMap, setDealerStocksMap] = useState({});
  const [dealerSummaryMap, setDealerSummaryMap] = useState({});
  const [loadingDealerMap, setLoadingDealerMap] = useState({});
  const [stockModalDealerId, setStockModalDealerId] = useState('');

  const [distributions, setDistributions] = useState([createEmptyDistribution()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const mdStockMap = useMemo(() => {
    const map = new Map(Object.entries(knownMdStocks));
    mdStocks.forEach((s) => map.set(s.item_code, s));
    return map;
  }, [knownMdStocks, mdStocks]);

  const loadMdStocks = async (
    targetPage = mdPage,
    searchTerm = mdSearch,
    stockStatus = mdStockStatus,
    market = mdMarket,
    color = mdColor,
  ) => {
    if (!mainDealer?.id) {
      setMdStocks([]);
      setMdMeta({ page: 1, lastPage: 1, total: 0, perPage: 10 });
      setLoadingMdStocks(false);
      return;
    }
    setLoadingMdStocks(true);
    try {
      const exactMatches =
        market && color
          ? allMotors.filter(
              (m) => m.market_name === market && m.color_description === color,
            )
          : [];
      const exactItemCode = exactMatches.length === 1 ? exactMatches[0].item_code : '';
      const effectiveSearch = searchTerm.trim() || (!exactItemCode ? market || color : '');
      const res = await getMotorStocksPage({
        page: targetPage,
        per_page: 10,
        dealer_id: mainDealer.id,
        status_stok: stockStatus,
        ...(exactItemCode ? { item_code: exactItemCode } : {}),
        ...(effectiveSearch ? { search: effectiveSearch } : {}),
      });
      setMdStocks(res.rows);
      setMdMeta(res.meta);
      setKnownMdStocks((prev) => {
        const next = { ...prev };
        res.rows.forEach((r) => {
          next[r.item_code] = r;
        });
        return next;
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoadingMdStocks(false);
    }
  };

  useDebouncedEffect(() => {
    loadMdStocks(mdPage, mdSearch, mdStockStatus, mdMarket, mdColor);
  }, [mainDealer?.id, mdPage, mdSearch, mdStockStatus, mdMarket, mdColor]);

  const loadDealerStocks = async (targetDealerId) => {
    if (!targetDealerId) return;
    setLoadingDealerMap((prev) => ({ ...prev, [targetDealerId]: true }));
    try {
      const first = await getMotorStocksPage({
        page: 1,
        per_page: 10,
        dealer_id: targetDealerId,
      });
      let all = first.rows;
      if (first.meta.lastPage > 1) {
        const rest = await Promise.all(
          Array.from({ length: first.meta.lastPage - 1 }, (_, i) =>
            getMotorStocksPage({
              page: i + 2,
              per_page: 10,
              dealer_id: targetDealerId,
            }),
          ),
        );
        all = [first, ...rest].flatMap((p) => p.rows);
      }
      setDealerStocksMap((prev) => ({ ...prev, [targetDealerId]: all }));
      setDealerSummaryMap((prev) => ({ ...prev, [targetDealerId]: first.summary ?? null }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoadingDealerMap((prev) => ({ ...prev, [targetDealerId]: false }));
    }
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

  // const handleAddDistribution = () => {
  //   setDistributions((prev) => [...prev, createEmptyDistribution()]);
  //   setError('');
  // };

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

  const handleSetCatalogItems = (distKey, selectedEntries) => {
    updateDistribution(distKey, (d) => ({
      ...d,
      items:
        selectedEntries.length > 0
          ? selectedEntries.map((entry) => ({
              ...createEmptyItem(),
              market_name: entry.market_name,
              item_code: entry.item_code,
              color_description: entry.color_description || '',
              max_md_stock: Number(entry.max_md_stock) || 0,
              qty: entry.qty,
            }))
          : [createEmptyItem()],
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
        loadMdStocks(),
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
        Pilih <strong>Dealer Tujuan</strong> terlebih dahulu untuk melihat stok saat ini, lalu tambahkan unit motor (<strong>Nama Pasar</strong>, <strong>Warna</strong>, dan <strong>Qty</strong>). 
      </p>

      {error && <div className="motor-alert-error">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="motor-dist-list">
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
                className="motor-dist-card"
              >
                <div className="picker-head-row motor-dist-card-head">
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

                <div className="motor-dist-dealer-wrap">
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
                    <div className="motor-dist-stock-section">
                      <div className="picker-head-row motor-dist-stock-head">
                        <h4 className="motor-price-detail-title motor-dist-stock-title">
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
                        <MotorStockSummary
                          totals={dealerSummaryMap[dist.dealer_id] ?? null}
                          rows={dealerStocks}
                          className="motor-dist-stock-summary"
                        />
                      )}
                    </div>

                    <div className="picker-head-row motor-dist-catalog-head">
                      <strong>2. Tambah Unit untuk Didistribusikan</strong>
                    </div>

                    <MdStockCatalogPicker
                      dIdx={dIdx}
                      rows={mdStocks}
                      filterOptionsSource={allMotors}
                      loading={loadingMdStocks}
                      serverMeta={mdMeta}
                      onPageChange={setMdPage}
                      serverSearch={mdSearch}
                      onServerSearchChange={(q) => {
                        setMdSearch(q);
                        setMdPage(1);
                      }}
                      serverMarketFilter={mdMarket}
                      onServerMarketChange={(val) => {
                        setMdMarket(val);
                        if (
                          val &&
                          mdColor &&
                          !allMotors.some((m) => m.market_name === val && m.color_description === mdColor)
                        ) {
                          setMdColor('');
                        }
                        setMdPage(1);
                      }}
                      serverColorFilter={mdColor}
                      onServerColorChange={(val) => {
                        setMdColor(val);
                        if (
                          val &&
                          mdMarket &&
                          !allMotors.some((m) => m.market_name === mdMarket && m.color_description === val)
                        ) {
                          setMdMarket('');
                        }
                        setMdPage(1);
                      }}
                      serverStockFilter={FILTER_BY_STOCK_STATUS[mdStockStatus] || 'all'}
                      onServerStockFilterChange={(nextKey) => {
                        setMdStockStatus(STOCK_STATUS_BY_FILTER[nextKey] || 'semua');
                        setMdPage(1);
                      }}
                      dealer={
                        dist.dealer_id
                          ? dealers.find((d) => String(d.id) === String(dist.dealer_id)) ?? null
                          : null
                      }
                      dealerStocks={dealerStocks}
                      allocatedElsewhereMap={(() => {
                        const map = new Map();
                        distributions.forEach((other) => {
                          if (other.key === dist.key) return;
                          other.items.forEach((it) => {
                            if (!it.item_code) return;
                            map.set(
                              it.item_code,
                              (map.get(it.item_code) || 0) + (Number(it.qty) || 0),
                            );
                          });
                        });
                        return map;
                      })()}
                      items={dist.items}
                      onChangeItems={(entries) => handleSetCatalogItems(dist.key, entries)}
                    />

                    <div className="dash-field motor-dist-note-field">
                      <label htmlFor={`distribute-catatan-${dIdx}`}>Catatan Distribusi (Opsional)</label>
                      <textarea
                        id={`distribute-catatan-${dIdx}`}
                        data-testid={`input-distribute-catatan-${dIdx}`}
                        className="dash-input motor-dist-note-input"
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
          <p className="dash-field-error motor-dist-error">{validationError}</p>
        )}

        <div className="dash-modal-actions motor-dist-actions">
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
                <Icon name="truck" size={15} className="motor-dist-submit-icon" />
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
    </div>
  );
}
