import IconButton from '../../../../../shared/components/IconButton';
import NewBadge, { RECENT_ROW_STYLE } from '../../../../../shared/components/NewBadge';
import Pager from '../../../../../shared/components/Pager';
import { formatRp, isMainDealer } from '../../../utils/formatters';
import MotorUnitStatusBadge from './MotorUnitStatusBadge';


export default function MotorUnitTable({
  rows,
  meta,
  showDealer = true,
  recentIds = [],
  tglSort = '',
  onToggleTglSort,
  onPage,
  onSelectDetail,
}) {
  const sortIndicator = tglSort === 'asc' ? '↑' : tglSort === 'desc' ? '↓' : '⇅';
  return (
    <>
      <div className="dash-table-wrap">
        <table className="dash-table">
          <thead>
            <tr>
              <th style={{ width: 50, textAlign: 'center' }}>No</th>
              <th>Motor</th>
              <th>No. Rangka / Mesin</th>
              {showDealer && <th>Dealer</th>}
              <th>Harga Dasar</th>
              <th>
                <button
                  type="button"
                  data-testid="btn-sort-tgl-surat-jalan"
                  onClick={onToggleTglSort}
                  title="Urutkan Tanggal Surat Jalan (Terbaru / Terlama)"
                  style={{
                    border: 'none',
                    background: 'transparent',
                    padding: 0,
                    font: 'inherit',
                    fontWeight: 'inherit',
                    color: tglSort ? 'var(--accent)' : 'inherit',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <span>Tanggal Surat Jalan</span>
                  <span aria-hidden="true" style={{ fontSize: 11 }}>{sortIndicator}</span>
                </button>
              </th>
              <th>Status</th>
              <th className="col-aksi">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u, index) => {
              const priceObj = u.motor_price ?? u.motor_prices?.[0];
              return (
                <tr
                  key={u.id}
                  style={recentIds.includes(u.id) ? RECENT_ROW_STYLE : undefined}
                >
                  <td style={{ textAlign: 'center' }} className="acc-muted">
                    {((meta.page || 1) - 1) * (meta.perPage || 10) + index + 1}
                  </td>
                  <td>
                    <div>
                      <strong>{u.motor?.market_name || u.item_code}</strong>
                      <NewBadge show={recentIds.includes(u.id)} />
                    </div>
                    <div className="acc-muted motor-subtext">
                      {u.motor ? `${u.motor.type_code} · ${u.motor.color_description}` : u.item_code}
                    </div>
                  </td>
                  <td>
                    <strong className="dash-cell-name">{u.nomor_rangka}</strong>
                    <div className="acc-muted motor-subtext">Mesin: {u.nomor_mesin}</div>
                  </td>
                  {showDealer && (
                    <td>
                      {isMainDealer(u.dealer) ? (
                        <span className="motor-badge is-main-dealer">
                          Main Dealer
                        </span>
                      ) : (
                        u.dealer?.dealer_name || '-'
                      )}
                    </td>
                  )}
                  <td className="motor-nowrap">
                    {priceObj?.harga_kosong != null ? formatRp(priceObj.harga_kosong) : '-'}
                  </td>
                  <td>{u.tgl_surat_jalan ?? '-'}</td>
                  <td><MotorUnitStatusBadge status={u.status} /></td>
                  <td className="col-aksi">
                    <div className="dash-actions">
                      <IconButton
                        id={`btn-motor-unit-detail-${u.id}`}
                        data-testid="button-detail-motor-unit"
                        icon="view"
                        label="Detail Unit"
                        tone="amber"
                        compact
                        onClick={() => onSelectDetail(u)}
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
        unit="unit"
        onPage={onPage}
      />
    </>
  );
}
