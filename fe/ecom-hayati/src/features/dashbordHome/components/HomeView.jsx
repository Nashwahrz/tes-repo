import { useMemo, useState } from 'react';
import Icon from '../../../shared/components/Icon';
import Loading from '../../../shared/components/Loading';
import ServerClock from '../../dashboard/components/ServerClock';
import SessionTimer from '../../dashboard/components/SessionTimer';
import DashboardWidgets from './DashboardWidgets';
import { useDashboardWidgets } from '../hooks/useDashboardWidgets';
import { isMainDealer } from '../../motor/utils/formatters';
import { MENU_ICONS } from '../../dashboard/utils/navConfig';
import {
  MENU_ACC,
  MENU_DEALER,
  MENU_KONSUMEN,
  MENU_PATHS,
} from '../../dashboard/utils/menuPaths';

const KONSUMEN_STATUS = { pending: 'Menunggu', diterima: 'Diterima', ditolak: 'Ditolak' };

function HomeView({
  name,
  today,
  scopeNote,
  can,
  active = true,
  stats,
  pending,
  dealers,
  recentKonsumen,
  menus,
  onSelect,
}) {
  const { can: hasPerm, canDealer, canUsers, canAcc, canActivate, canKonsumen } = can;
  const [dealerId, setDealerId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [trenFilters, setTrenFilters] = useState({
    periode: 'harian',
    market_name: '',
    warna: '',
    tanggal_dari: '',
    tanggal_sampai: '',
  });
  const [stokBatas, setStokBatas] = useState(3);

  const filters = useMemo(
    () => ({
      fk_dealer: dealerId || undefined,
      tanggal_dari: dateFrom || undefined,
      tanggal_sampai: dateTo || undefined,
    }),
    [dealerId, dateFrom, dateTo],
  );

  const {
    widgets,
    loading: widgetsLoading,
    hasAnyWidget,
    canWidget,
    refresh: refreshWidgets,
  } = useDashboardWidgets({
    can: hasPerm,
    filters,
    trenFilters,
    stokBatas,
    enabled: active,
  });

  const canFilterDealer = dealers.length > 1;
  const sortedDealers = [
    ...dealers.filter((d) => isMainDealer(d)),
    ...dealers.filter((d) => !isMainDealer(d)),
  ];
  const hasFilter = Boolean(dealerId || dateFrom || dateTo);

  return (
    <>
      <section className="dash-welcome">
        <div className="dash-welcome-text">
          <small>{today}</small>
          <small className="dash-server-time"><ServerClock /></small>
          <small className="dash-server-time"><SessionTimer /></small>
          <h1>Halo, {name}</h1>
          <p>
            {canDealer || canUsers
              ? `Pantau ${[canDealer && 'jaringan dealer motor', canUsers && 'status akun pengguna'].filter(Boolean).join(' dan ')} dalam satu tampilan.`
              : 'Pilih menu di samping untuk mulai bekerja.'}{' '}
            {scopeNote}
          </p>
        </div>
      </section>

      {hasAnyWidget && (
        <>
          <div className="dash-card dash-filter-card">
            <div className="dash-filter-head">
              <h3><Icon name="grid" size={16} /> Filter Ringkasan Dashboard</h3>
              <button
                id="btn-dashboard-refresh"
                data-testid="button-dashboard-refresh"
                type="button"
                className="dash-btn outline sm"
                disabled={widgetsLoading}
                onClick={refreshWidgets}
              >
                Refresh
              </button>
            </div>
            <div className="dash-toolbar">
              {canFilterDealer && (
                <select
                  id="dashboard-filter-dealer"
                  className="dash-input dash-select-filter"
                  value={dealerId}
                  aria-label="Filter dealer"
                  onChange={(e) => setDealerId(e.target.value)}
                >
                  <option value="">Semua Dealer</option>
                  {sortedDealers.map((d) => (
                    <option key={d.id} value={d.id}>{d.dealer_name}</option>
                  ))}
                </select>
              )}
              <input
                id="dashboard-date-from"
                type="date"
                className="dash-input dash-select-filter"
                value={dateFrom}
                max={dateTo || undefined}
                aria-label="Dari tanggal"
                onChange={(e) => setDateFrom(e.target.value)}
              />
              <input
                id="dashboard-date-to"
                type="date"
                className="dash-input dash-select-filter"
                value={dateTo}
                min={dateFrom || undefined}
                aria-label="Sampai tanggal"
                onChange={(e) => setDateTo(e.target.value)}
              />
              {hasFilter && (
                <button
                  id="btn-dashboard-filter-reset"
                  data-testid="button-dashboard-filter-reset"
                  type="button"
                  className="dash-btn outline sm"
                  onClick={() => {
                    setDealerId('');
                    setDateFrom('');
                    setDateTo('');
                  }}
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <DashboardWidgets
            widgets={widgets}
            loading={widgetsLoading}
            canWidget={canWidget}
            filters={filters}
            trenFilters={trenFilters}
            onChangeTrenFilters={setTrenFilters}
            stokBatas={stokBatas}
            onChangeStokBatas={setStokBatas}
            dealerName={dealers.find((d) => String(d.id) === String(dealerId))?.dealer_name}
            onSelect={onSelect}
          />
        </>
      )}

      {!hasAnyWidget && stats.length > 0 && (
        <section className="dash-stats">
          {stats.map((s) => (
            <div className={`dash-stat tone-${s.tone}`} key={s.label}>
              <span className="dash-stat-icon"><Icon name={s.icon} size={22} /></span>
              <div className="dash-stat-body">
                <small>{s.label}</small>
                <strong>{s.value}</strong>
                <em>{s.hint}</em>
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="dash-grid">
        {canAcc && (
          <div className="dash-card">
            <div className="dash-card-head">
              <h3><Icon name="shield" size={17} /> Otorisasi Akun</h3>
              <button
                id="btn-home-lihat-semua-akun"
                data-testid="button-home-lihat-semua-akun"
                type="button"
                className="dash-link"
                onClick={() => onSelect(MENU_ACC)}
              >
                Lihat semua
              </button>
            </div>
            <p className="dash-card-desc">
              {pending.length === 0 ? 'Validasi akun baru sebelum diberi akses ke sistem.' : `${pending.length} akun menunggu persetujuan.`}
            </p>

            {pending.length === 0 ? (
              <p className="dash-empty">Tidak ada akun yang menunggu persetujuan.</p>
            ) : (
              <>
                {pending.slice(0, 4).map((u) => (
                  <div className="dash-item dash-item-compact" key={u.id}>
                    <div className="dash-item-main">
                      <strong title={u.name}>{u.name}</strong>
                      <small title={u.email}>{u.email}</small>
                    </div>
                    <span className="dash-tag">{u.role?.name ?? '-'}</span>
                    {canActivate && (
                      <button
                        id={`btn-home-tinjau-${u.id}`}
                        data-testid="button-home-tinjau-akun"
                        type="button"
                        className="dash-btn sm outline"
                        onClick={() => onSelect(MENU_ACC)}
                      >
                        Tinjau
                      </button>
                    )}
                  </div>
                ))}
                {pending.length > 4 && <p className="dash-more">dan {pending.length - 4} akun lainnya</p>}
              </>
            )}
          </div>
        )}

        {canDealer && (
          <div className="dash-card">
            <div className="dash-card-head">
              <h3><Icon name="store" size={17} /> Jaringan Dealer</h3>
              <button
                id="btn-home-lihat-semua-dealer"
                data-testid="button-home-lihat-semua-dealer"
                type="button"
                className="dash-link"
                onClick={() => onSelect(MENU_DEALER)}
              >
                Lihat semua
              </button>
            </div>
            <p className="dash-card-desc">{dealers.length} dealer terdaftar.</p>
            {dealers.length === 0 ? (
              <p className="dash-empty">Belum ada data dealer.</p>
            ) : (
              dealers.slice(0, 4).map((d) => (
                <div className="dash-row dash-row-compact" key={d.id}>
                  <span className="dash-row-icon"><Icon name="store" size={14} /></span>
                  <div className="dash-row-body">
                    <span title={d.dealer_name}>{d.dealer_name}</span>
                    <small title={d.address}>{d.address}</small>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {!canAcc && !canDealer && canKonsumen && (
          <div className="dash-card">
            <div className="dash-card-head">
              <h3><Icon name="id" size={17} /> Konsumen Terbaru</h3>
              <button
                id="btn-home-lihat-semua-konsumen"
                data-testid="button-home-lihat-semua-konsumen"
                type="button"
                className="dash-link"
                onClick={() => onSelect(MENU_KONSUMEN)}
              >
                Lihat semua
              </button>
            </div>
            <p className="dash-card-desc">Data konsumen yang terakhir masuk.</p>
            {recentKonsumen === null ? (
              <Loading rows={4} />
            ) : recentKonsumen.length === 0 ? (
              <p className="dash-empty">Belum ada data konsumen.</p>
            ) : (
              recentKonsumen.slice(0, 5).map((k) => (
                <div className="dash-row dash-row-compact" key={k.id}>
                  <span className="dash-row-icon"><Icon name="id" size={14} /></span>
                  <div className="dash-row-body">
                    <span title={k.konsumen_name}>{k.konsumen_name || '-'}</span>
                    <small>{k.nik || '-'}</small>
                  </div>
                  <span className={`dash-status ${k.status}`}>{KONSUMEN_STATUS[k.status] ?? k.status}</span>
                </div>
              ))
            )}
          </div>
        )}

        {!canAcc && !canDealer && !canKonsumen && !hasAnyWidget && (
          <div className="dash-card dash-card-wide">
            <div className="dash-card-head">
              <h3><Icon name="grid" size={17} /> Menu Anda</h3>
            </div>
            <p className="dash-card-desc">Fitur yang tersedia untuk akun Anda.</p>
            {menus.length === 0 ? (
              <p className="dash-empty">Belum ada menu yang dapat diakses.</p>
            ) : (
              <div className="dash-tiles">
                {menus.map((m) => (
                  <button
                    id={`btn-tile-${MENU_PATHS[m].slice(1).replace(/\//g, '-')}`}
                    data-testid={`button-home-tile-${MENU_PATHS[m].slice(1).replace(/\//g, '-')}`}
                    type="button"
                    className="dash-tile"
                    key={m}
                    onClick={() => onSelect(m)}
                  >
                    <span className="dash-tile-icon"><Icon name={MENU_ICONS[m]} size={20} /></span>
                    <span>{m}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </>
  );
}

export default HomeView;
