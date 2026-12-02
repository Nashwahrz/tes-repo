import { useState } from 'react';
import { distributeMotorUnits, errorMessage } from '../../../api/authServices';
import Modal from '../../../shared/components/Modal';
import { Spin } from '../../../shared/components/Loading';
import MotorUnitMultiSelect from '../components/MotorUnitMultiSelect';
import DealerSelect from '../components/DealerSelect';

export default function MotorUnitDistributeModal({ dealers = [], onSuccess, onClose }) {
  const [selectedUnits, setSelectedUnits] = useState([]);
  const [dealerId, setDealerId] = useState('');
  const [catatan, setCatatan] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (selectedUnits.length === 0) {
      setFormError('Pilih minimal satu unit motor Main Dealer untuk didistribusikan.');
      return;
    }
    if (!dealerId) {
      setFormError('Dealer tujuan wajib dipilih.');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      const payload = {
        unit_ids: selectedUnits.map((u) => u.id),
        dealer_id: Number(dealerId),
        ...(catatan.trim() ? { catatan: catatan.trim() } : {}),
      };
      const res = await distributeMotorUnits(payload);
      onSuccess?.(res);
      onClose?.();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal onClose={saving ? undefined : onClose} dismissOnBackdrop={!saving}>
      <div className="dash-modal-head">
        <h3>Distribusi Unit Motor</h3>
        {!saving && (
          <button
            type="button"
            data-testid="btn-motor-unit-distribute-close"
            className="dash-modal-close"
            onClick={onClose}
            aria-label="Tutup"
            title="Tutup"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        )}
      </div>

      <p className="dash-card-desc" style={{ marginTop: 6 }}>
        Pilih unit yang masih di <strong>Main Dealer</strong> (status Tersedia), lalu pilih dealer tujuan.
      </p>

      {formError && (
        <div style={{ padding: '10px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6, color: '#dc2626', fontSize: '0.9em', margin: '10px 0' }}>
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ marginTop: 10 }}>
        <MotorUnitMultiSelect
          id="distribute-units"
          value={selectedUnits}
          onChange={(units) => {
            setSelectedUnits(units);
            setFormError('');
          }}
          onError={setFormError}
        />

        <DealerSelect
          id="distribute-dealer-id"
          label="Dealer Tujuan"
          value={dealerId}
          dealers={dealers}
          onChange={(id) => {
            setDealerId(id);
            setFormError('');
          }}
          onError={setFormError}
        />

        <div className="dash-field">
          <label htmlFor="distribute-catatan">Catatan Distribusi (Opsional)</label>
          <textarea
            id="distribute-catatan"
            data-testid="input-distribute-catatan"
            className="dash-input"
            rows={2}
            maxLength={255}
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            placeholder="Contoh: Pengiriman batch pagi ke dealer..."
          />
        </div>

        <div className="dash-modal-actions" style={{ marginTop: 18 }}>
          <button
            type="button"
            data-testid="btn-motor-unit-distribute-cancel"
            className="dash-btn outline"
            onClick={onClose}
            disabled={saving}
          >
            Batal
          </button>
          <button
            type="submit"
            data-testid="btn-motor-unit-distribute-submit"
            className="dash-btn solid"
            disabled={saving || selectedUnits.length === 0 || !dealerId}
          >
            {saving ? <Spin /> : `Distribusikan (${selectedUnits.length})`}
          </button>
        </div>
      </form>
    </Modal>
  );
}
