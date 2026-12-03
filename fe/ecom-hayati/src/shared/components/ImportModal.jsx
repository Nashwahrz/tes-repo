import { useRef, useState } from 'react';
import Modal from './Modal';
import { Spin } from './Loading';
import Icon from './Icon';
import { errorMessage } from '../../api/shared';
import '../styles/import-modal.css';

const DEFAULT_EXTS = ['xlsx', 'xls'];
const DEFAULT_MAX_BYTES = 2 * 1024 * 1024;

export default function ImportModal({
  title = 'Import Data',
  description,
  allowedExtensions = DEFAULT_EXTS,
  maxSizeBytes = DEFAULT_MAX_BYTES,
  onImport,
  onSuccess,
  onClose,
  templateAction,
}) {
  const [file, setFile] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const fileInputRef = useRef(null);

  const acceptString = allowedExtensions.map((ext) => `.${ext}`).join(',');
  const maxSizeMB = (maxSizeBytes / (1024 * 1024)).toFixed(0);

  const validateAndSetFile = (f) => {
    if (!f) return;
    setError('');
    setResult(null);

    const ext = f.name.split('.').pop()?.toLowerCase() || '';
    if (!allowedExtensions.includes(ext)) {
      setError(`Format berkas tidak valid. Harap gunakan berkas: .${allowedExtensions.join(', .')}`);
      return;
    }

    if (f.size > maxSizeBytes) {
      setError(`Ukuran berkas melebihi batas maksimal ${maxSizeMB}MB.`);
      return;
    }

    setFile(f);
  };

  const handleFileChange = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    validateAndSetFile(f);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!importing) setDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (importing) return;
    const f = e.dataTransfer.files?.[0];
    validateAndSetFile(f);
  };

  const handleProcessImport = async () => {
    if (!file || !onImport) return;
    setImporting(true);
    setError('');
    setResult(null);

    try {
      const res = await onImport(file);
      setResult(res);
      if (onSuccess) onSuccess(res);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setImporting(false);
    }
  };

  const stats = result?.data || result || {};
  const isQueued = Boolean(stats.file_name) && stats.success_count === undefined && stats.ok === undefined;
  const successCount = stats.success_count ?? stats.ok ?? 0;
  const unchangedCount = stats.unchanged_count;
  const createdCount = stats.created_count;
  const updatedCount = stats.updated_count;
  const failedCount = stats.failed_count ?? stats.failed ?? 0;
  const errorList = stats.errors || [];
  const isFailed = !isQueued && failedCount > 0 && successCount === 0;

  return (
    <Modal onClose={importing ? undefined : onClose} dismissOnBackdrop={!importing}>
      <div className="dash-modal-head">
        <h3>{title}</h3>
        {!importing && (
          <button type="button" className="dash-modal-close" onClick={onClose} aria-label="Tutup" title="Tutup">
            <Icon name="close" size={16} strokeWidth={2.2} />
          </button>
        )}
      </div>

      {description && <p className="dash-card-desc import-modal-desc">{description}</p>}

      <input
        type="file"
        ref={fileInputRef}
        style={{ display: 'none' }}
        accept={acceptString}
        onChange={handleFileChange}
      />

      {!result && (
        <div
          className={`import-dropzone${dragOver ? ' is-drag-over' : ''}${importing ? ' is-disabled' : ''}`}
          onClick={() => !importing && fileInputRef.current?.click()}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {file ? (
            <div className="import-dropzone-col">
              <Icon name="file" size={34} strokeWidth={1.8} className="import-dropzone-icon" style={{ color: '#2563eb' }} />
              <strong className="import-dropzone-title">{file.name}</strong>
              <span className="acc-muted import-dropzone-sub">
                {(file.size / 1024).toFixed(1)} KB
              </span>
              <span className="import-dropzone-change">Pilih / seret berkas lain</span>
            </div>
          ) : (
            <div id="upload-dropzone-content" data-testid="upload-dropzone-content" className="import-dropzone-col">
              <Icon name="upload" size={36} strokeWidth={1.8} className="import-dropzone-icon" style={{ color: '#64748b' }} />
              <strong className="import-dropzone-title">Klik atau seret berkas ke sini</strong>
              <div className="acc-muted import-dropzone-sub">
                Mendukung {allowedExtensions.map((x) => `.${x}`).join(', ')} (Maks. {maxSizeMB}MB)
              </div>
            </div>
          )}
        </div>
      )}

      {templateAction && !result && !importing && (
        <div className="import-template-row">
          <button
            type="button"
            className="dash-btn export import-template-btn"
            onClick={templateAction.onDownload}
          >
            <Icon name="download" size={14} style={{ flexShrink: 0 }} />
            <span>{templateAction.label || 'Unduh Template'}</span>
          </button>
        </div>
      )}

      {error && <div className="import-error-box">{error}</div>}

      {result && (
        <div className={`import-result-box${isQueued ? ' is-queued' : isFailed ? ' is-failed' : ''}`}>
          <div className="import-result-title">
            {result.message || (isQueued
              ? 'Menunggu Proses Scheduler'
              : isFailed
                ? 'Impor Gagal'
                : 'Impor Berhasil')}
          </div>
          {isQueued ? (
            <div className="import-result-body">
              <div>• Status: <strong>Dalam antrean scheduler (belum dieksekusi)</strong></div>
              <div>• Berkas: <strong>{stats.file_name}</strong></div>
              <div className="acc-muted import-result-note">
                Data unit motor akan otomatis masuk setelah scheduler memproses berkas dari folder inbox.
              </div>
            </div>
          ) : (
            <div className="import-result-body">
              <div>• Berhasil diproses: <strong>{successCount}</strong></div>
              {unchangedCount !== undefined && <div>• Data tidak berubah: <strong>{unchangedCount}</strong></div>}
              {createdCount !== undefined && <div>• Data baru ditambahkan: <strong>{createdCount}</strong></div>}
              {updatedCount !== undefined && <div>• Data diperbarui: <strong>{updatedCount}</strong></div>}
              <div>• Gagal: <strong>{failedCount}</strong></div>

              {Array.isArray(errorList) && errorList.length > 0 && (
                <div className="import-result-errors">
                  <strong>Catatan Kesalahan:</strong>
                  <ul>
                    {errorList.map((errItem, idx) => (
                      <li key={idx}>{typeof errItem === 'string' ? errItem : JSON.stringify(errItem)}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="dash-modal-actions" style={{ marginTop: 20 }}>
        <button id="btn-close-import-file" data-testid="btn-close-import-file" type="button" className="dash-btn" onClick={onClose} disabled={importing}>
          {result ? 'Tutup' : 'Batal'}
        </button>
        {!result && (
          <button
            type="button"
            id="btn-import-file"
            data-testid="btn-import-file"
            className="dash-btn solid"
            disabled={!file || importing}
            onClick={handleProcessImport}
          >
            {importing ? <Spin /> : 'Proses Import'}
          </button>
        )}
      </div>
    </Modal>
  );
}
