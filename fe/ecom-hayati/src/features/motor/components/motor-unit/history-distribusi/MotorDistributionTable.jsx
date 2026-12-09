import IconButton from '../../../../../shared/components/IconButton';
import Pager from '../../../../../shared/components/Pager';
import { fmtWaktu } from '../../../../../shared/utils/formatDate';
import { isMainDealer } from '../../../utils/formatters';

export default function MotorDistributionTable({
  rows,
  meta,
  canConfirm = false,
  downloadingBatch,
  confirmingBatch,
  onPage,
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
              <th style={{ textAlign: 'center' }}>Jumlah Unit</th>
              <th>Oleh / Waktu</th>
              <th>Catatan</th>
              <th className="col-aksi">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((d, index) => (
              <tr key={d.batch_code || index}>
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
                    d.dealer_name
                  )}
                </td>
                <td style={{ textAlign: 'center' }}>
                  <span className="motor-qty-pill is-warehouse">{d.total_units ?? 0} unit</span>
                </td>
                <td>
                  <div>{d.distributed_by || '-'}</div>
                  <div className="acc-muted motor-subtext motor-nowrap">
                    {fmtWaktu(d.distributed_at)}
                  </div>
                </td>
                <td className="dash-cell-clamp">{d.catatan || '-'}</td>
                <td className="col-aksi">
                  <div className="dash-actions">
                    {canConfirm && !d.confirmed_at && String(d.status || '').toUpperCase() !== 'CONFIRMED' && (
                      <IconButton
                        id={`btn-motor-dist-confirm-${d.batch_code}`}
                        data-testid="button-confirm-distribution"
                        icon="check"
                        label="Konfirmasi Distribusi"
                        tone="success"
                        compact
                        disabled={confirmingBatch === d.batch_code}
                        onClick={() => onConfirm?.(d)}
                      />
                    )}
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
        unit="transaksi"
        onPage={onPage}
      />
    </>
  );
}
