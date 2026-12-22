// src/features/dealer/components/DealerPanel.jsx

// UI CRUD dealer, terhubung ke API /dealers.
import { lazy, Suspense, useEffect, useState } from 'react';
import Toast from '../../../shared/components/Toast';
import Modal from '../../../shared/components/Modal';
import MapView from '../../../shared/map/MapView'; // peta hanya-baca bergaya Google Maps di detail dealer
import { Spin } from '../../../shared/components/Loading';
import IconButton from '../../../shared/components/IconButton';
import ConfirmModal from '../../../shared/components/ConfirmModal';
import { googleMapsUrl } from '../../../shared/utils/maps';
import { getDealer, createDealer, updateDealer, deleteDealer, errorMessage } from '../../../api/authServices';

// Leaflet (JS + CSS) hanya dimuat saat form dealer dibuka
const MapPicker = lazy(() => import('../../../shared/map/MapPicker'));


const EMPTY = { name: '', alamat: '', latitude: '', longitude: '' };

// Validasi mengikuti be/app/Http/Requests/DealerRequest.php
function validate(form, others) {
  const errors = {};
  const name = form.name.trim();
  if (!name) errors.name = 'Nama dealer wajib diisi.';
  else if (name.length > 255) errors.name = 'Nama dealer tidak boleh lebih dari 255 karakter.';
  else if (others.some((d) => d.dealer_name.toLowerCase() === name.toLowerCase())) errors.name = 'Nama dealer sudah terdaftar.';

  if (!form.alamat.trim()) errors.alamat = 'Alamat wajib diisi.';

  const lat = Number(form.latitude);
  if (form.latitude === '') errors.latitude = 'Latitude wajib diisi.';
  else if (Number.isNaN(lat)) errors.latitude = 'Latitude harus berupa angka.';
  else if (lat < -90 || lat > 90) errors.latitude = 'Latitude harus bernilai antara -90 dan 90.';

  const lng = Number(form.longitude);
  if (form.longitude === '') errors.longitude = 'Longitude wajib diisi.';
  else if (Number.isNaN(lng)) errors.longitude = 'Longitude harus berupa angka.';
  else if (lng < -180 || lng > 180) errors.longitude = 'Longitude harus bernilai antara -180 dan 180.';

  return errors;
}

// dealers & onDealersChange dikelola DashboardPage; can = permission dealers.* milik user
function DealerPanel({ dealers: rows, onDealersChange, can, scopeNote }) {
  const [editing, setEditing] = useState(null); // null | 'new' | dealer
  const [form, setForm] = useState(EMPTY);
  const [touched, setTouched] = useState({});
  const [toDelete, setToDelete] = useState(null);
  const [query, setQuery] = useState('');
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmSave, setConfirmSave] = useState(false);
  const [detailRow, setDetailRow] = useState(null);
  const [detailFresh, setDetailFresh] = useState(null);
  const detail = detailRow ? { ...(rows.find((d) => d.id === detailRow.id) ?? detailRow), ...(detailFresh?.id === detailRow.id ? detailFresh : {}) } : null;
  const detailId = detailRow?.id;

  // Segarkan detail dari BE; gagal = pakai data daftar
  useEffect(() => {
    if (!detailId) return undefined;
    let active = true;
    getDealer(detailId).then((d) => active && setDetailFresh(d)).catch(() => {});
    return () => { active = false; setDetailFresh(null); };
  }, [detailId]);

  const [copied, setCopied] = useState(false);
  const hasCoord = (d) => d.latitude != null && d.longitude != null && d.latitude !== '' && d.longitude !== '';
  const copyCoord = () => {
    navigator.clipboard?.writeText(`${detail.latitude}, ${detail.longitude}`).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }).catch(() => {});
  };

  const isNew = editing === 'new';
  const others = rows.filter((d) => d.id !== editing?.id);
  const errors = editing ? validate(form, others) : {};
  const hasError = Object.keys(errors).length > 0;

  const q = query.trim().toLowerCase();
  const visible = q ? rows.filter((d) => `${d.dealer_name} ${d.address}`.toLowerCase().includes(q)) : rows;

  const openForm = (dealer) => {
    setSuccess('');
    setError('');
    setTouched({});
    setForm(dealer === 'new' ? EMPTY : {
      name: dealer.dealer_name,
      alamat: dealer.address,
      latitude: String(dealer.latitude),
      longitude: String(dealer.longitude),
    });
    setEditing(dealer);
  };

  const closeForm = () => setEditing(null);

  const handlePick = (lat, lng) => {
    setForm((f) => ({ ...f, latitude: String(lat), longitude: String(lng) }));
    setTouched((t) => ({ ...t, latitude: true, longitude: true }));
  };

  const setField = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setTouched((t) => ({ ...t, [key]: true }));
  };

  // Submit form hanya memvalidasi lalu meminta konfirmasi; penyimpanan ada di handleSave
  const handleSubmit = (e) => {
    e.preventDefault();
    setTouched({ name: true, alamat: true, latitude: true, longitude: true });
    if (hasError) {
      // Pesan kesalahan tiap kolom ada di dalam form; bawa kolom pertama yang salah ke layar
      const first = ['name', 'alamat', 'latitude', 'longitude'].find((k) => errors[k]);
      document.getElementById(`dealer-${first}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    setConfirmSave(true);
  };

  const handleSave = async () => {
    setConfirmSave(false);

    const data = {
      dealer_name: form.name.trim(),
      address: form.alamat.trim(),
      latitude: form.latitude,
      longitude: form.longitude,
    };

    setSaving(true);
    setError('');
    try {
      if (isNew) {
        const res = await createDealer(data);
        onDealersChange((list) => [...list, res.data]);
        setSuccess(`Dealer ${data.dealer_name} ditambahkan.`);
      } else {
        const res = await updateDealer(editing.id, data);
        onDealersChange((list) => list.map((d) => (d.id === editing.id ? res.data : d)));
        setSuccess(`Dealer ${data.dealer_name} diperbarui.`);
      }
      closeForm();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    setError('');
    try {
      await deleteDealer(toDelete.id);
      onDealersChange((list) => list.filter((d) => d.id !== toDelete.id));
      setSuccess(`Dealer ${toDelete.dealer_name} dihapus.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
      setToDelete(null);
    }
  };

  const field = (key, label, props = {}) => {
    const cls = `dash-input${touched[key] && errors[key] ? ' invalid' : ''}`;
    return (
      <div className="dash-form-group">
        <label htmlFor={`dealer-${key}`}>{label}</label>
        {props.textarea ? (
          <textarea id={`dealer-${key}`} className={cls} rows={3} value={form[key]} onChange={setField(key)} placeholder={props.placeholder} />
        ) : (
          <input id={`dealer-${key}`} className={cls} value={form[key]} onChange={setField(key)} placeholder={props.placeholder} inputMode={props.numeric ? 'decimal' : undefined} />
        )}
        {touched[key] && errors[key] && <p className="dash-field-error">{errors[key]}</p>}
      </div>
    );
  };

  return (
    <div>
      <div className="dash-card-head">
        <h3>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l1-5h16l1 5" /><path d="M4 9v11h16V9" /><path d="M9 20v-6h6v6" /></svg>
          Data Dealer
        </h3>
        {can.tambah && <button id="btn-dealer-add" className="dash-btn solid" onClick={() => openForm('new')}>+ Tambah Dealer</button>}
      </div>
      <p className="dash-card-desc">Kelola dealer: nama, alamat, dan koordinat lokasi. {scopeNote}</p>

      <input id="dealer-search"
        className="dash-input dash-input-search"
        type="search"
        placeholder="Cari nama atau alamat dealer..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      <Toast kind="success" message={success} onClose={() => setSuccess('')} />
      <Toast kind="error" message={error} onClose={() => setError('')} />

      {visible.length === 0 ? (
        <p className="dash-empty">{q ? 'Dealer tidak ditemukan.' : 'Belum ada data dealer.'}</p>
      ) : (
        <div className="dash-table-wrap">
          <table className="dash-table">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Alamat</th>
                <th>Koordinat</th>
                <th className="col-aksi">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((d) => (
                <tr key={d.id}>
                  <td><strong className="dash-cell-name">{d.dealer_name}</strong></td>
                  <td><span className="dash-cell-clamp" title={d.address}>{d.address}</span></td>
                  <td className="acc-muted">{d.latitude}, {d.longitude}</td>
                  <td className="col-aksi">
                    <div className="dash-actions">
                      <IconButton id={`btn-dealer-detail-${d.id}`} icon="view" label="Detail" onClick={() => setDetailRow(d)} />
                      {can.ubah && <IconButton id={`btn-dealer-edit-${d.id}`} icon="edit" label="Ubah" onClick={() => openForm(d)} />}
                      {can.hapus && <IconButton id={`btn-dealer-delete-${d.id}`} icon="delete" label="Hapus" tone="danger" onClick={() => setToDelete(d)} />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {detail && (
        <Modal className="dealer-detail-modal" onClose={() => setDetailRow(null)} dismissOnBackdrop>
          <div className="dash-modal-head">
            <h3>Detail Dealer</h3>
            <button id="btn-dealer-detail-close" type="button" className="dash-modal-close" onClick={() => setDetailRow(null)} aria-label="Tutup" title="Tutup">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>

          <div className="dealer-hero">
            <span className="dealer-hero-icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l1-5h16l1 5" /><path d="M4 9v11h16V9" /><path d="M9 20v-6h6v6" /></svg>
            </span>
            <div>
              <strong className="dealer-hero-name">{detail.dealer_name || '-'}</strong>
              <p className="dealer-hero-addr">{detail.address || '-'}</p>
            </div>
          </div>

          <MapView latitude={detail.latitude} longitude={detail.longitude} label={detail.dealer_name} />

          {hasCoord(detail) && (
            <>
              <div className="dealer-coords">
                <div><span>Latitude</span><strong>{detail.latitude}</strong></div>
                <div><span>Longitude</span><strong>{detail.longitude}</strong></div>
              </div>
              <div className="dealer-detail-actions">
                <button id="btn-dealer-copy-coord" type="button" className="dash-btn outline" onClick={copyCoord}>{copied ? 'Tersalin ✓' : 'Salin koordinat'}</button>
                <a id="btn-dealer-open-maps" className="dash-btn solid" href={googleMapsUrl(detail.latitude, detail.longitude)} target="_blank" rel="noreferrer">Buka di Google Maps</a>
              </div>
            </>
          )}
        </Modal>
      )}

      {editing && (
        <Modal as="form" onClose={closeForm} onSubmit={handleSubmit} noValidate>
          <h3>{isNew ? 'Tambah Dealer' : 'Ubah Dealer'}</h3>
          {field('name', 'Nama Dealer', { placeholder: 'Contoh: Hayati Motor Pusat' })}
          {field('alamat', 'Alamat', { textarea: true, placeholder: 'Alamat lengkap dealer' })}
          <div className="dash-form-group">
            <label>Lokasi di Peta</label>
            <Suspense fallback={<div className="dash-map" />}>
              <MapPicker latitude={form.latitude} longitude={form.longitude} onPick={handlePick} />
            </Suspense>
            <p className="dash-map-hint">Cari alamat, klik peta, atau geser marker untuk menentukan titik lokasi dealer.</p>
          </div>
          <div className="dash-form-row">
            {field('latitude', 'Latitude', { numeric: true, placeholder: '-6.2088' })}
            {field('longitude', 'Longitude', { numeric: true, placeholder: '106.8456' })}
          </div>
          <div className="dash-modal-actions">
            <button id="btn-dealer-cancel" type="button" className="dash-btn outline" onClick={closeForm}>Batal</button>
            <button id="btn-dealer-save" type="submit" className="dash-btn solid" disabled={saving}>{saving ? <><Spin />Menyimpan...</> : 'Simpan'}</button>
          </div>
        </Modal>
      )}

      {confirmSave && (
        <ConfirmModal
          title={isNew ? 'Tambah Dealer' : 'Simpan Perubahan'}
          confirmLabel={isNew ? 'Ya, Tambah' : 'Ya, Simpan'}
          onConfirm={handleSave}
          onCancel={() => setConfirmSave(false)}
        >
          <p className="dash-card-desc">
            Yakin ingin {isNew ? 'menambahkan dealer' : 'menyimpan perubahan dealer'} <strong>{form.name.trim()}</strong>?
          </p>
        </ConfirmModal>
      )}

      {toDelete && (
        <ConfirmModal title="Hapus Dealer" confirmLabel="Ya, Hapus" busy={saving} onConfirm={handleDelete} onCancel={() => setToDelete(null)}>
          <p className="dash-card-desc">Yakin ingin menghapus <strong>{toDelete.dealer_name}</strong>? Tindakan ini tidak dapat dibatalkan.</p>
        </ConfirmModal>
      )}
    </div>
  );
}

export default DealerPanel;
