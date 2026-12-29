import { lazy, Suspense, useEffect, useState } from 'react';
import useDebouncedEffect from '../../../shared/hooks/useDebouncedEffect';
import useAutoRefresh from '../../../shared/hooks/useAutoRefresh';
import {
  approvePenjualan,
  revisePenjualan,
  cancelPenjualan,
  downloadFakturPenjualanPdf,
  errorMessage,
  getPenjualanPage,
  takeUnitPenjualan,
  verifikasiAdhPenjualan,
} from '../../../api/authServices';
import Loading from '../../../shared/components/Loading';
import Pager from '../../../shared/components/Pager';
import Toast from '../../../shared/components/Toast';
import IconButton from '../../../shared/components/IconButton';
import Icon from '../../../shared/components/Icon';
import ConfirmModal from '../../../shared/components/ConfirmModal';
import PenjualanDetailModal from './PenjualanDetailModal';
import KonsumenPickerStep from './KonsumenPickerStep';
import { isMainDealer } from '../../motor/utils/formatters';
import '../../motor/styles/motor.css';

const KonsumenTakeSaleFlow = lazy(() => import('./KonsumenTakeSaleFlow.jsx'));

const STATUS = {
  MENUNGGU_VERIFIKASI: { label: 'Menunggu Verifikasi', cls: 'pending' },
  DISETUJUI: { label: 'Disetujui', cls: 'diterima' },
  DIPROSES: { label: 'Diproses', cls: 'pending' },
  MENUNGGU_PEMBAYARAN: { label: 'Menunggu Pembayaran', cls: 'pending' },
  SELESAI: { label: 'Selesai', cls: 'diterima' },
  DIREVISI: { label: 'Direvisi', cls: 'pending' },
  DIBATALKAN: { label: 'Dibatalkan', cls: 'ditolak' },
};

const STATUS_ADH = {
  BELUM_DIVERIFIKASI_ADH: { label: 'Menunggu Verifikasi', cls: 'pending' },
  TERVERIFIKASI_ADH: { label: 'Terverifikasi', cls: 'diterima' },
};

const isUnitTaken = (r) =>
  r.status === 'DIPROSES' ||
  r.status === 'MENUNGGU_PEMBAYARAN' ||
  r.status === 'SELESAI' ||
  Boolean(r.diambil_pada) ||
  r.motor_unit?.status === 'SOLD';

const rupiah = (n) => `Rp ${new Intl.NumberFormat('id-ID').format(Number(n) || 0)}`;
const tanggal = (d) =>
  d ? new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';

function PenjualanPanel({
  dealers = [],
  scopeNote,
  presetFilter = null,
  can = { lihat: true, tambah: true, ubah: false, approve: false, batal: false, revisi: false, takeUnit: false, verifikasiAdh: false, logs: false },
  konsumenMode = 'mine',
  konsumenCan = {},
}) {
  const canLihat = can.lihat ?? true;
  const canTambah = can.tambah ?? true;
  const canUbah = can.ubah ?? false;
  const canApprove = can.approve ?? false;
  const canBatal = can.batal ?? false;
  const canRevisi = can.revisi ?? false;
  const canTakeUnit = can.takeUnit ?? false;
  const canVerifikasiAdh = can.verifikasiAdh ?? false;
  const canLogs = can.logs ?? false;
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, lastPage: 1, total: 0, perPage: 10 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [detailRow, setDetailRow] = useState(null);
  const [sellFlowOpen, setSellFlowOpen] = useState(false);
  const [pickedKonsumen, setPickedKonsumen] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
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

  useEffect(() => {
    if (!presetFilter?.key) return;
    setDealerId(presetFilter.dealerId ?? '');
    setStatus(presetFilter.status ?? '');
    setPage(1);
  }, [presetFilter?.key, presetFilter?.dealerId, presetFilter?.status]);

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
    { silent = false } = {},
  ) => {
    if (!silent) setLoading(true);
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
      if (!silent) setError('');
    } catch (err) {
      if (!silent) setError(errorMessage(err));
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useAutoRefresh(
    () => fetchPenjualan(page, query, status, dealerId, from, to, { silent: true }),
    { enabled: !(sellFlowOpen || editTarget || detailRow || actionTarget) },
  );

  const handleConfirmAction = async () => {
    if (!actionTarget) return;
    const { type, row } = actionTarget;
    if ((type === 'cancel' || type === 'revise') && !cancelReason.trim()) {
      setError(type === 'revise' ? 'Catatan revisi wajib diisi.' : 'Alasan pembatalan wajib diisi.');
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
            : type === 'verifikasi-adh'
              ? await verifikasiAdhPenjualan(
                  row.id,
                  cancelReason.trim() ? { catatan_adh: cancelReason.trim() } : {},
                )
              : type === 'revise'
                ? await revisePenjualan(row.id, {
                    catatan_revisi: cancelReason.trim(),
                    catatan: cancelReason.trim(),
                  })
                : await cancelPenjualan(row.id, { alasan_batal: cancelReason.trim() });
      setSuccess(
        res?.message ||
          (type === 'approve'
            ? `Penjualan ${row.no_spk} berhasil disetujui.`
            : type === 'take-unit'
              ? `Unit untuk penjualan ${row.no_spk} berhasil diambil.`
              : type === 'verifikasi-adh'
                ? `Penjualan ${row.no_spk} berhasil diverifikasi ADH.`
                : type === 'revise'
                  ? `Penjualan ${row.no_spk} dikembalikan untuk direvisi.`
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

      {editTarget ? (
        <Suspense fallback={<Loading rows={6} />}>
          <KonsumenTakeSaleFlow
            editing={editTarget}
            takeFrom={
              editTarget.pembeli
                ? {
                    ...editTarget.konsumen,
                    ...editTarget.pembeli,
                    foto_ktp_url:
                      editTarget.pembeli.foto_ktp_url ?? editTarget.konsumen?.foto_ktp_url,
                  }
                : editTarget.konsumen
            }
            can={konsumenCan}
            onClose={() => setEditTarget(null)}
            onSaved={(msg) => {
              setSuccess(msg);
              setEditTarget(null);
              fetchPenjualan(page, query, status, dealerId, from, to);
            }}
            onError={setError}
          />
        </Suspense>
      ) : sellFlowOpen ? (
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
            id="btn-penjualan-refresh"
            data-testid="button-penjualan-refresh"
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
        <div className="motor-filter-group">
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
          {status && (
            <button
              id="btn-clear-penjualan-status"
              type="button"
              data-testid="button-clear-penjualan-status"
              className="motor-filter-clear"
              onClick={() => { setStatus(''); setPage(1); }}
              title="Hapus filter status"
              aria-label="Hapus filter status"
            >
              <Icon name="close" size={15} strokeWidth={2.2} />
            </button>
          )}
        </div>
        {canFilterDealer && (
          <div className="motor-filter-group">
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
            {dealerId && (
              <button
                id="btn-clear-penjualan-dealer"
                type="button"
                data-testid="button-clear-penjualan-dealer"
                className="motor-filter-clear"
                onClick={() => { setDealerId(''); setPage(1); }}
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
            id="penjualan-date-from"
            className="dash-input dash-select-filter"
            type="date"
            aria-label="Dari tanggal"
            value={from}
            max={to || undefined}
            onChange={(e) => { setFrom(e.target.value); setPage(1); }}
          />
          {from && (
            <button
              id="btn-clear-penjualan-date-from"
              type="button"
              data-testid="button-clear-penjualan-date-from"
              className="motor-filter-clear"
              onClick={() => { setFrom(''); setPage(1); }}
              title="Hapus filter dari tanggal"
              aria-label="Hapus filter dari tanggal"
            >
              <Icon name="close" size={15} strokeWidth={2.2} />
            </button>
          )}
        </div> */}
        {/* <div className="motor-filter-group">
          <input
            id="penjualan-date-to"
            className="dash-input dash-select-filter"
            type="date"
            aria-label="Sampai tanggal"
            value={to}
            min={from || undefined}
            onChange={(e) => { setTo(e.target.value); setPage(1); }}
          />
          {to && (
            <button
              id="btn-clear-penjualan-date-to"
              type="button"
              data-testid="button-clear-penjualan-date-to"
              className="motor-filter-clear"
              onClick={() => { setTo(''); setPage(1); }}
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
                <th>Status ADH</th>
                <th className="col-aksi">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, index) => {
                const statusCfg = STATUS[r.status];
                const adhCfg =
                  r.status === 'SELESAI'
                    ? (STATUS_ADH[r.status_adh] ?? STATUS_ADH.BELUM_DIVERIFIKASI_ADH)
                    : null;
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
                    <td>
                      {adhCfg ? (
                        <span className={`dash-status ${adhCfg.cls}`}>
                          {adhCfg.label}
                        </span>
                      ) : (
                        <span className="acc-muted">-</span>
                      )}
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
                        {canUbah && (r.status === 'DIREVISI' ) && (
                          <IconButton
                            id={`btn-penjualan-edit-${r.id}`}
                            data-testid="button-edit-penjualan"
                            icon="edit"
                            label="Revisi Data Penjualan"
                            tone="reject"
                            compact
                            onClick={() => {
                              setError('');
                              setSuccess('');
                              setEditTarget(r);
                            }}
                          />
                        )}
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
                        {canVerifikasiAdh &&
                          r.status === 'SELESAI' &&
                          r.status_adh !== 'TERVERIFIKASI_ADH' && (
                            <IconButton
                              id={`btn-penjualan-verifikasi-adh-${r.id}`}
                              data-testid="button-verifikasi-adh-penjualan"
                              icon="check"
                              label="Verifikasi ADH"
                              tone="success"
                              compact
                              onClick={() => {
                                setError('');
                                setSuccess('');
                                setCancelReason('');
                                setActionTarget({ type: 'verifikasi-adh', row: r });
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
          statusAdhMap={STATUS_ADH}
          canApprove={canApprove}
          canBatal={canBatal}
          canRevisi={canRevisi}
          canVerifikasiAdh={canVerifikasiAdh}
          canLogs={canLogs}
          canLihatKonsumen={konsumenCan.lihat ?? false}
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
          onRevise={(row) => {
            setError('');
            setSuccess('');
            setCancelReason('');
            setActionTarget({ type: 'revise', row });
          }}
          onVerifikasiAdh={(row) => {
            setError('');
            setSuccess('');
            setCancelReason('');
            setActionTarget({ type: 'verifikasi-adh', row });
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
                : actionTarget.type === 'verifikasi-adh'
                  ? 'Verifikasi ADH Penjualan'
                  : actionTarget.type === 'revise'
                    ? 'Minta Revisi Penjualan'
                    : 'Batalkan Penjualan'
          }
          confirmLabel={
            actionTarget.type === 'approve'
              ? 'Ya, Setujui'
              : actionTarget.type === 'take-unit'
                ? 'Ya, Take Unit'
                : actionTarget.type === 'verifikasi-adh'
                  ? 'Ya, Verifikasi ADH'
                  : actionTarget.type === 'revise'
                    ? 'Ya, Minta Revisi'
                    : 'Ya, Batalkan'
          }
          busyLabel="Memproses..."
          busy={acting}
          confirmDisabled={(actionTarget.type === 'cancel' || actionTarget.type === 'revise') && !cancelReason.trim()}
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
            ) : actionTarget.type === 'verifikasi-adh' ? (
              <>
                Yakin ingin memverifikasi ADH untuk transaksi penjualan <strong>{actionTarget.row.no_spk}</strong>?
              </>
            ) : actionTarget.type === 'revise' ? (
              <>
                Transaksi penjualan <strong>{actionTarget.row.no_spk}</strong> akan dikembalikan untuk direvisi. Tulis catatan revisi.
              </>
            ) : (
              <>
                Yakin ingin membatalkan transaksi penjualan <strong>{actionTarget.row.no_spk}</strong>?
              </>
            )}
          </p>
          {(actionTarget.type === 'cancel' ||
            actionTarget.type === 'revise' ||
            actionTarget.type === 'verifikasi-adh') && (
            <div className="dash-form-group penjualan-cancel-field">
              <label htmlFor="penjualan-cancel-reason">
                {actionTarget.type === 'revise'
                  ? 'Catatan Revisi *'
                  : actionTarget.type === 'verifikasi-adh'
                    ? 'Catatan ADH (Opsional)'
                    : 'Alasan Pembatalan *'}
              </label>
              <textarea
                id="penjualan-cancel-reason"
                data-testid={
                  actionTarget.type === 'verifikasi-adh'
                    ? 'input-penjualan-catatan-adh'
                    : 'input-penjualan-cancel-reason'
                }
                className="dash-input"
                rows={3}
                maxLength={255}
                value={cancelReason}
                disabled={acting}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder={
                  actionTarget.type === 'revise'
                    ? 'Tulis bagian yang perlu direvisi...'
                    : actionTarget.type === 'verifikasi-adh'
                      ? 'Contoh: Berkas SPK, faktur, dan kwitansi sudah lengkap dan sesuai.'
                      : 'Tulis alasan pembatalan...'
                }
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
