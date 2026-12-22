import { useState } from 'react';
import useDebouncedEffect from '../../../shared/hooks/useDebouncedEffect';
import useAutoRefresh from '../../../shared/hooks/useAutoRefresh';
import { getMotorChangePricesPage, errorMessage } from '../../../api/authServices';
import Toast from '../../../shared/components/Toast';
import Loading from '../../../shared/components/Loading';
import Pager from '../../../shared/components/Pager';
import IconButton from '../../../shared/components/IconButton';
import Icon from '../../../shared/components/Icon';
import NewBadge, { RECENT_ROW_STYLE } from '../../../shared/components/NewBadge';
import MotorPriceChangeModal from '../modals/motor-price-change/MotorPriceChangeModal';
import MotorPriceChangeDetailModal from '../modals/motor-price-change/MotorPriceChangeDetailModal';
import MotorPriceChangeActionModal from '../modals/motor-price-change/MotorPriceChangeActionModal';
import { formatRp } from '../utils/formatters';
import { fmtWaktu } from '../../../shared/utils/formatDate';

const STATUS_CONFIG = {
  PENDING:  { label: 'Menunggu',  variant: 'is-pending' },
  APPROVED: { label: 'Disetujui', variant: 'is-approved' },
  REJECTED: { label: 'Ditolak',   variant: 'is-rejected' },
};

function PriceCell({ lama, baru }) {
  const changed = Number(lama) !== Number(baru);
  return (
    <div className="motor-price-cell">
      <div className="acc-muted">
        Lama:{' '}
        <span className={changed ? 'motor-price-cell-old is-changed' : undefined}>
          {formatRp(lama)}
        </span>
      </div>
      <div>
        Baru:{' '}
        <strong className={changed ? 'motor-price-cell-new is-changed' : undefined}>
          {formatRp(baru)}
        </strong>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  const key = String(status || '').toUpperCase();
  const cfg = STATUS_CONFIG[key] ?? { label: status || '-', variant: 'is-neutral' };
  return <span className={`motor-badge ${cfg.variant}`}>{cfg.label}</span>;
}

const STATUS_OPTIONS = [
  { value: '', label: 'Semua Status' },
  { value: 'PENDING', label: 'Menunggu' },
  { value: 'APPROVED', label: 'Disetujui' },
  { value: 'REJECTED', label: 'Ditolak' },
];

export default function MotorPriceChangeTab({
  can = { view: true, change: false, approve: true },
  pendingCount = 0,
  onUpdated,
}) {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ page: 1, lastPage: 1, total: 0, perPage: 10 });
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [detailRow, setDetailRow] = useState(null);
  const [changeOpen, setChangeOpen] = useState(false);
  const [recentIds, setRecentIds] = useState([]);
  const [actionTarget, setActionTarget] = useState(null);

  const fetchChangePrices = async (
    targetPage = page,
    searchTerm = query,
    statusFilter = status,
    { silent = false } = {},
  ) => {
    if (!silent) setLoading(true);
    try {
      const res = await getMotorChangePricesPage({
        page: targetPage,
        search: searchTerm.trim() || undefined,
        status: statusFilter || undefined,
        per_page: 10,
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
    fetchChangePrices(page, query, status);
  }, [page, query, status]);

  useAutoRefresh(
    () => fetchChangePrices(page, query, status, { silent: true }),
    { enabled: can.view && !(detailRow || changeOpen || actionTarget) },
  );

  if (!can.view) return null;

  return (
    <div>
      <div className="dash-card-head">
        <h3>
          <Icon name="swap" size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Perubahan Harga Motor
        </h3>
        <div className="motor-head-actions">
          <button
            id="btn-motor-price-change-refresh"
            type="button"
            className="dash-btn outline sm"
            disabled={loading}
            onClick={() => fetchChangePrices(page, query, status)}
          >
            Refresh
          </button>
          {can.change && (
            <button
              id="btn-motor-price-change-tab"
              data-testid="button-motor-price-change-tab"
              className="dash-btn amber"
              onClick={() => setChangeOpen(true)}
            >
              <Icon name="swap" size={15} strokeWidth={2.2} style={{ flexShrink: 0 }} />
              <span>Perubahan Harga Motor</span>
            </button>
          )}
        </div>
      </div>
      <p className="dash-card-desc">Daftar pengajuan perubahan harga motor beserta perbandingan harga lama dan baru.</p>

      <div className="motor-toolbar">
        <input
          id="motor-price-change-search"
          data-testid="input-search-motor-price-change"
          className="dash-input dash-input-search"
          style={{ marginBottom: 0, flex: '1 1 260px' }}
          type="search"
          placeholder="Cari kode item, tipe, nama pasar, atau pengaju..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
        />
        <div className="motor-filter-group">
          <select
            id="motor-price-change-status"
            data-testid="select-status-motor-price-change"
            className="dash-select"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          {status && (
            <button
              type="button"
              id="btn-motor-price-change-clear-status"
              data-testid="button-clear-motor-price-change-status"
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
      </div>

      <Toast kind="success" message={success} onClose={() => setSuccess('')} />
      <Toast kind="error" message={error} onClose={() => setError('')} />

      {pendingCount > 0 && (
        <div className="motor-pending-banner" role="status">
          <div className="motor-pending-banner-text">
            <Icon name="clock" size={16} strokeWidth={2.2} style={{ flexShrink: 0 }} />
            <span>
              Ada <strong>{pendingCount}</strong> pengajuan perubahan harga yang masih menunggu persetujuan.
            </span>
          </div>
          {status !== 'PENDING' && (
            <button
              type="button"
              className="dash-btn outline"
              onClick={() => {
                setStatus('PENDING');
                setPage(1);
              }}
            >
              Lihat yang Menunggu
            </button>
          )}
        </div>
      )}

      {loading ? (
        <Loading rows={4} />
      ) : rows.length === 0 ? (
        <p className="dash-empty">
          {query || status ? 'Data pengajuan perubahan harga tidak ditemukan.' : 'Belum ada pengajuan perubahan harga motor.'}
        </p>
      ) : (
        <>
          <div className="dash-table-wrap">
            <table className="dash-table">
              <thead>
                <tr>
                  <th style={{ width: 50, textAlign: 'center' }}>No</th>
                  <th>Motor</th>
                  <th>Produksi</th>
                  <th>Harga Kosong</th>
                  <th>BBN Hitam</th>
                  <th>BBN Merah</th>
                  <th>Pengaju</th>
                  <th>Status</th>
                  <th className="col-aksi">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p, index) => (
                  <tr
                    key={p.id}
                    style={recentIds.includes(p.id) ? RECENT_ROW_STYLE : undefined}
                  >
                    <td style={{ textAlign: 'center' }} className="acc-muted">
                      {((meta.page || 1) - 1) * (meta.perPage || 10) + index + 1}
                    </td>
                    <td>
                      <div>
                        <strong className="dash-cell-name">{p.motor?.market_name || p.item_code}</strong>
                        <NewBadge show={recentIds.includes(p.id)} />
                      </div>
                      <div className="acc-muted motor-subtext">
                        {p.item_code} {p.motor ? `· ${p.motor.type_code} · ${p.motor.color_description}` : ''}
                      </div>
                    </td>
                    <td>{p.tahun_produksi ?? '-'}</td>
                    <td><PriceCell lama={p.harga_kosong_lama} baru={p.harga_kosong_baru} /></td>
                    <td><PriceCell lama={p.bbn_tnkb_hitam_lama} baru={p.bbn_tnkb_hitam_baru} /></td>
                    <td><PriceCell lama={p.bbn_tnkb_merah_lama} baru={p.bbn_tnkb_merah_baru} /></td>
                    <td>
                      <div>{p.requested_by?.name || '-'}</div>
                      <div className="acc-muted motor-subtext motor-nowrap">
                        {fmtWaktu(p.created_at)}
                      </div>
                    </td>
                    <td><StatusBadge status={p.status} /></td>
                    <td className="col-aksi">
                      <div className="dash-actions">
                        {can.approve && String(p.status || '').toUpperCase() === 'PENDING' && (
                          <>
                            <IconButton
                              id={`btn-motor-price-approve-${p.id}`}
                              data-testid="button-approve-motor-price"
                              icon="check"
                              label="Setujui"
                              tone="success"
                              compact
                              onClick={() => setActionTarget({ row: p, action: 'approve' })}
                            />
                            <IconButton
                              id={`btn-motor-price-reject-${p.id}`}
                              data-testid="button-reject-motor-price"
                              icon="close"
                              label="Tolak"
                              tone="reject"
                              compact
                              onClick={() => setActionTarget({ row: p, action: 'reject' })}
                            />
                          </>
                        )}
                        <IconButton
                          id={`btn-motor-price-change-detail-${p.id}`}
                          data-testid="button-detail-motor-price-change"
                          icon="view"
                          label="Detail Perubahan Harga"
                          tone="amber"
                          compact
                          onClick={() => setDetailRow(p)}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pager
            page={meta.page}
            lastPage={meta.lastPage}
            total={meta.total}
            unit="pengajuan"
            onPage={setPage}
          />
        </>
      )}

      {detailRow && (
        <MotorPriceChangeDetailModal
          row={detailRow}
          onClose={() => setDetailRow(null)}
        />
      )}

      {actionTarget && (
        <MotorPriceChangeActionModal
          target={actionTarget}
          onSuccess={(res, row, action) => {
            setRecentIds([row.id]);
            setSuccess(
              res?.message ||
                `Pengajuan perubahan harga ${row.item_code} (${row.tahun_produksi}) berhasil ${action === 'approve' ? 'disetujui' : 'ditolak'}.`,
            );
            fetchChangePrices(page, query, status);
            onUpdated?.();
          }}
          onError={(msg) => setError(msg)}
          onClose={() => setActionTarget(null)}
        />
      )}

      {changeOpen && (
        <MotorPriceChangeModal
          onSuccess={(res) => {
            const updatedItems = res?.updatedItems ?? [];
            const ids = updatedItems.map((item) => item?.id).filter(Boolean);
            const years = updatedItems.map((item) => item?.tahun_produksi).filter(Boolean);
            setRecentIds(ids);
            setSuccess(
              years.length > 0
                ? `Pengajuan perubahan harga ${res.item_code} (${years.join(', ')}) berhasil dikirim.`
                : `Pengajuan perubahan harga ${res.item_code || ''} berhasil dikirim.`,
            );
            setQuery('');
            setStatus('');
            setPage(1);
            fetchChangePrices(1, '', '');
            onUpdated?.();
          }}
          onClose={() => setChangeOpen(false)}
        />
      )}
    </div>
  );
}
