import { lazy, Suspense, useState } from 'react';
import useDebouncedEffect from '../../../shared/hooks/useDebouncedEffect';
import useAutoRefresh from '../../../shared/hooks/useAutoRefresh';
import {
  downloadKwitansiPembayaranPdf,
  errorMessage,
  getPembayaranPage,
} from '../../../api/authServices';
import Loading from '../../../shared/components/Loading';
import Pager from '../../../shared/components/Pager';
import Toast from '../../../shared/components/Toast';
import IconButton from '../../../shared/components/IconButton';
import Icon from '../../../shared/components/Icon';
import PembayaranDetailModal from './PembayaranDetailModal';
import { isMainDealer } from '../../motor/utils/formatters';
import '../../motor/styles/motor.css';

const PembayaranFlow = lazy(() => import('./PembayaranFlow.jsx'));

const rupiah = (n) => `Rp ${new Intl.NumberFormat('id-ID').format(Number(n) || 0)}`;
const tanggal = (d) =>
  d ? new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';

export default function PembayaranPanel({
  dealers = [],
  scopeNote,
  can = { lihat: true, bayar: false, cekFaktur: false, lihatKonsumen: false },
}) {
  const canLihat = can.lihat ?? true;
  const canBayar = can.bayar ?? false;
  const canCekFaktur = can.cekFaktur ?? false;
  const canLihatKonsumen = can.lihatKonsumen ?? false;

  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, lastPage: 1, total: 0, perPage: 10 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [detailRow, setDetailRow] = useState(null);
  const [payFlowOpen, setPayFlowOpen] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);

  const [query, setQuery] = useState('');
  const [metode, setMetode] = useState('');
  const [dealerId, setDealerId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);

  const canFilterDealer = dealers.length > 1;
  const sortedDealers = [
    ...dealers.filter((d) => isMainDealer(d)),
    ...dealers.filter((d) => !isMainDealer(d)),
  ];

  const fetchPembayaran = async (
    targetPage = page,
    searchTerm = query,
    metodeFilter = metode,
    dealerFilter = dealerId,
    dateFrom = from,
    dateTo = to,
    { silent = false } = {},
  ) => {
    if (!silent) setLoading(true);
    try {
      const res = await getPembayaranPage({
        page: targetPage,
        per_page: 10,
        ...(searchTerm.trim() ? { search: searchTerm.trim() } : {}),
        ...(metodeFilter ? { metode_pembayaran: metodeFilter } : {}),
        ...(dealerFilter ? { fk_dealer: dealerFilter } : {}),
        ...(dateFrom ? { tanggal_dari: dateFrom } : {}),
        ...(dateTo ? { tanggal_sampai: dateTo } : {}),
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
    if (!canLihat) return;
    fetchPembayaran(page, query, metode, dealerId, from, to);
  }, [page, query, metode, dealerId, from, to, canLihat]);

  useAutoRefresh(
    () => fetchPembayaran(page, query, metode, dealerId, from, to, { silent: true }),
    { enabled: canLihat && !(payFlowOpen || detailRow) },
  );

  const handleDownloadKwitansi = async (row) => {
    if (!row?.id) return;
    setDownloadingId(row.id);
    setError('');
    try {
      await downloadKwitansiPembayaranPdf(row.id, row.no_kwitansi ?? row.no_faktur);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setDownloadingId(null);
    }
  };

  const totalNominalPage = rows.reduce(
    (sum, r) => sum + Number(r.jumlah_bayar ?? r.nominal ?? r.total_bayar ?? 0),
    0,
  );

  const summary = [
    { label: 'Total Pembayaran', value: meta.total, unit: 'Transaksi' },
    { label: 'Ditampilkan', value: rows.length, unit: 'Data' },
    { label: 'Total Nominal (Halaman Ini)', value: rupiah(totalNominalPage) },
  ];

  return (
    <div>
      <Toast kind="success" message={success} onClose={() => setSuccess('')} />
      <Toast kind="error" message={error} onClose={() => setError('')} />

      {payFlowOpen ? (
        <Suspense fallback={<Loading rows={5} />}>
          <PembayaranFlow
            canBayar={canBayar}
            canLihatKonsumen={canLihatKonsumen}
            onClose={() => setPayFlowOpen(false)}
            onSaved={(msg) => {
              setSuccess(msg);
              setPayFlowOpen(false);
              setPage(1);
              fetchPembayaran(1, query, metode, dealerId, from, to);
            }}
            onError={setError}
          />
        </Suspense>
      ) : (
        <>
          <div className="dash-card-head">
            <h3>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="1" x2="12" y2="23" />
                <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
              </svg>
              Pembayaran Unit
            </h3>
            <div className="penjualan-head-actions">
              <span className="dash-badge">{meta.total} pembayaran</span>
              <button
                id="btn-pembayaran-refresh"
                type="button"
                data-testid="button-pembayaran-refresh"
                className="dash-btn outline sm"
                disabled={loading}
                onClick={() => fetchPembayaran(page, query, metode, dealerId, from, to)}
              >
                Refresh
              </button>
              {(canBayar || canCekFaktur) && (
                <button
                  id="btn-pembayaran-tambah"
                  data-testid="button-pembayaran-tambah"
                  type="button"
                  className="dash-btn solid"
                  onClick={() => {
                    setError('');
                    setSuccess('');
                    setPayFlowOpen(true);
                  }}
                >
                  {canBayar ? '+ Pembayaran' : 'Cek Nomor Faktur'}
                </button>
              )}
            </div>
          </div>

          <p className="dash-card-desc">Pantau pembayaran unit motor berdasarkan faktur penjualan. {scopeNote}</p>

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
              id="filter-pembayaran-search"
              type="search"
              className="dash-input dash-input-search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Cari no. kwitansi, faktur, SPK, atau konsumen..."
            />
            <div className="motor-filter-group">
              <select
                id="filter-pembayaran-metode"
                className="dash-input dash-select-filter"
                value={metode}
                aria-label="Filter metode pembayaran"
                onChange={(e) => {
                  setMetode(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Semua Metode</option>
                <option value="CASH">CASH</option>
                <option value="TRANSFER">TRANSFER</option>
              </select>
              {metode && (
                <button
                  id="btn-clear-pembayaran-metode"
                  type="button"
                  data-testid="button-clear-pembayaran-metode"
                  className="motor-filter-clear"
                  onClick={() => {
                    setMetode('');
                    setPage(1);
                  }}
                  title="Hapus filter metode pembayaran"
                  aria-label="Hapus filter metode pembayaran"
                >
                  <Icon name="close" size={15} strokeWidth={2.2} />
                </button>
              )}
            </div>
            {canFilterDealer && (
              <div className="motor-filter-group">
                <select
                  id="filter-pembayaran-dealer"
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
                    id="btn-clear-pembayaran-dealer"
                    type="button"
                    data-testid="button-clear-pembayaran-dealer"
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
            {/* <div className="motor-filter-group">
              <input
                id="filter-pembayaran-from"
                type="date"
                className="dash-input dash-select-filter"
                value={from}
                max={to || undefined}
                aria-label="Dari tanggal"
                onChange={(e) => {
                  setFrom(e.target.value);
                  setPage(1);
                }}
              />
              {from && (
                <button
                  id="btn-clear-pembayaran-date-from"
                  type="button"
                  data-testid="button-clear-pembayaran-date-from"
                  className="motor-filter-clear"
                  onClick={() => {
                    setFrom('');
                    setPage(1);
                  }}
                  title="Hapus filter dari tanggal"
                  aria-label="Hapus filter dari tanggal"
                >
                  <Icon name="close" size={15} strokeWidth={2.2} />
                </button>
              )}
            </div> */}
            {/* <div className="motor-filter-group">
              <input
                id="filter-pembayaran-to"
                type="date"
                className="dash-input dash-select-filter"
                value={to}
                min={from || undefined}
                aria-label="Sampai tanggal"
                onChange={(e) => {
                  setTo(e.target.value);
                  setPage(1);
                }}
              />
              {to && (
                <button
                  id="btn-clear-pembayaran-date-to"
                  type="button"
                  data-testid="button-clear-pembayaran-date-to"
                  className="motor-filter-clear"
                  onClick={() => {
                    setTo('');
                    setPage(1);
                  }}
                  title="Hapus filter sampai tanggal"
                  aria-label="Hapus filter sampai tanggal"
                >
                  <Icon name="close" size={15} strokeWidth={2.2} />
                </button>
              )}
            </div> */}
          </div>

          {loading ? (
            <Loading rows={5} />
          ) : rows.length === 0 ? (
            <p className="dash-empty">Belum ada data pembayaran yang cocok.</p>
          ) : (
            <div className="dash-table-wrap">
              <table className="dash-table">
                <thead>
                  <tr>
                    <th style={{ width: 50, textAlign: 'center' }}>No</th>
                    <th>No. Kwitansi</th>
                    <th>Faktur / SPK</th>
                    <th>Konsumen</th>
                    <th>Motor</th>
                    <th>Metode</th>
                    <th>Nominal</th>
                    <th className="col-aksi">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, index) => {
                    const penjualan = r.penjualan ?? null;
                    const pembeli = penjualan?.pembeli ?? penjualan?.konsumen ?? r.pembeli ?? r.konsumen ?? null;
                    const motorUnit = penjualan?.motor_unit ?? r.motor_unit ?? null;
                    return (
                      <tr key={r.id}>
                        <td style={{ textAlign: 'center' }} className="acc-muted">
                          {(meta.page - 1) * meta.perPage + index + 1}
                        </td>
                        <td>
                          <strong className="dash-cell-name">{r.no_kwitansi ?? `#${r.id}`}</strong>
                          <small className="dash-cell-sub">
                            {tanggal(r.tanggal_bayar ?? r.created_at)}
                          </small>
                        </td>
                        <td>
                          <div><strong>{r.no_faktur ?? penjualan?.no_faktur ?? '-'}</strong></div>
                          <small className="dash-cell-sub">{penjualan?.no_spk ?? '-'}</small>
                        </td>
                        <td>
                          <div><strong>{pembeli?.konsumen_name ?? '-'}</strong></div>
                          <small className="dash-cell-sub">NIK {pembeli?.nik ?? '-'}</small>
                        </td>
                        <td>
                          <div>
                            <strong>{motorUnit?.motor?.market_name ?? '-'}</strong>
                            {motorUnit?.motor?.color_description ? ` · ${motorUnit.motor.color_description}` : ''}
                          </div>
                          <small className="dash-cell-sub">
                            Rangka: {motorUnit?.nomor_rangka ?? '-'}
                          </small>
                        </td>
                        <td>
                          <div><strong>{r.metode_pembayaran ?? '-'}</strong></div>
                          {r.no_referensi && <small className="dash-cell-sub">{r.no_referensi}</small>}
                        </td>
                        <td className="motor-nowrap">
                          <strong>{rupiah(r.jumlah_bayar ?? r.nominal ?? r.total_bayar)}</strong>
                        </td>
                        <td className="col-aksi">
                          <div className="dash-actions penjualan-actions-cell">
                            <IconButton
                              id={`btn-pembayaran-detail-${r.id}`}
                              data-testid="button-detail-pembayaran"
                              icon="view"
                              label="Detail Pembayaran"
                              tone="amber"
                              compact
                              onClick={() => setDetailRow(r)}
                            />
                            {canLihat && (
                              <IconButton
                                id={`btn-pembayaran-kwitansi-${r.id}`}
                                data-testid="button-download-kwitansi"
                                icon="download"
                                label="Unduh Kwitansi PDF"
                                tone="info"
                                compact
                                disabled={downloadingId === r.id}
                                onClick={() => handleDownloadKwitansi(r)}
                              />
                            )}
                          </div>
                        </td>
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
            unit="pembayaran"
            onPage={setPage}
          />

          <PembayaranDetailModal
            row={detailRow}
            downloading={detailRow ? downloadingId === detailRow.id : false}
            onDownloadKwitansi={canLihat ? handleDownloadKwitansi : null}
            onClose={() => setDetailRow(null)}
          />
        </>
      )}
    </div>
  );
}
