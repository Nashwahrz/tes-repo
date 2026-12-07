import { useEffect, useState } from 'react';
import useDebouncedEffect from '../../../shared/hooks/useDebouncedEffect';
import {
  getMotorUnitsPage,
  getMotorStocksPage,
  getMotorStockTotals,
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
import MotorStockTable from '../components/MotorStockTable';
import MotorUnitTable from '../components/MotorUnitTable';
import MotorDistributionTable from '../components/MotorDistributionTable';
import MotorImportHistoryTable, { IMPORT_STATUS_OPTIONS } from '../components/MotorImportHistoryTable';
import MotorUnitLogPanel from '../../logs/components/MotorUnitLogPanel';
import { UNIT_STATUS_OPTIONS } from '../components/MotorUnitStatusBadge';
import MotorUnitDetailModal from '../modals/MotorUnitDetailModal';
import MotorUnitFormModal from '../modals/MotorUnitFormModal';
import MotorUnitDistributeModal from '../modals/MotorUnitDistributeModal';
import MotorStockDetailModal from '../modals/MotorStockDetailModal';
import { isMainDealer } from '../utils/formatters';
import { downloadMotorUnitTemplate } from '../utils/motorTemplates';

export default function MotorUnitTab({
  can = {
    create: true,
    import: true,
    export: true,
    distribute: true,
    unit: true,
    stock: true,
    distributionHistory: true,
    historyImportMotor: true,
    logs: true,
  },
  dealers = [],
}) {
  const canUnit = can.unit ?? true;
  const canStock = can.stock ?? true;
  const canDistributionHistory = can.distributionHistory ?? canUnit;
  const canHistoryImportMotor = can.historyImportMotor ?? can.importHistory ?? canUnit;
  const canLogs = can.logs ?? canUnit;

  const viewModes = [
    ...(canUnit ? [{ key: 'units', group: 'data', label: 'Daftar Unit', id: 'btn-motor-unit-mode-units', testId: 'button-mode-units' }] : []),
    ...(canStock ? [{ key: 'stocks', group: 'data', label: 'Rekap Stok', id: 'btn-motor-unit-mode-stocks', testId: 'button-mode-stocks' }] : []),
    ...(canDistributionHistory ? [{ key: 'history-distribusi', group: 'history', label: 'Riwayat Distribusi', id: 'btn-history-distribusi-motors', testId: 'button-history-distribusi-motors' }] : []),
    ...(canHistoryImportMotor ? [{ key: 'history-import', group: 'history', label: 'Riwayat Import', id: 'btn-history-import-motors', testId: 'button-history-import-motors' }] : []),
    ...(canLogs ? [{ key: 'logs', group: 'history', label: 'Log Aktivitas', id: 'btn-motor-unit-mode-logs', testId: 'button-mode-logs' }] : []),
  ];

  const [selectedMode, setSelectedMode] = useState(viewModes[0]?.key ?? 'units');
  const viewMode = viewModes.some((m) => m.key === selectedMode) ? selectedMode : (viewModes[0]?.key ?? 'units');
  const [dealerOptions, setDealerOptions] = useState(dealers);
  const canFilterDealer = dealerOptions.length > 1;
  const sortedDealerOptions = [
    ...dealerOptions.filter((d) => isMainDealer(d)),
    ...dealerOptions.filter((d) => !isMainDealer(d)),
  ];

  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, lastPage: 1, total: 0, perPage: 10 });
  const [stockTotals, setStockTotals] = useState(null);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [dealerId, setDealerId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [detailRow, setDetailRow] = useState(null);
  const [stockDetailRow, setStockDetailRow] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [recentIds, setRecentIds] = useState([]);
  const [distributeOpen, setDistributeOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [downloadingBatch, setDownloadingBatch] = useState('');
  const [downloadTarget, setDownloadTarget] = useState(null);

  useEffect(() => {
    if (dealers.length > 0) {
      setDealerOptions(dealers);
      return undefined;
    }
    let active = true;
    getDealers()
      .then((res) => { if (active) setDealerOptions(res); })
      .catch(() => {});
    return () => { active = false; };
  }, [dealers]);

  const fetchData = async (
    mode = viewMode,
    targetPage = page,
    searchTerm = query,
    statusFilter = status,
    dealerFilter = dealerId,
  ) => {
    setLoading(true);
    try {
      const res = mode === 'stocks'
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
          : await getMotorUnitsPage({
              page: targetPage,
              search: searchTerm.trim() || undefined,
              status: statusFilter || undefined,
              dealer_id: dealerFilter || undefined,
              per_page: 10,
            });
      setRows(res.rows);
      setMeta(res.meta);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const fetchStockTotals = async (searchTerm = query, dealerFilter = dealerId) => {
    try {
      const totals = await getMotorStockTotals({
        search: searchTerm.trim() || undefined,
        dealer_id: dealerFilter || undefined,
      });
      setStockTotals(totals);
    } catch {
      setStockTotals(null);
    }
  };

  useDebouncedEffect(() => {
    if (viewModes.length === 0 || viewMode === 'logs') return;
    fetchData(viewMode, page, query, status, dealerId);
  }, [viewMode, page, query, status, dealerId]);

  useDebouncedEffect(() => {
    if (viewMode === 'stocks' && canStock) {
      fetchStockTotals(query, dealerId);
    }
  }, [viewMode, canStock, query, dealerId]);

  const switchMode = (nextMode) => {
    if (nextMode === viewMode) return;
    setSelectedMode(nextMode);
    setStatus('');
    setPage(1);
  };

  const handleJumpToUnitsFromStock = (stock) => {
    setStockDetailRow(null);
    setSelectedMode('units');
    setQuery(stock.item_code || '');
    setStatus('');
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
          <Icon name="motorcycle" size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Motor Unit
        </h3>
        <div className="motor-head-actions">
          {can.distribute && (
            <button
              id="btn-motor-unit-distribute"
              data-testid="button-distribute-motor-unit"
              className="dash-btn amber"
              onClick={() => setDistributeOpen(true)}
            >
              <Icon name="truck" size={15} style={{ flexShrink: 0 }} />
              <span>Distribusi Unit</span>
            </button>
          )}
          {can.export && viewMode === 'units' && (
            <button
              id="btn-motor-unit-export"
              data-testid="button-export-motor-unit"
              className="dash-btn export"
              disabled={exporting}
              onClick={handleExport}
            >
              <Icon name="download" size={15} style={{ flexShrink: 0 }} />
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
              <Icon name="upload" size={15} style={{ flexShrink: 0 }} />
              <span>Import</span>
            </button>
          )}
        </div>
      </div>

      {viewModes.length > 1 && (
        <div className="motor-subtabs-bar">
          <div className="motor-view-switch" role="tablist" aria-label="Mode tampilan motor unit">
            {viewModes.map((m, idx) => (
              <span key={m.key} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                {idx > 0 && (
                  <span className="motor-view-switch-divider" aria-hidden="true" />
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
                <option key={opt.value} value={opt.value}>{opt.label}</option>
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
                <Icon name="close" size={15} strokeWidth={2.2} />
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
                <option key={d.id} value={d.id}>{d.dealer_name}</option>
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
                <Icon name="close" size={15} strokeWidth={2.2} />
              </button>
            )}
          </div>
        )}
      </div>

      <Toast kind="success" message={success} onClose={() => setSuccess('')} />
      <Toast kind="error" message={error} onClose={() => setError('')} />

      {loading ? (
        <Loading rows={4} />
      ) : rows.length === 0 ? (
        <p className="dash-empty">
          {viewMode === 'stocks'
            ? (query || dealerId ? 'Data stok motor tidak ditemukan.' : 'Belum ada data stok motor.')
            : viewMode === 'history-distribusi'
              ? (query || dealerId ? 'Riwayat distribusi tidak ditemukan.' : 'Belum ada riwayat distribusi unit motor.')
              : viewMode === 'history-import'
                ? (query || status ? 'Riwayat import tidak ditemukan.' : 'Belum ada riwayat import unit motor.')
                : (query || status || dealerId ? 'Unit motor tidak ditemukan.' : 'Belum ada data unit motor.')}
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
          downloadingBatch={downloadingBatch}
          onPage={setPage}
          onDownloadPdf={(dist) => setDownloadTarget(dist)}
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
          recentIds={recentIds}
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
            Apakah Anda ingin mengunduh laporan PDF untuk transaksi distribusi{' '}
            <strong>{downloadTarget.batch_code}</strong>
            {downloadTarget.dealer_name ? ` ke ${downloadTarget.dealer_name}` : ''} (
            {downloadTarget.total_units ?? 0} unit)?
          </p>
        </ConfirmModal>
      )}

      {createOpen && (
        <MotorUnitFormModal
          dealers={dealers}
          onSuccess={(res) => {
            const created = res?.data;
            setRecentIds(created?.id ? [created.id] : []);
            setSuccess(
              created?.nomor_rangka
                ? `Unit ${created.nomor_rangka} (${created.item_code}) berhasil ditambahkan.`
                : (res?.message || 'Unit fisik motor baru berhasil diinput ke sistem.'),
            );
            setQuery('');
            setStatus('');
            setDealerId('');
            setPage(1);
            fetchData(viewMode, 1, '', '', '');
            if (viewMode === 'stocks') fetchStockTotals('', '');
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
            if (viewMode === 'stocks') fetchStockTotals(query, dealerId);
          }}
          onClose={() => setImportOpen(false)}
        />
      )}
      {distributeOpen && (
        <MotorUnitDistributeModal
          dealers={dealerOptions}
          onSuccess={(res) => {
            const distributedIds = (res?.data?.units ?? []).map((u) => u?.id).filter(Boolean);
            setRecentIds(distributedIds);
            setSuccess(res?.message || 'Unit motor berhasil didistribusikan ke dealer tujuan.');
            fetchData(viewMode, page, query, status, dealerId);
            if (viewMode === 'stocks') fetchStockTotals(query, dealerId);
          }}
          onClose={() => setDistributeOpen(false)}
        />
      )}
    </div>
  );
}
