import IconButton from '../../../../../shared/components/IconButton';
import Pager from '../../../../../shared/components/Pager';
import { fmtWaktu } from '../../../../../shared/utils/formatDate';
import { isMainDealer } from '../../../utils/formatters';

export function getDistributionStatusStyle(d) {
  const status = String(d?.status || '').toUpperCase();
  const pending = Number(d?.pending_confirm_count) || 0;
  const confirmed = Number(d?.confirmed_count) || 0;
  const returned = Number(d?.returned_count) || 0;

  if ((status === 'SUDAH_SAMPAI' || status === 'CONFIRMED') && pending === 0) {
    return { bg: '#ecfdf3', color: '#067647', border: '#abefc6' };
  }
  if (returned > 0 && confirmed === 0 && pending === 0) {
    return { bg: '#fef3f2', color: '#b42318', border: '#fecdca' };
  }
  if (pending > 0 || status === 'DALAM_PENGIRIMAN' || status === 'IN_TRANSIT' || status === 'PENDING') {
    return { bg: '#eff8ff', color: '#175cd3', border: '#b2ddff' };
  }
  return { bg: '#f1f5f9', color: '#334155', border: '#e2e8f0' };
}

function canConfirmRow(d) {
  if (typeof d.pending_confirm_count === 'number') {
    return d.pending_confirm_count > 0;
  }
  const status = String(d.status || '').toUpperCase();
  return !d.confirmed_at && status !== 'SUDAH_SAMPAI' && status !== 'CONFIRMED';
}

export default function MotorDistributionTable({
  rows,
  meta,
  canConfirm = false,
  canDownloadPdf = true,
  downloadingBatch,
  confirmingBatch,
  onPage,
  onDetail,
  onDownloadPdf,
  onConfirm,
}) {
  return (
    <>
      <div className="dash-table-wrap">
        <table className="dash-table">
          <thead>
            <tr>
              <th style={{ width: 50, textAlign: 'center' }}>No</th>
              <th>Kode Batch</th>
              <th>Dealer Tujuan</th>
              <th style={{ textAlign: 'center' }}>Total Unit</th>
              <th>Status</th>
              <th>Waktu Distribusi</th>
              <th className="col-aksi">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((d, index) => {
              const st = getDistributionStatusStyle(d);
              const showConfirm = canConfirm && canConfirmRow(d);

              return (
                <tr key={d.id ?? d.batch_code ?? index}>
                  <td style={{ textAlign: 'center' }} className="acc-muted">
                    {((meta.page || 1) - 1) * (meta.perPage || 10) + index + 1}
                  </td>
                  <td>
                    <strong className="dash-cell-name">{d.batch_code || '-'}</strong>
                  </td>
                  <td>
                    {isMainDealer({ dealer_name: d.dealer_name }) ? (
                      <span className="motor-badge is-main-dealer">Main Dealer</span>
                    ) : (
                      d.dealer_name || '-'
                    )}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <span className="motor-qty-pill is-warehouse">{d.total_units ?? 0} unit</span>
                  </td>
                  <td>
                    <span
                      className="motor-badge"
                      style={{
                        background: st.bg,
                        color: st.color,
                        border: `1px solid ${st.border}`,
                      }}
                    >
                      {d.status_label || d.status || '-'}
                    </span>
                  </td>
                  <td className="motor-nowrap">{fmtWaktu(d.distributed_at)}</td>
                  <td className="col-aksi">
                    <div className="dash-actions" style={{ justifyContent: 'flex-start' }}>
                      <IconButton
                        id={`btn-motor-dist-detail-${d.batch_code}`}
                        data-testid="button-detail-distribution"
                        icon="view"
                        label="Detail Distribusi"
                        tone="amber"
                        compact
                        onClick={() => onDetail?.(d)}
                      />
                      {canDownloadPdf && (
                        <IconButton
                          id={`btn-motor-dist-pdf-${d.batch_code}`}
                          data-testid="button-download-distribution-pdf"
                          icon="download"
                          label="Unduh PDF Distribusi"
                          tone="info"
                          compact
                          disabled={downloadingBatch === d.batch_code}
                          onClick={() => onDownloadPdf?.(d)}
                        />
                      )}
                      {showConfirm && (
                        <IconButton
                          id={`btn-motor-dist-confirm-${d.batch_code}`}
                          data-testid="button-confirm-distribution"
                          icon="receive"
                          label="Terima & Cek Unit"
                          tone="success"
                          compact
                          disabled={confirmingBatch === d.batch_code}
                          onClick={() => onConfirm?.(d)}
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

      <Pager
        page={meta.page}
        lastPage={meta.lastPage}
        total={meta.total}
        unit="transaksi"
        onPage={onPage}
      />
    </>
  );
}
