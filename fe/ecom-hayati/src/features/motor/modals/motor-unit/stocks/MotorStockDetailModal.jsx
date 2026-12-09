import { useEffect, useState } from 'react';
import { getMotorStock, errorMessage } from '../../../../../api/authServices';
import DetailModal from '../../../../../shared/components/DetailModal';
import Loading from '../../../../../shared/components/Loading';
import { getUnitStatusLabel } from '../../../components/motor-unit/units/MotorUnitStatusBadge';

export default function MotorStockDetailModal({ stock, onFilterUnits, onClose }) {
  const [detail, setDetail] = useState(stock);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!stock?.id) return undefined;
    let active = true;
    setLoading(true);
    setError('');
    getMotorStock(stock.id)
      .then((res) => {
        if (active && res) setDetail(res);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [stock?.id]);

  if (!stock) return null;

  const data = detail || stock;
  const units = Array.isArray(data.units) ? data.units : [];

  return (
    <DetailModal
      title="Detail Stok Motor"
      items={[
        ['Kode Item', data.item_code || '-'],
        ['Nama Pasar', data.motor?.market_name || '-'],
        ['Tipe / Warna', data.motor ? `${data.motor.type_code} · ${data.motor.color_description}` : '-'],
        ['Lokasi', data.dealer?.dealer_name || 'Main Dealer'],
        ['Stok Tersedia', `${data.stok_tersedia ?? 0} unit`],
        ['Dalam Proses', `${data.stok_dalam_proses ?? 0} unit`],
        ['Stok Gudang', `${data.stok_gudang ?? 0} unit`],
        ['Stok Rusak', `${data.stok_rusak ?? 0} unit`],
        ['Terjual', `${data.stok_terjual ?? 0} unit`],
      ]}
      onClose={onClose}
    >
      <div className="motor-price-detail-section">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <h4 className="motor-price-detail-title" style={{ margin: 0 }}>
            Daftar Unit Fisik ({units.length})
          </h4>
          {onFilterUnits && (
            <button
              type="button"
              className="dash-btn outline sm"
              onClick={() => onFilterUnits(data)}
            >
              Lihat di Daftar Unit
            </button>
          )}
        </div>

        {loading ? (
          <Loading rows={3} />
        ) : error ? (
          <p className="motor-alert-error">{error}</p>
        ) : units.length === 0 ? (
          <p className="dash-empty">Belum ada unit fisik pada baris stok ini.</p>
        ) : (
          <div className="dash-table-wrap">
            <table className="dash-table">
              <thead>
                <tr>
                  <th style={{ width: 44, textAlign: 'center' }}>No</th>
                  <th>No. Rangka</th>
                  <th>No. Mesin</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {units.map((u, idx) => (
                  <tr key={u.id}>
                    <td style={{ textAlign: 'center' }} className="acc-muted">{idx + 1}</td>
                    <td><strong className="dash-cell-name">{u.nomor_rangka}</strong></td>
                    <td className="acc-muted">{u.nomor_mesin}</td>
                    <td>{getUnitStatusLabel(u.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DetailModal>
  );
}
