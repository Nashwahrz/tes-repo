import { lazy, Suspense, useState } from 'react';
import useDebouncedEffect from '../../../shared/hooks/useDebouncedEffect';
import {
  approvePenjualan,
  cancelPenjualan,
  downloadFakturPenjualanPdf,
  errorMessage,
  getPenjualanPage,
  takeUnitPenjualan,
} from '../../../api/authServices';
import Loading from '../../../shared/components/Loading';
import Pager from '../../../shared/components/Pager';
import Toast from '../../../shared/components/Toast';
import IconButton from '../../../shared/components/IconButton';
import ConfirmModal from '../../../shared/components/ConfirmModal';
import PenjualanDetailModal from './PenjualanDetailModal';
import KonsumenPickerStep from './KonsumenPickerStep';
import { isMainDealer } from '../../motor/utils/formatters';

const KonsumenTakeSaleFlow = lazy(() => import('./KonsumenTakeSaleFlow.jsx'));

const STATUS = {
  MENUNGGU_VERIFIKASI: { label: 'Menunggu Verifikasi', cls: 'pending' },
  DISETUJUI: { label: 'Disetujui', cls: 'diterima' },
  UNIT_DIAMBIL: { label: 'Unit Diambil', cls: 'diterima' },
  SUDAH_DIAMBIL: { label: 'Sudah Diambil', cls: 'diterima' },
  DIAMBIL: { label: 'Sudah Diambil', cls: 'diterima' },
  SELESAI: { label: 'Selesai', cls: 'diterima' },
  LUNAS: { label: 'Lunas', cls: 'diterima' },
  TERJUAL: { label: 'Terjual', cls: 'diterima' },
  DIBATALKAN: { label: 'Dibatalkan', cls: 'ditolak' },
  DITOLAK: { label: 'Ditolak', cls: 'ditolak' },
};

const isUnitTaken = (r) =>
  r.status === 'UNIT_DIAMBIL' ||
  r.status === 'SUDAH_DIAMBIL' ||
  r.status === 'DIAMBIL' ||
  r.status === 'SELESAI' ||
  r.status === 'TERJUAL' ||
  Boolean(r.taken_at || r.unit_diambil_pada || r.diambil_pada) ||
  r.motor_unit?.status === 'SOLD';

const rupiah = (n) => `Rp ${new Intl.NumberFormat('id-ID').format(Number(n) || 0)}`;
const tanggal = (d) =>
  d ? new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';

function PenjualanPanel({
  dealers = [],
  scopeNote,
  can = { lihat: true, tambah: true, approve: false, batal: false, takeUnit: false },
  konsumenMode = 'mine',
  konsumenCan = {},
}) {
  const canLihat = can.lihat ?? true;
  const canTambah = can.tambah ?? true;
  const canApprove = can.approve ?? false;
  const canBatal = can.batal ?? false;
  const canTakeUnit = can.takeUnit ?? false;
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, lastPage: 1, total: 0, perPage: 10 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [detailRow, setDetailRow] = useState(null);
  const [sellFlowOpen, setSellFlowOpen] = useState(false);
  const [pickedKonsumen, setPickedKonsumen] = useState(null);
  const [actionTarget, setActionTarget] = useState(null); // { type: 'approve' | 'cancel' | 'take-unit', row }
  const [cancelReason, setCancelReason] = useState('');
  const [acting, setActing] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [dealerId, setDealerId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);

  const canFilterDealer = dealers.length > 1;
  const sortedDealers = [
    ...dealers.filter((d) => isMainDealer(d)),
    ...dealers.filter((d) => !isMainDealer(d)),
  ];

  const fetchPenjualan = async (
    targetPage = page,
    searchTerm = query,
    statusFilter = status,
    dealerFilter = dealerId,
    dateFrom = from,
    dateTo = to,
  ) => {
    setLoading(true);
    try {
      const res = await getPenjualanPage({
        page: targetPage,
        per_page: 10,
        search: searchTerm.trim() || undefined,
        status: statusFilter || undefined,
        dealer_id: dealerFilter || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      });
      setRows(res.rows);
      setMeta(res.meta);
      setError('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!actionTarget) return;
    const { type, row } = actionTarget;
    if (type === 'cancel' && !cancelReason.trim()) {
      setError('Alasan pembatalan wajib diisi.');
      return;
    }
    setActing(true);
    setError('');
    try {
      const res =
        type === 'approve'
          ? await approvePenjualan(row.id)
          : type === 'take-unit'
            ? await takeUnitPenjualan(row.id)
            : await cancelPenjualan(row.id, { alasan_batal: cancelReason.trim() });
      setSuccess(
        res?.message ||
          (type === 'approve'
            ? `Penjualan ${row.no_spk} berhasil disetujui.`
            : type === 'take-unit'
              ? `Unit untuk penjualan ${row.no_spk} berhasil diambil.`
              : `Penjualan ${row.no_spk} berhasil dibatalkan.`),
      );
      setActionTarget(null);
      setDetailRow(null);
      setCancelReason('');
      fetchPenjualan(page, query, status, dealerId, from, to);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setActing(false);
    }
  };

  const handleDownloadFaktur = async (row) => {
    if (!row?.id) return;
    setDownloadingId(row.id);
    setError('');
    try {
      await downloadFakturPenjualanPdf(row.id, row.no_spk);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setDownloadingId(null);
    }
  };

  useDebouncedEffect(() => {
    fetchPenjualan(page, query, status, dealerId, from, to);
  }, [page, query, status, dealerId, from, to]);

  const valid = rows.filter((r) => r.status !== 'DIBATALKAN' && r.status !== 'DITOLAK');
  const totalNilaiPage = valid.reduce((sum, r) => sum + Number(r.total_bayar), 0);

  const summary = [
    { label: 'Total Transaksi', value: meta.total, unit: 'Transaksi' },
    { label: 'Ditampilkan', value: rows.length, unit: 'Unit' },
    { label: 'Total Bayar (Halaman Ini)', value: rupiah(totalNilaiPage) },
  ];

  const hasFilter = query.trim() || status || dealerId || from || to;

  return (
    <div>
      <Toast kind="success" message={success} onClose={() => setSuccess('')} />
      <Toast kind="error" message={error} onClose={() => setError('')} />

      {sellFlowOpen ? (
        pickedKonsumen ? (
          <Suspense fallback={<Loading rows={6} />}>
            <KonsumenTakeSaleFlow
              takeFrom={pickedKonsumen}
              can={konsumenCan}
              onClose={() => setPickedKonsumen(null)}
              onSaved={(msg) => {
                setSuccess(msg);
                setPickedKonsumen(null);
                setSellFlowOpen(false);
                setPage(1);
                fetchPenjualan(1, query, status, dealerId, from, to);
              }}
              onError={setError}
            />
          </Suspense>
        ) : (
          <KonsumenPickerStep
            konsumenMode={konsumenMode}
            dealers={dealers}
            onSelect={setPickedKonsumen}
            onCancel={() => setSellFlowOpen(false)}
          />
        )
      ) : (
        <>
      <div className="dash-card-head">
        <h3>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v18h18" /><path d="M7 15l4-4 3 3 5-6" /></svg>
          Penjualan
        </h3>
        <div className="penjualan-head-actions">
          <span className="dash-badge">{meta.total} transaksi</span>
          <button
            type="button"
            className="dash-btn outline sm"
            disabled={loading}
            onClick={() => fetchPenjualan(page, query, status, dealerId, from, to)}
          >
            Refresh
          </button>
          {canTambah && (
            <button
              id="btn-penjualan-add"
              data-testid="btn-penjualan-add"
              type="button"
              className="dash-btn solid"
              onClick={() => {
                setError('');
                setSuccess('');
                setPickedKonsumen(null);
                setSellFlowOpen(true);
              }}
            >
              + Jual Unit
            </button>
          )}
        </div>
      </div>
      <p className="dash-card-desc">Pantau transaksi penjualan motor. {scopeNote}</p>

      <section className="dash-stats dash-stats-compact">
        {summary.map((s) => (
          <div className="dash-stat" key={s.label}>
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
          id="penjualan-search"
          className="dash-input dash-input-search"
          type="search"
          placeholder="Cari no. SPK, konsumen, motor, atau rangka..."
          value={query}
          onChange={(e) => { setQuery(e.target.value); setPage(1); }}
        />
        <select
          id="penjualan-filter-status"
          className="dash-input dash-select-filter"
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
        >
          <option value="">Semua status</option>
          {Object.entries(STATUS).map(([key, cfg]) => (
            <option key={key} value={key}>{cfg.label}</option>
          ))}
        </select>
        {canFilterDealer && (
          <select
            id="penjualan-filter-dealer"
            className="dash-input dash-select-filter"
            value={dealerId}
            aria-label="Filter dealer"
            onChange={(e) => { setDealerId(e.target.value); setPage(1); }}
          >
            <option value="">Semua dealer</option>
            {sortedDealers.map((d) => (
              <option key={d.id} value={d.id}>{d.dealer_name}</option>
            ))}
          </select>
        )}
        <input
          id="penjualan-date-from"
          className="dash-input dash-select-filter"
          type="date"
          aria-label="Dari tanggal"
          value={from}
          max={to || undefined}
          onChange={(e) => { setFrom(e.target.value); setPage(1); }}
        />
        <input
          id="penjualan-date-to"
          className="dash-input dash-select-filter"
          type="date"
          aria-label="Sampai tanggal"
          value={to}
          min={from || undefined}
          onChange={(e) => { setTo(e.target.value); setPage(1); }}
        />
      </div>

      {loading ? (
        <Loading rows={5} />
      ) : rows.length === 0 ? (
        <p className="dash-empty">{hasFilter ? 'Transaksi tidak ditemukan.' : 'Belum ada data penjualan.'}</p>
      ) : (
        <div className="dash-table-wrap">
          <table className="dash-table">
            <thead>
              <tr>
                <th style={{ width: 50, textAlign: 'center' }}>No</th>
                <th>No. SPK</th>
                <th>Konsumen</th>
                <th>Motor</th>
                <th>Pembayaran</th>
                <th>Total Bayar</th>
                <th>Status</th>
                <th className="col-aksi">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, index) => {
                const statusCfg = STATUS[r.status];
                return (
                  <tr key={r.id}>
                    <td style={{ textAlign: 'center' }} className="acc-muted">
                      {(meta.page - 1) * meta.perPage + index + 1}
                    </td>
                    <td>
                      <strong className="dash-cell-name">{r.no_spk}</strong>
                      <small className="dash-cell-sub">{tanggal(r.tanggal_penjualan)}</small>
                    </td>
                    <td>
                      <div><strong>{r.pembeli?.konsumen_name ?? '-'}</strong></div>
                      <small className="dash-cell-sub">NIK {r.pembeli?.nik ?? '-'}</small>
                    </td>
                    <td>
                      <div>
                        <strong>{r.motor_unit?.motor?.market_name ?? '-'}</strong>
                        {r.motor_unit?.motor?.color_description ? ` · ${r.motor_unit.motor.color_description}` : ''}
                      </div>
                      <small className="dash-cell-sub">
                        Rangka: {r.motor_unit?.nomor_rangka ?? '-'} · {r.dealer?.dealer_name ?? '-'}
                      </small>
                    </td>
                    <td>
                      <div><strong>{r.metode_pembayaran}</strong> · BBN {r.jenis_bbn}</div>
                      <small className="dash-cell-sub">
                        OTR {rupiah(r.harga_otr)} · Diskon {rupiah(r.diskon)}
                      </small>
                    </td>
                    <td className="motor-nowrap">
                      <strong>{rupiah(r.total_bayar)}</strong>
                    </td>
                    <td>
                      <span className={`dash-status ${statusCfg?.cls ?? ''}`}>
                        {statusCfg?.label ?? r.status}
                      </span>
                    </td>
                    <td className="col-aksi">
                      <div className="dash-actions penjualan-actions-cell">
                        <IconButton
                          id={`btn-penjualan-detail-${r.id}`}
                          data-testid="button-detail-penjualan"
                          icon="view"
                          label={r.status === 'MENUNGGU_VERIFIKASI' ? 'Detail & Verifikasi Penjualan' : 'Detail Penjualan'}
                          tone={r.status === 'MENUNGGU_VERIFIKASI' ? 'reject' : 'amber'}
                          compact
                          onClick={() => setDetailRow(r)}
                        />
                        {canTakeUnit && r.status === 'DISETUJUI' && !isUnitTaken(r) && (
                          <IconButton
                            id={`btn-penjualan-take-unit-${r.id}`}
                            data-testid="button-take-unit-penjualan"
                            icon="receive"
                            label="Take Unit"
                            tone="success"
                            compact
                            onClick={() => {
                              setError('');
                              setSuccess('');
                              setActionTarget({ type: 'take-unit', row: r });
                            }}
                          />
                        )}
                        {canLihat && isUnitTaken(r) && (
                          <IconButton
                            id={`btn-penjualan-faktur-${r.id}`}
                            data-testid="button-download-faktur-penjualan"
                            icon="download"
                            label="Unduh Faktur PDF"
                            tone="info"
                            compact
                            disabled={downloadingId === r.id}
                            onClick={() => handleDownloadFaktur(r)}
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
        unit="transaksi"
        onPage={setPage}
      />

      {detailRow && (
        <PenjualanDetailModal
          row={detailRow}
          statusMap={STATUS}
          canApprove={canApprove}
          canBatal={canBatal}
          onApprove={(row) => {
            setError('');
            setSuccess('');
            setActionTarget({ type: 'approve', row });
          }}
          onCancel={(row) => {
            setError('');
            setSuccess('');
            setCancelReason('');
            setActionTarget({ type: 'cancel', row });
          }}
          onClose={() => setDetailRow(null)}
        />
      )}

      {actionTarget && (
        <ConfirmModal
          title={
            actionTarget.type === 'approve'
              ? 'Setujui Penjualan'
              : actionTarget.type === 'take-unit'
                ? 'Take Unit Penjualan'
                : 'Batalkan Penjualan'
          }
          confirmLabel={
            actionTarget.type === 'approve'
              ? 'Ya, Setujui'
              : actionTarget.type === 'take-unit'
                ? 'Ya, Take Unit'
                : 'Ya, Batalkan'
          }
          busyLabel="Memproses..."
          busy={acting}
          confirmDisabled={actionTarget.type === 'cancel' && !cancelReason.trim()}
          onConfirm={handleConfirmAction}
          onCancel={() => {
            if (acting) return;
            setActionTarget(null);
            setCancelReason('');
          }}
        >
          <p className="dash-card-desc">
            {actionTarget.type === 'approve' ? (
              <>
                Yakin ingin menyetujui transaksi penjualan <strong>{actionTarget.row.no_spk}</strong>?
              </>
            ) : actionTarget.type === 'take-unit' ? (
              <>
                Yakin ingin melakukan take unit untuk transaksi <strong>{actionTarget.row.no_spk}</strong>?
              </>
            ) : (
              <>
                Yakin ingin membatalkan transaksi penjualan <strong>{actionTarget.row.no_spk}</strong>?
              </>
            )}
          </p>
          {actionTarget.type === 'cancel' && (
            <div className="dash-form-group penjualan-cancel-field">
              <label htmlFor="penjualan-cancel-reason">Alasan Pembatalan *</label>
              <textarea
                id="penjualan-cancel-reason"
                data-testid="input-penjualan-cancel-reason"
                className="dash-input"
                rows={3}
                maxLength={255}
                value={cancelReason}
                disabled={acting}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Tulis alasan pembatalan..."
                autoFocus
              />
            </div>
          )}
        </ConfirmModal>
      )}
        </>
      )}
    </div>
  );
}

export default PenjualanPanel;
