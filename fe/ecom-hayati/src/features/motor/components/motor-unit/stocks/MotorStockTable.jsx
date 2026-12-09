import IconButton from '../../../../../shared/components/IconButton';
import Pager from '../../../../../shared/components/Pager';
import { isMainDealer } from '../../../utils/formatters';
import MotorStockSummary from '../MotorStockSummary';

export default function MotorStockTable({ rows, meta, totals, onPage, onSelectDetail }) {
  return (
    <>
      <MotorStockSummary totals={totals} />

      <div className="dash-table-wrap">
        <table className="dash-table">
          <thead>
            <tr>
              <th style={{ width: 50, textAlign: 'center' }}>No</th>
              <th>Motor</th>
              <th>Dealer</th>
              <th style={{ textAlign: 'center' }}>Tersedia</th>
              <th style={{ textAlign: 'center' }}>Dalam Proses</th>
              <th style={{ textAlign: 'center' }}>Stok Gudang</th>
              <th style={{ textAlign: 'center' }}>Stok Rusak</th>
              <th style={{ textAlign: 'center' }}>Terjual</th>
              <th className="col-aksi">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s, index) => (
              <tr key={s.id}>
                <td style={{ textAlign: 'center' }} className="acc-muted">
                  {((meta.page || 1) - 1) * (meta.perPage || 10) + index + 1}
                </td>
                <td>
                  <div>
                    <strong>{s.motor?.market_name || s.item_code}</strong>
                  </div>
                  <div className="acc-muted motor-subtext">
                    {s.item_code} {s.motor ? `· ${s.motor.type_code} · ${s.motor.color_description}` : ''}
                  </div>
                </td>
                <td>
                  {isMainDealer(s.dealer) ? (
                    <span className="motor-badge is-main-dealer">
                      Main Dealer
                    </span>
                  ) : (
                    s.dealer.dealer_name
                  )}
                </td>
                <td style={{ textAlign: 'center' }}>
                  <span className="motor-qty-pill is-available">{s.stok_tersedia ?? 0}</span>
                </td>
                <td style={{ textAlign: 'center' }}>
                  <span className="motor-qty-pill is-process">{s.stok_dalam_proses ?? 0}</span>
                </td>
                <td style={{ textAlign: 'center' }}>
                  <span className="motor-qty-pill is-warehouse">{s.stok_gudang ?? 0}</span>
                </td>
                <td style={{ textAlign: 'center' }}>
                  <span className="motor-qty-pill is-damaged">{s.stok_rusak ?? 0}</span>
                </td>
                <td style={{ textAlign: 'center' }}>
                  <span className="motor-qty-pill">{s.stok_terjual ?? 0}</span>
                </td>
                <td className="col-aksi">
                  <div className="dash-actions">
                    <IconButton
                      id={`btn-motor-stock-detail-${s.id}`}
                      data-testid="button-detail-motor-stock"
                      icon="view"
                      label="Detail Stok"
                      tone="amber"
                      compact
                      onClick={() => onSelectDetail(s)}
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
        unit="stok"
        onPage={onPage}
      />
    </>
  );
}
