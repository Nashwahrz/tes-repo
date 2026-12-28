import { useEffect, useState } from 'react';
import useDebouncedEffect from '../../../shared/hooks/useDebouncedEffect';
import useAutoRefresh from '../../../shared/hooks/useAutoRefresh';
import {
  errorMessage,
  generateKwitansiNumbers,
  getKwitansiNumbersPage,
  getKwitansiNumbersSummary,
} from '../../../api/authServices';
import Loading from '../../../shared/components/Loading';
import Pager from '../../../shared/components/Pager';
import Toast from '../../../shared/components/Toast';
import Modal from '../../../shared/components/Modal';
import Icon from '../../../shared/components/Icon';
import { fmtWaktu } from '../../../shared/utils/formatDate';
import { isMainDealer } from '../../motor/utils/formatters';
import '../../motor/styles/motor.css';

const STATUS_CFG = {
  AVAILABLE: { label: 'Tersedia', cls: 'diterima' },
  TERSEDIA: { label: 'Tersedia', cls: 'diterima' },
  USED: { label: 'Terpakai', cls: 'pending' },
  TERPAKAI: { label: 'Terpakai', cls: 'pending' },
  VOID: { label: 'Batal', cls: 'ditolak' },
  BATAL: { label: 'Batal', cls: 'ditolak' },
};

export default function KwitansiNumberPanel({
  dealers = [],
  scopeNote,
  canGenerate = false,
}) {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, lastPage: 1, total: 0, perPage: 10 });
  const [summaryData, setSummaryData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [query, setQuery] = useState('');
  const [dealerId, setDealerId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [generateOpen, setGenerateOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [genForm, setGenForm] = useState({
    fk_dealer: dealers.length === 1 ? String(dealers[0].id) : '',
    jumlah: '10',
  });

  useEffect(() => {
    if (dealers.length === 1 && !genForm.fk_dealer) {
      setGenForm((p) => ({ ...p, fk_dealer: String(dealers[0].id) }));
    }
  }, [dealers, genForm.fk_dealer]);

  const canFilterDealer = dealers.length > 1;
  const sortedDealers = [
    ...dealers.filter((d) => isMainDealer(d)),
    ...dealers.filter((d) => !isMainDealer(d)),
  ];

  const singleDealerId = dealers.length === 1 ? String(dealers[0].id) : '';
  const effectiveDealerId = dealerId || singleDealerId;

  const fetchSummary = async (dealerFilter = effectiveDealerId) => {
    try {
      const res = await getKwitansiNumbersSummary({
        ...(dealerFilter ? { fk_dealer: dealerFilter } : {}),
      });
      setSummaryData(res.data);
    } catch {
      setSummaryData([]);
    }
  };

  const fetchList = async (
    targetPage = page,
    searchTerm = query,
    dealerFilter = dealerId,
    stFilter = statusFilter,
    { silent = false } = {},
  ) => {
    if (!silent) setLoading(true);
    try {
      const res = await getKwitansiNumbersPage({
        page: targetPage,
        per_page: 10,
        ...(searchTerm.trim() ? { search: searchTerm.trim() } : {}),
        ...(dealerFilter ? { fk_dealer: dealerFilter } : {}),
        ...(stFilter ? { status: stFilter } : {}),
      });
      setRows(res.rows);
      setMeta(res.meta);
    } catch (err) {
      if (!silent) setError(errorMessage(err));
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useDebouncedEffect(() => {
    fetchList(page, query, dealerId, statusFilter);
    fetchSummary(effectiveDealerId);
  }, [page, query, dealerId, statusFilter, effectiveDealerId]);

  useAutoRefresh(
    () => {
      fetchList(page, query, dealerId, statusFilter, { silent: true });
      fetchSummary(effectiveDealerId);
    },
    { enabled: !generateOpen },
  );

  const handleGenerate = async (e) => {
    e.preventDefault();
    const fkDealer = Number(genForm.fk_dealer);
    const jumlah = Number(genForm.jumlah);
    if (!fkDealer) {
      setError('Pilih dealer terlebih dahulu.');
      return;
    }
    if (!jumlah || jumlah < 1) {
      setError('Jumlah nomor kwitansi minimal 1.');
      return;
    }

    setGenerating(true);
    setError('');
    try {
      const res = await generateKwitansiNumbers({
        fk_dealer: fkDealer,
        jumlah,
      });
      setSuccess(res?.message || `${jumlah} nomor kwitansi berhasil dibuat.`);
      setGenerateOpen(false);
      setPage(1);
      fetchList(1, query, dealerId, statusFilter);
      fetchSummary(effectiveDealerId);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  const scopedSummary = effectiveDealerId
    ? summaryData.filter((item) => String(item.fk_dealer) === String(effectiveDealerId))
    : summaryData;

  const sumTotal = scopedSummary.reduce((sum, item) => sum + Number(item.total), 0);
  const sumTersedia = scopedSummary.reduce((sum, item) => sum + Number(item.tersedia), 0);
  const sumTerpakai = scopedSummary.reduce((sum, item) => sum + Number(item.terpakai), 0);

  const summary = [
    { label: 'Total Nomor', value: sumTotal, unit: 'Nomor' },
    { label: 'Tersedia', value: sumTersedia, unit: 'Nomor' },
    { label: 'Terpakai', value: sumTerpakai, unit: 'Nomor' },
  ];

  return (
    <div>
      <Toast kind="success" message={success} onClose={() => setSuccess('')} />
      <Toast kind="error" message={error} onClose={() => setError('')} />

      <div className="dash-card-head">
        <h3>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
            <polyline points="13 2 13 9 20 9" />
          </svg>
          Nomor Kwitansi
        </h3>
        <div className="penjualan-head-actions">
          <span className="dash-badge">{meta.total} nomor</span>
          <button
            id="btn-kwitansi-refresh"
            type="button"
            data-testid="button-kwitansi-refresh"
            className="dash-btn outline sm"
            disabled={loading}
            onClick={() => {
              fetchList(page, query, dealerId, statusFilter);
              fetchSummary(effectiveDealerId);
            }}
          >
            Refresh
          </button>
          {canGenerate && (
            <button
              id="btn-kwitansi-generate"
              data-testid="button-kwitansi-generate"
              type="button"
              className="dash-btn solid"
              onClick={() => {
                setError('');
                setSuccess('');
                setGenerateOpen(true);
              }}
            >
              + Generate Nomor
            </button>
          )}
        </div>
      </div>

      <p className="dash-card-desc">Kelola dan generate nomor kwitansi per dealer. {scopeNote}</p>

      <section className="dash-stats dash-stats-compact">
        {summary.map((s) => (
          <div key={s.label} className="dash-stat">
            <small>{s.label}</small>
            <div className="dash-stat-val">
              <strong>{s.value}</strong>
              {s.unit && <span>{s.unit}</span>}
            </div>
          </div>
        ))}
      </section>

      <div className="dash-toolbar">
        <input
          id="filter-kwitansi-search"
          type="search"
          className="dash-input dash-input-search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          placeholder="Cari nomor kwitansi..."
        />
        {canFilterDealer && (
          <div className="motor-filter-group">
            <select
              id="filter-kwitansi-dealer"
              className="dash-input dash-select-filter"
              value={dealerId}
              aria-label="Filter dealer"
              onChange={(e) => {
                setDealerId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua Dealer</option>
              {sortedDealers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.dealer_name}
                </option>
              ))}
            </select>
            {dealerId && (
              <button
                id="btn-clear-kwitansi-dealer"
                type="button"
                data-testid="button-clear-kwitansi-dealer"
                className="motor-filter-clear"
                onClick={() => {
                  setDealerId('');
                  setPage(1);
                }}
                title="Hapus filter dealer"
                aria-label="Hapus filter dealer"
              >
                <Icon name="close" size={15} strokeWidth={2.2} />
              </button>
            )}
          </div>
        )}
        <div className="motor-filter-group">
          <select
            id="filter-kwitansi-status"
            className="dash-input dash-select-filter"
            value={statusFilter}
            aria-label="Filter status"
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Semua Status</option>
            <option value="TERSEDIA">Tersedia</option>
            <option value="TERPAKAI">Terpakai</option>
          </select>
          {statusFilter && (
            <button
              id="btn-clear-kwitansi-status"
              type="button"
              data-testid="button-clear-kwitansi-status"
              className="motor-filter-clear"
              onClick={() => {
                setStatusFilter('');
                setPage(1);
              }}
              title="Hapus filter status"
              aria-label="Hapus filter status"
            >
              <Icon name="close" size={15} strokeWidth={2.2} />
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <Loading rows={5} />
      ) : rows.length === 0 ? (
        <p className="dash-empty">Belum ada nomor kwitansi yang cocok.</p>
      ) : (
        <div className="dash-table-wrap">
          <table className="dash-table">
            <thead>
              <tr>
                <th style={{ width: 50, textAlign: 'center' }}>No</th>
                <th>Nomor Kwitansi</th>
                <th>Dealer</th>
                <th>Status</th>
                <th>Dibuat Pada</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, index) => {
                const stKey = String(r.status ?? '').toUpperCase();
                const cfg = STATUS_CFG[stKey];
                return (
                  <tr key={r.id ?? r.no_kwitansi ?? index}>
                    <td style={{ textAlign: 'center' }} className="acc-muted">
                      {(meta.page - 1) * meta.perPage + index + 1}
                    </td>
                    <td>
                      <strong className="dash-cell-name">
                        {r.no_kwitansi ?? r.kwitansi_number ?? r.number ?? `#${r.id}`}
                      </strong>
                    </td>
                    <td>{r.dealer?.dealer_name ?? r.dealer_name ?? '-'}</td>
                    <td>
                      <span className={`dash-status ${cfg?.cls ?? ''}`}>
                        {cfg?.label ?? r.status ?? '-'}
                      </span>
                    </td>
                    <td>{r.created_at ? fmtWaktu(r.created_at) : '-'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Pager
        page={meta.page}
        lastPage={meta.lastPage}
        total={meta.total}
        unit="nomor"
        onPage={setPage}
      />

      {generateOpen && (
        <Modal as="form" onClose={() => !generating && setGenerateOpen(false)} onSubmit={handleGenerate}>
          <div className="dash-modal-head">
            <h3>Generate Nomor Kwitansi</h3>
            <button
              id="btn-kwitansi-modal-close"
              type="button"
              data-testid="button-kwitansi-modal-close"
              className="dash-modal-close"
              onClick={() => !generating && setGenerateOpen(false)}
              aria-label="Tutup"
            >
              ×
            </button>
          </div>

          <div className="dash-form-group" style={{ marginTop: 14 }}>
            <label htmlFor="select-kwitansi-dealer">Dealer *</label>
            <select
              id="select-kwitansi-dealer"
              data-testid="select-kwitansi-dealer"
              className="dash-input"
              value={genForm.fk_dealer}
              disabled={generating}
              onChange={(e) => setGenForm((p) => ({ ...p, fk_dealer: e.target.value }))}
            >
              <option value="">Pilih Dealer</option>
              {sortedDealers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.dealer_name}
                </option>
              ))}
            </select>
          </div>

          <div className="dash-form-group">
            <label htmlFor="input-kwitansi-jumlah">Jumlah Nomor *</label>
            <input
              id="input-kwitansi-jumlah"
              data-testid="input-kwitansi-jumlah"
              type="number"
              min={1}
              max={1000}
              className="dash-input"
              value={genForm.jumlah}
              disabled={generating}
              onChange={(e) =>
                setGenForm((p) => ({
                  ...p,
                  jumlah: e.target.value.replace(/\D/g, '').replace(/^0+/, ''),
                }))
              }
              placeholder="Contoh: 10"
            />
          </div>

          <div className="dash-modal-actions" style={{ marginTop: 20 }}>
            <button
              id="btn-kwitansi-generate-cancel"
              type="button"
              data-testid="button-kwitansi-generate-cancel"
              className="dash-btn outline"
              disabled={generating}
              onClick={() => setGenerateOpen(false)}
            >
              Batal
            </button>
            <button
              id="btn-kwitansi-generate-submit"
              data-testid="button-kwitansi-generate-submit"
              type="submit"
              className="dash-btn solid"
              disabled={generating}
            >
              {generating ? 'Memproses...' : 'Generate'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
