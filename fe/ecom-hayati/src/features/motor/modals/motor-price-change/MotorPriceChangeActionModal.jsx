import { useState } from 'react';
import {
  ApproveMotorPriceNew,
  RejectMotorPriceNew,
  errorMessage,
} from '../../../../api/authServices';
import Modal from '../../../../shared/components/Modal';
import Icon from '../../../../shared/components/Icon';
import { Spin } from '../../../../shared/components/Loading';


export default function MotorPriceChangeActionModal({ target, onSuccess, onError, onClose }) {
  const [note, setNote] = useState('');
  const [acting, setActing] = useState(false);

  if (!target) return null;

  const { row, action } = target;
  const isApprove = action === 'approve';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setActing(true);
    try {
      const payload = note.trim() ? { catatan: note.trim() } : {};
      const res = isApprove
        ? await ApproveMotorPriceNew(row.id, payload)
        : await RejectMotorPriceNew(row.id, payload);
      onSuccess?.(res, row, action);
      onClose?.();
    } catch (err) {
      onError?.(errorMessage(err));
      onClose?.();
    } finally {
      setActing(false);
    }
  };

  return (
    <Modal onClose={acting ? undefined : onClose} dismissOnBackdrop={!acting}>
      <div className="dash-modal-head">
        <h3>{isApprove ? 'Setujui Perubahan Harga' : 'Tolak Perubahan Harga'}</h3>
        {!acting && (
          <button
            type="button"
            data-testid="btn-motor-price-action-close"
            className="dash-modal-close"
            onClick={onClose}
            aria-label="Tutup"
            title="Tutup"
          >
            <Icon name="close" size={16} strokeWidth={2.2} />
          </button>
        )}
      </div>

      <p className="dash-card-desc" style={{ marginTop: 8 }}>
        {isApprove
          ? 'Yakin ingin menyetujui pengajuan perubahan harga untuk '
          : 'Yakin ingin menolak pengajuan perubahan harga untuk '}
        <strong>
          {row.motor?.market_name || row.item_code} ({row.item_code} · {row.tahun_produksi})
        </strong>
        ?
      </p>

      <form onSubmit={handleSubmit} style={{ marginTop: 12 }}>
        <div className="dash-field">
          <label htmlFor="motor-price-action-note">Catatan (Opsional)</label>
          <textarea
            id="motor-price-action-note"
            data-testid="input-motor-price-action-note"
            className="dash-input"
            rows={3}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              isApprove
                ? 'Catatan persetujuan (opsional)...'
                : 'Alasan penolakan (opsional)...'
            }
          />
        </div>

        <div className="dash-modal-actions" style={{ marginTop: 18 }}>
          <button
            type="button"
            data-testid="btn-motor-price-action-cancel"
            className="dash-btn outline"
            onClick={onClose}
            disabled={acting}
          >
            Batal
          </button>
          <button
            type="submit"
            data-testid="btn-motor-price-action-submit"
            className={`dash-btn ${isApprove ? 'ok' : 'solid'}`}
            disabled={acting}
          >
            {acting ? <Spin /> : (isApprove ? 'Ya, Setujui' : 'Ya, Tolak')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
