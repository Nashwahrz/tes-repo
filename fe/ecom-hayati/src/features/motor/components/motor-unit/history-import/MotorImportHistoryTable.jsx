import { useState } from 'react';
import IconButton from '../../../../../shared/components/IconButton';
import DetailModal from '../../../../../shared/components/DetailModal';
import Pager from '../../../../../shared/components/Pager';
import { fmtWaktu } from '../../../../../shared/utils/formatDate';

const IMPORT_STATUS_CONFIG = {
  PENDING:   { label: 'Menunggu', variant: 'is-pending' },
  PROCESSED: { label: 'Selesai',  variant: 'is-approved' },
  PARTIAL:   { label: 'Sebagian', variant: 'is-main-dealer' },
  FAILED:    { label: 'Gagal',    variant: 'is-rejected' },
};

export const IMPORT_STATUS_OPTIONS = [
  { value: '', label: 'Semua Status' },
  { value: 'PENDING', label: 'Menunggu' },
  { value: 'PROCESSED', label: 'Selesai' },
  { value: 'PARTIAL', label: 'Sebagian' },
  { value: 'FAILED', label: 'Gagal' },
];

const formatFileSize = (bytes) => {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return '-';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
};

export default function MotorImportHistoryTable({ rows, meta, onPage }) {
  const [detailRow, setDetailRow] = useState(null);

  const uploaderName = (row) => row?.uploaded_by?.name || row?.uploadedBy?.name || '-';
  const statusInfo = (val) => {
    const key = String(val || '').toUpperCase();
    return IMPORT_STATUS_CONFIG[key] ?? { label: val || '-', variant: 'is-neutral' };
  };

  return (
    <>
      <div className="dash-table-wrap">
        <table className="dash-table">
          <thead>
            <tr>
              <th style={{ width: 50, textAlign: 'center' }}>No</th>
              <th>Nama File</th>
              <th style={{ textAlign: 'center' }}>Total Baris</th>
              <th style={{ textAlign: 'center' }}>Berhasil</th>
              <th style={{ textAlign: 'center' }}>Gagal</th>
              <th>Diunggah Oleh</th>
              <th>Status</th>
              <th className="col-aksi">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item, index) => {
              const st = statusInfo(item.status);
              const failed = Number(item.failed_count) || 0;
              return (
                <tr key={item.id}>
                  <td style={{ textAlign: 'center' }} className="acc-muted">
                    {((meta.page || 1) - 1) * (meta.perPage || 10) + index + 1}
                  </td>
                  <td>
                    <strong className="dash-cell-name">{item.original_name || item.file_name || '-'}</strong>
                    <div className="acc-muted motor-subtext">
                      {item.file_extension ? `.${item.file_extension}` : ''}
                      {item.file_size ? ` · ${formatFileSize(item.file_size)}` : ''}
                    </div>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <span className="motor-qty-pill">{item.total_rows ?? '-'}</span>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <span className="motor-qty-pill is-available">{item.success_count ?? 0}</span>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <span className={`motor-qty-pill${failed > 0 ? ' is-process' : ''}`}>{failed}</span>
                  </td>
                  <td>
                    <div>{uploaderName(item)}</div>
                    <div className="acc-muted motor-subtext motor-nowrap">
                      {fmtWaktu(item.created_at)}
                    </div>
                  </td>
                  <td>
                    <span className={`motor-badge ${st.variant}`}>{st.label}</span>
                  </td>
                  <td className="col-aksi">
                    <div className="dash-actions">
                      <IconButton
                        id={`btn-motor-import-detail-${item.id}`}
                        data-testid="button-detail-motor-import"
                        icon="view"
                        label="Detail import"
                        tone="amber"
                        compact
                        onClick={() => setDetailRow(item)}
                      />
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
        unit="file"
        onPage={onPage}
      />

      {detailRow && (
        <DetailModal
          title="Detail Riwayat Import Unit"
          items={[
            ['Nama File Asli', detailRow.original_name || '-'],
            ['Nama File Sistem', detailRow.file_name || '-'],
            ['Ukuran File', formatFileSize(detailRow.file_size)],
            ['Status', statusInfo(detailRow.status).label],
            ['Total Baris', detailRow.total_rows ?? '-'],
            ['Berhasil', detailRow.success_count ?? 0],
            ['Gagal', detailRow.failed_count ?? 0],
            ['Diunggah Oleh', uploaderName(detailRow)],
            ['Waktu Unggah', fmtWaktu(detailRow.created_at)],
            ...(detailRow.processed_at ? [['Waktu Diproses', fmtWaktu(detailRow.processed_at)]] : []),
          ]}
          onClose={() => setDetailRow(null)}
        >
          {Array.isArray(detailRow.errors) && detailRow.errors.length > 0 && (
            <div className="motor-price-detail-section">
              <h4 className="motor-price-detail-title">Daftar Error ({detailRow.errors.length})</h4>
              <div className="motor-alert-error" style={{ maxHeight: 240, overflowY: 'auto' }}>
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {detailRow.errors.map((err, i) => (
                    <li key={i} style={{ marginBottom: 4 }}>
                      {typeof err === 'string' ? err : JSON.stringify(err)}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </DetailModal>
      )}
    </>
  );
}
