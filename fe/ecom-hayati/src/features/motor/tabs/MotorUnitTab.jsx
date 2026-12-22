import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import useDebouncedEffect from '../../../shared/hooks/useDebouncedEffect';
import {
  getAllMotors,
  getMotorUnitsPage,
  getMotorStocksPage,
  getHistoryDistribusiMotors,
  downloadDistributionPdf,
  getHistoryImportMotors,
  getDealers,
  errorMessage,
  importMotorUnits,
  exportMotorUnits,
} from '../../../api/authServices';
import Toast from '../../../shared/components/Toast';
import Loading from '../../../shared/components/Loading';
import Icon from '../../../shared/components/Icon';
import ConfirmModal from '../../../shared/components/ConfirmModal';
import ImportModal from '../../../shared/components/ImportModal';
import MotorStockTable from '../components/motor-unit/stocks/MotorStockTable';
import MotorUnitTable from '../components/motor-unit/units/MotorUnitTable';
import MotorDistributionTable from '../components/motor-unit/history-distribusi/MotorDistributionTable';
import MotorImportHistoryTable, { IMPORT_STATUS_OPTIONS } from '../components/motor-unit/history-import/MotorImportHistoryTable';
import MotorDistributePanel from '../components/motor-unit/distribute/MotorDistributePanel';
import { SearchableFilterSelect, useMotorFilterOptions } from '../components/MotorFilterToolbar';
import MotorUnitLogPanel from '../../logs/components/MotorUnitLogPanel';
import { UNIT_STATUS_OPTIONS } from '../components/motor-unit/units/MotorUnitStatusBadge';
import MotorUnitDetailModal from '../modals/motor-unit/units/MotorUnitDetailModal';
import MotorUnitFormModal from '../modals/motor-unit/units/MotorUnitFormModal';
import MotorStockDetailModal from '../modals/motor-unit/stocks/MotorStockDetailModal';
import MotorDistributionDetailModal from '../modals/motor-unit/history-distribusi/MotorDistributionDetailModal';
import MotorDistributionConfirmModal from '../modals/motor-unit/history-distribusi/MotorDistributionConfirmModal';
import { isMainDealer } from '../utils/formatters';
import { downloadMotorUnitTemplate } from '../utils/motorTemplates';

const mapMasterMotor = (m) => ({
  marketName: m.market_name || m.item_code || '',
  color: m.color_description || '',
});

export default function MotorUnitTab({
  can = {
    create: true,
    import: true,
    export: true,
    distribute: true,
    unit: true,
    showDealer: true,
    stock: true,
    distributionHistory: true,
    downloadDistributionPdf: true,
    confirmDistribution: true,
    returnDistribution: true,
    confirmReturns: true,
    rejectReturns: true,
    historyImportMotor: true,
    logs: true,
  },
  dealers = [],
}) {
  const canUnit = can.unit ?? true;
  const canStock = can.stock ?? true;
  const canDistribute = can.distribute ?? true;
  const canDistributionHistory = can.distributionHistory ?? canUnit;
  const canDownloadDistributionPdf = can.downloadDistributionPdf ?? true;
  const canConfirmDistribution = can.confirmDistribution ?? false;
  const canReturnDistribution = can.returnDistribution ?? false;
  const canConfirmReturns = can.confirmReturns ?? false;
  const canRejectReturns = can.rejectReturns ?? false;
  const canHistoryImportMotor = can.historyImportMotor ?? can.importHistory ?? canUnit;
  const canLogs = can.logs ?? canUnit;

  const viewModes = [
    ...(canUnit ? [{ key: 'units', group: 'data', label: 'Daftar Unit', id: 'btn-motor-unit-mode-units', testId: 'button-mode-units' }] : []),
    ...(canStock ? [{ key: 'stocks', group: 'data', label: 'Rekap Stok', id: 'btn-motor-unit-mode-stocks', testId: 'button-mode-stocks' }] : []),
    ...(canDistribute ? [{ key: 'distribute', group: 'data', label: 'Distribusi Unit', id: 'btn-motor-unit-mode-distribute', testId: 'button-mode-distribute' }] : []),
    ...(canDistributionHistory ? [{ key: 'history-distribusi', group: 'history', label: 'Riwayat Distribusi', id: 'btn-history-distribusi-motors', testId: 'button-history-distribusi-motors' }] : []),
    ...(canHistoryImportMotor ? [{ key: 'history-import', group: 'history', label: 'Riwayat Import', id: 'btn-history-import-motors', testId: 'button-history-import-motors' }] : []),
    ...(canLogs ? [{ key: 'logs', group: 'history', label: 'Log Aktivitas', id: 'btn-motor-unit-mode-logs', testId: 'button-mode-logs' }] : []),
  ];

  const [searchParams, setSearchParams] = useSearchParams();
  const modeFromUrl = searchParams.get('mode');
  const viewMode = viewModes.some((m) => m.key === modeFromUrl)
    ? modeFromUrl
    : (viewModes[0]?.key ?? 'units');

  const setViewMode = (nextMode) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('mode', nextMode);
        return next;
      },
      { replace: true },
    );
  };
  const [dealerOptions, setDealerOptions] = useState(dealers);
  const canFilterDealer = dealerOptions.length > 1;
  const showDealerColumn = (can.showDealer ?? true) && canFilterDealer;
  const sortedDealerOptions = [...dealerOptions.filter((d) => isMainDealer(d)), ...dealerOptions.filter((d) => !isMainDealer(d))];

  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, lastPage: 1, total: 0, perPage: 10 });
  const [stockTotals, setStockTotals] = useState(null);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [dealerId, setDealerId] = useState('');
  const [marketFilter, setMarketFilter] = useState('');
  const [colorFilter, setColorFilter] = useState('');
  const [tglSort, setTglSort] = useState('');
  const [allMotors, setAllMotors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [detailRow, setDetailRow] = useState(null);
  const [stockDetailRow, setStockDetailRow] = useState(null);
  const [distDetailRow, setDistDetailRow] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [recentIds, setRecentIds] = useState([]);
  const [exporting, setExporting] = useState(false);
  const [downloadingBatch, setDownloadingBatch] = useState('');
  const [downloadTarget, setDownloadTarget] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [returnBatchTarget, setReturnBatchTarget] = useState(null);

  useEffect(() => {
    if (dealers.length > 0) {
      setDealerOptions(dealers);
      return undefined;
    }
    let active = true;
    getDealers()
      .then((res) => {
        if (active) setDealerOptions(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [dealers]);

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
      market_name: r.motor?.market_name || r.item_code || '',
      color_description: r.motor?.color_description || '',
    }));
  }, [allMotors, rows]);

  const { marketOptions, colorOptions } = useMotorFilterOptions(optionSource, mapMasterMotor, marketFilter, colorFilter);

  const handleMarketChange = (nextMarket) => {
    setMarketFilter(nextMarket);
    setPage(1);
    if (nextMarket && colorFilter) {
      const hasColor = optionSource.some((m) => (m.market_name || m.item_code) === nextMarket && m.color_description === colorFilter);
      if (!hasColor) setColorFilter('');
    }
  };

  const handleColorChange = (nextColor) => {
    setColorFilter(nextColor);
    setPage(1);
    if (nextColor && marketFilter) {
      const hasMarket = optionSource.some((m) => (m.market_name || m.item_code) === marketFilter && m.color_description === nextColor);
      if (!hasMarket) setMarketFilter('');
    }
  };

  const fetchData = async (mode = viewMode, targetPage = page, searchTerm = query, statusFilter = status, dealerFilter = dealerId, nextMarket = marketFilter, nextColor = colorFilter, nextTglSort = tglSort) => {
    setLoading(true);
    try {
      const res =
        mode === 'stocks'
          ? await getMotorStocksPage({
              page: targetPage,
              search: searchTerm.trim() || undefined,
              dealer_id: dealerFilter || undefined,
              per_page: 10,
            })
          : mode === 'history-distribusi'
            ? await getHistoryDistribusiMotors({
                page: targetPage,
                search: searchTerm.trim() || undefined,
                dealer_id: dealerFilter || undefined,
                per_page: 10,
              })
            : mode === 'history-import'
              ? await getHistoryImportMotors({
                  page: targetPage,
                  search: searchTerm.trim() || undefined,
                  status: statusFilter || undefined,
                  per_page: 10,
                })
              : nextMarket || nextColor || nextTglSort
                ? await (async () => {
                    const baseParams = {
                      search: searchTerm.trim() || undefined,
                      status: statusFilter || undefined,
                      dealer_id: dealerFilter || undefined,
                      per_page: 100,
                    };
                    const first = await getMotorUnitsPage({ ...baseParams, page: 1 });
                    let all = first.rows;
                    if (first.meta.lastPage > 1) {
                      const rest = await Promise.all(Array.from({ length: first.meta.lastPage - 1 }, (_, i) => getMotorUnitsPage({ ...baseParams, page: i + 2 })));
                      all = [first, ...rest].flatMap((p) => p.rows);
                    }
                    const filtered = all.filter((u) => {
                      if (nextMarket && (u.motor?.market_name || u.item_code || '') !== nextMarket) return false;
                      if (nextColor && (u.motor?.color_description || '') !== nextColor) return false;
                      return true;
                    });
                    if (nextTglSort) {
                      filtered.sort((a, b) => {
                        const da = a.tgl_surat_jalan || '';
                        const db = b.tgl_surat_jalan || '';
                        if (!da && !db) return 0;
                        if (!da) return 1;
                        if (!db) return -1;
                        return nextTglSort === 'asc' ? da.localeCompare(db) : db.localeCompare(da);
                      });
                    }
                    const perPage = 10;
                    const lastPage = Math.max(1, Math.ceil(filtered.length / perPage));
                    const safePage = Math.min(targetPage, lastPage);
                    return {
                      rows: filtered.slice((safePage - 1) * perPage, safePage * perPage),
                      meta: {
                        page: safePage,
                        lastPage,
                        total: filtered.length,
                        perPage,
                      },
                    };
                  })()
                : await getMotorUnitsPage({
                    page: targetPage,
                    search: searchTerm.trim() || undefined,
                    status: statusFilter || undefined,
                    dealer_id: dealerFilter || undefined,
                    per_page: 10,
                  });
      setRows(res.rows);
      setMeta(res.meta);
      if (mode === 'stocks') {
        setStockTotals(res.summary ?? null);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useDebouncedEffect(() => {
    if (viewModes.length === 0 || viewMode === 'logs' || viewMode === 'distribute') return;
    fetchData(viewMode, page, query, status, dealerId, marketFilter, colorFilter, tglSort);
  }, [viewMode, page, query, status, dealerId, marketFilter, colorFilter, tglSort]);

  const handleToggleTglSort = () => {
    setTglSort((prev) => (prev === '' ? 'desc' : prev === 'desc' ? 'asc' : ''));
    setPage(1);
  };

  const switchMode = (nextMode) => {
    if (nextMode === viewMode) return;
    setViewMode(nextMode);
    setStatus('');
    setMarketFilter('');
    setColorFilter('');
    setTglSort('');
    setPage(1);
  };

  const handleJumpToUnitsFromStock = (stock) => {
    setStockDetailRow(null);
    setViewMode('units');
    setQuery(stock.item_code || '');
    setStatus('');
    setMarketFilter('');
    setColorFilter('');
    setDealerId(stock.dealer_id ? String(stock.dealer_id) : '');
    setPage(1);
  };

  const handleExport = async () => {
    setExporting(true);
    setError('');
    try {
      await exportMotorUnits({
        search: query.trim() || undefined,
        status: status || undefined,
        dealer_id: dealerId || undefined,
      });
      setSuccess('Data unit motor berhasil diekspor.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadDistributionPdf = async (batchCode) => {
    if (!batchCode) return;
    setDownloadingBatch(batchCode);
    setError('');
    try {
      await downloadDistributionPdf(batchCode);
      setDownloadTarget(null);
    } catch (err) {
      setError(errorMessage(err));
      setDownloadTarget(null);
    } finally {
      setDownloadingBatch('');
    }
  };

  if (viewModes.length === 0) return null;

  return (
    <div>
      <div className="dash-card-head">
        <h3>
          <Icon
            name="motorcycle"
            size={18}
            style={{ verticalAlign: 'middle', marginRight: 6 }}
          />
          Motor Unit
        </h3>
        <div className="motor-head-actions">
          <button
            id="btn-motor-catalog-refresh"
            type="button"
            className="dash-btn outline sm"
            disabled={loading}
            onClick={() => fetchData(page, query)}
          >
            Refresh
          </button>
          {can.export && viewMode === 'units' && (
            <button
              id="btn-motor-unit-export"
              data-testid="button-export-motor-unit"
              className="dash-btn export"
              disabled={exporting}
              onClick={handleExport}
            >
              <Icon
                name="download"
                size={15}
                style={{ flexShrink: 0 }}
              />
              <span>{exporting ? 'Mengunduh...' : 'Export'}</span>
            </button>
          )}
          {can.import && (
            <button
              id="btn-motor-unit-import"
              data-testid="button-import-motor-unit"
              className="dash-btn import"
              onClick={() => setImportOpen(true)}
            >
              <Icon
                name="upload"
                size={15}
                style={{ flexShrink: 0 }}
              />
              <span>Import</span>
            </button>
          )}
        </div>
      </div>

      {viewModes.length > 1 && (
        <div className="motor-subtabs-bar">
          <div
            className="motor-view-switch"
            role="tablist"
            aria-label="Mode tampilan motor unit"
          >
            {viewModes.map((m, idx) => (
              <span
                key={m.key}
                className="motor-view-switch-item"
              >
                {idx > 0 && (
                  <span
                    className="motor-view-switch-divider"
                    aria-hidden="true"
                  />
                )}
                <button
                  type="button"
                  id={m.id}
                  data-testid={m.testId}
                  role="tab"
                  aria-selected={viewMode === m.key}
                  className={`motor-view-switch-btn${viewMode === m.key ? ' is-active' : ''}`}
                  onClick={() => switchMode(m.key)}
                >
                  {m.label}
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
      {viewMode === 'logs' ? (
        <MotorUnitLogPanel embedded />
      ) : viewMode === 'distribute' ? (
        <>
          <Toast
            kind="success"
            message={success}
            onClose={() => setSuccess('')}
          />
          <MotorDistributePanel
            dealers={dealerOptions}
            onSuccess={(res) => {
              const distList = res?.data?.distributions ?? [];
              const distributedIds = distList
                .flatMap((d) => d?.units ?? [])
                .map((u) => u?.id)
                .filter(Boolean);
              setRecentIds(distributedIds);
              setSuccess(res?.message || 'Unit motor berhasil didistribusikan ke dealer tujuan.');
            }}
          />
        </>
      ) : (
        <>
          <p className="dash-card-desc">
            {viewMode === 'stocks'
              ? 'Rekap jumlah stok unit motor per model dan lokasi dealer.'
              : viewMode === 'history-distribusi'
                ? 'Riwayat transaksi distribusi unit motor per batch ke dealer tujuan.'
                : viewMode === 'history-import'
                  ? 'Riwayat unggah file shipping list unit motor (.sl / .xlsx / .xls) dan status pemrosesannya.'
                  : 'Daftar unit fisik motor berdasarkan nomor rangka, nomor mesin, dealer, dan status unit.'}
          </p>

          <div className="motor-toolbar">
            <input
              id="motor-unit-search"
              data-testid="input-search-motor-unit"
              className="dash-input dash-input-search"
              style={{ marginBottom: 0, flex: '1 1 260px' }}
              type="search"
              placeholder={
                viewMode === 'stocks'
                  ? 'Cari kode item, tipe, atau dealer...'
                  : viewMode === 'history-distribusi'
                    ? 'Cari kode batch, dealer, atau catatan...'
                    : viewMode === 'history-import'
                      ? 'Cari nama file import...'
                      : 'Cari Unit Motor ...'
              }
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
            />
            {(viewMode === 'units' || viewMode === 'history-import') && (
              <div className="motor-filter-group">
                <select
                  id="motor-unit-status"
                  data-testid="select-status-motor-unit"
                  className="dash-select"
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(1);
                  }}
                >
                  {(viewMode === 'history-import' ? IMPORT_STATUS_OPTIONS : UNIT_STATUS_OPTIONS).map((opt) => (
                    <option
                      key={opt.value}
                      value={opt.value}
                    >
                      {opt.label}
                    </option>
                  ))}
                </select>
                {status && (
                  <button
                    type="button"
                    id="btn-motor-unit-clear-status"
                    data-testid="button-clear-motor-unit-status"
                    className="motor-filter-clear"
                    onClick={() => {
                      setStatus('');
                      setPage(1);
                    }}
                    title="Hapus filter status"
                    aria-label="Hapus filter status"
                  >
                    <Icon
                      name="close"
                      size={15}
                      strokeWidth={2.2}
                    />
                  </button>
                )}
              </div>
            )}
            {canFilterDealer && viewMode !== 'history-import' && (
              <div className="motor-filter-group">
                <select
                  id="motor-unit-dealer"
                  data-testid="select-dealer-motor-unit"
                  className="dash-select"
                  value={dealerId}
                  onChange={(e) => {
                    setDealerId(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Semua Lokasi</option>
                  {sortedDealerOptions.map((d) => (
                    <option
                      key={d.id}
                      value={d.id}
                    >
                      {d.dealer_name}
                    </option>
                  ))}
                </select>
                {dealerId && (
                  <button
                    type="button"
                    id="btn-motor-unit-clear-dealer"
                    data-testid="button-clear-motor-unit-dealer"
                    className="motor-filter-clear"
                    onClick={() => {
                      setDealerId('');
                      setPage(1);
                    }}
                    title="Hapus filter lokasi"
                    aria-label="Hapus filter lokasi"
                  >
                    <Icon
                      name="close"
                      size={15}
                      strokeWidth={2.2}
                    />
                  </button>
                )}
              </div>
            )}
            {viewMode === 'units' && (
              <>
                <SearchableFilterSelect
                  value={marketFilter}
                  options={marketOptions}
                  placeholder="Semua Nama Motor"
                  searchPlaceholder="Cari nama motor..."
                  clearLabel="Hapus filter nama motor"
                  testId="select-market-motor-unit"
                  onChange={handleMarketChange}
                />
                <SearchableFilterSelect
                  value={colorFilter}
                  options={colorOptions}
                  placeholder="Semua Warna"
                  searchPlaceholder="Cari warna motor..."
                  clearLabel="Hapus filter warna"
                  testId="select-color-motor-unit"
                  onChange={handleColorChange}
                />
              </>
            )}
          </div>

          <Toast
            kind="success"
            message={success}
            onClose={() => setSuccess('')}
          />
          <Toast
            kind="error"
            message={error}
            onClose={() => setError('')}
          />

          {loading ? (
            <Loading rows={4} />
          ) : rows.length === 0 ? (
            <p className="dash-empty">
              {viewMode === 'stocks'
                ? query || dealerId
                  ? 'Data stok motor tidak ditemukan.'
                  : 'Belum ada data stok motor.'
                : viewMode === 'history-distribusi'
                  ? query || dealerId
                    ? 'Riwayat distribusi tidak ditemukan.'
                    : 'Belum ada riwayat distribusi unit motor.'
                  : viewMode === 'history-import'
                    ? query || status
                      ? 'Riwayat import tidak ditemukan.'
                      : 'Belum ada riwayat import unit motor.'
                    : query || status || dealerId
                      ? 'Unit motor tidak ditemukan.'
                      : 'Belum ada data unit motor.'}
            </p>
          ) : viewMode === 'stocks' ? (
            <MotorStockTable
              rows={rows}
              meta={meta}
              totals={stockTotals}
              onPage={setPage}
              onSelectDetail={setStockDetailRow}
            />
          ) : viewMode === 'history-distribusi' ? (
            <MotorDistributionTable
              rows={rows}
              meta={meta}
              canConfirm={canConfirmDistribution || canReturnDistribution}
              canConfirmReturns={canConfirmReturns}
              canRejectReturns={canRejectReturns}
              canDownloadPdf={canDownloadDistributionPdf}
              downloadingBatch={downloadingBatch}
              onPage={setPage}
              onDetail={(dist) => setDistDetailRow(dist)}
              onDownloadPdf={(dist) => setDownloadTarget(dist)}
              onConfirm={(dist) => setConfirmTarget(dist)}
              onConfirmReturn={(dist) => setReturnBatchTarget(dist)}
            />
          ) : viewMode === 'history-import' ? (
            <MotorImportHistoryTable
              rows={rows}
              meta={meta}
              onPage={setPage}
            />
          ) : (
            <MotorUnitTable
              rows={rows}
              meta={meta}
              showDealer={showDealerColumn}
              recentIds={recentIds}
              tglSort={tglSort}
              onToggleTglSort={handleToggleTglSort}
              onPage={setPage}
              onSelectDetail={setDetailRow}
            />
          )}
        </>
      )}

      {detailRow && (
        <MotorUnitDetailModal
          unit={detailRow}
          onClose={() => setDetailRow(null)}
        />
      )}

      {stockDetailRow && (
        <MotorStockDetailModal
          stock={stockDetailRow}
          onFilterUnits={canUnit ? handleJumpToUnitsFromStock : undefined}
          onClose={() => setStockDetailRow(null)}
        />
      )}

      {distDetailRow && (
        <MotorDistributionDetailModal
          row={distDetailRow}
          onClose={() => setDistDetailRow(null)}
        />
      )}

      {downloadTarget && (
        <ConfirmModal
          title="Unduh Laporan Distribusi"
          confirmLabel="Ya, Unduh"
          busyLabel="Mengunduh..."
          busy={!!downloadingBatch}
          onConfirm={() => handleDownloadDistributionPdf(downloadTarget.batch_code)}
          onCancel={() => setDownloadTarget(null)}
        >
          <p className="dash-card-desc">
            Apakah Anda ingin mengunduh laporan PDF untuk transaksi distribusi <strong>{downloadTarget.batch_code}</strong>
            {downloadTarget.dealer_name ? ` ke ${downloadTarget.dealer_name}` : ''} ({downloadTarget.total_units ?? 0} unit)?
          </p>
        </ConfirmModal>
      )}

      {confirmTarget && (
        <MotorDistributionConfirmModal
          target={confirmTarget}
          canConfirm={canConfirmDistribution}
          canReturn={canReturnDistribution}
          onSuccess={(res) => {
            const batch = confirmTarget.batch_code;
            setSuccess(res?.message || `Distribusi batch ${batch} berhasil dikonfirmasi.`);
            setConfirmTarget(null);
            fetchData(viewMode, page, query, status, dealerId);
          }}
          onClose={() => setConfirmTarget(null)}
        />
      )}

      {returnBatchTarget && (
        <MotorDistributionConfirmModal
          mode="return"
          target={returnBatchTarget}
          canConfirm={canConfirmReturns}
          canReturn={canRejectReturns}
          onSuccess={(res) => {
            const batch = returnBatchTarget.batch_code;
            setSuccess(res?.message || `Unit retur pada batch ${batch} berhasil diproses.`);
            setReturnBatchTarget(null);
            fetchData(viewMode, page, query, status, dealerId, marketFilter, colorFilter, tglSort);
          }}
          onClose={() => setReturnBatchTarget(null)}
        />
      )}

      {createOpen && (
        <MotorUnitFormModal
          dealers={dealers}
          onSuccess={(res) => {
            const created = res?.data;
            setRecentIds(created?.id ? [created.id] : []);
            setSuccess(created?.nomor_rangka ? `Unit ${created.nomor_rangka} (${created.item_code}) berhasil ditambahkan.` : res?.message || 'Unit fisik motor baru berhasil diinput ke sistem.');
            setQuery('');
            setStatus('');
            setDealerId('');
            setPage(1);
            fetchData(viewMode, 1, '', '', '');
          }}
          onClose={() => setCreateOpen(false)}
        />
      )}
      {importOpen && (
        <ImportModal
          title="Import Unit Motor"
          description="Pilih berkas Excel dari komputer Anda. Mendukung format .xlsx atau .xls dengan ukuran maksimal 2MB."
          allowedExtensions={['sl']}
          maxSizeBytes={2 * 1024 * 1024}
          onImport={importMotorUnits}
          templateAction={{
            label: 'Unduh Template (.sl)',
            onDownload: downloadMotorUnitTemplate,
          }}
          onSuccess={(res) => {
            const importedIds = (res?.data?.imported ?? []).map((item) => item?.id).filter(Boolean);
            setRecentIds(importedIds);
            setSuccess(res?.message || 'Master unit motor berhasil diimpor.');
            setPage(1);
            fetchData(viewMode, 1, query, status, dealerId);
          }}
          onClose={() => setImportOpen(false)}
        />
      )}
    </div>
  );
}
