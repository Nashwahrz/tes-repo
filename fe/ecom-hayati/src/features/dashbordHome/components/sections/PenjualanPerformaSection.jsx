import Icon from '../../../../shared/components/Icon';
import { MENU_PENJUALAN } from '../../../dashboard/utils/menuPaths';
import { numFmt, unwrap } from '../../utils/widgetFormatters';
import { BreakdownCard, KpiGrid } from '../WidgetShared';

export default function PenjualanPerformaSection({
  widgets,
  loading,
  canWidget,
  penjualanKpis,
  filterControls,
  onSelect,
  onInfo,
}) {
  return (
    <section className="dash-section-group">
      <div className="dash-section-title">
        <Icon name="chart" size={16} />
        <h2>Penjualan &amp; Performa</h2>
        {filterControls?.onRefresh && (
          <button
            id="btn-dashboard-refresh"
            data-testid="button-dashboard-refresh"
            type="button"
            className="dash-btn outline sm dash-section-refresh"
            disabled={loading}
            onClick={filterControls.onRefresh}
          >
            Refresh
          </button>
        )}
      </div>

      {filterControls && (
        <div className="dash-card dash-filter-card">
          <div className="dash-toolbar">
            {filterControls.canFilterDealer && (
              <div className="motor-filter-group">
                <select
                  id="dashboard-filter-dealer"
                  data-testid="select-dashboard-dealer"
                  className="dash-input dash-select-filter"
                  value={filterControls.dealerId}
                  aria-label="Filter dealer"
                  onChange={(e) => filterControls.onChangeDealerId(e.target.value)}
                >
                  <option value="">Semua Dealer</option>
                  {filterControls.sortedDealers.map((d) => (
                    <option key={d.id} value={d.id}>{d.dealer_name}</option>
                  ))}
                </select>
                {filterControls.dealerId && (
                  <button
                    id="btn-clear-dashboard-dealer"
                    data-testid="button-clear-dashboard-dealer"
                    type="button"
                    className="motor-filter-clear"
                    title="Hapus filter dealer"
                    aria-label="Hapus filter dealer"
                    onClick={() => filterControls.onChangeDealerId('')}
                  >
                    <Icon name="close" size={15} strokeWidth={2.2} />
                  </button>
                )}
              </div>
            )}
            <div className="motor-filter-group">
              <input
                id="dashboard-date-from"
                data-testid="input-dashboard-date-from"
                type="date"
                className="dash-input dash-select-filter"
                value={filterControls.dateFrom}
                max={filterControls.dateTo || undefined}
                aria-label="Dari tanggal"
                onChange={(e) => filterControls.onChangeDateFrom(e.target.value)}
              />
              {filterControls.dateFrom && (
                <button
                  id="btn-clear-dashboard-date-from"
                  data-testid="button-clear-dashboard-date-from"
                  type="button"
                  className="motor-filter-clear"
                  title="Hapus filter dari tanggal"
                  aria-label="Hapus filter dari tanggal"
                  onClick={() => filterControls.onChangeDateFrom('')}
                >
                  <Icon name="close" size={15} strokeWidth={2.2} />
                </button>
              )}
            </div>
            <div className="motor-filter-group">
              <input
                id="dashboard-date-to"
                data-testid="input-dashboard-date-to"
                type="date"
                className="dash-input dash-select-filter"
                value={filterControls.dateTo}
                min={filterControls.dateFrom || undefined}
                aria-label="Sampai tanggal"
                onChange={(e) => filterControls.onChangeDateTo(e.target.value)}
              />
              {filterControls.dateTo && (
                <button
                  id="btn-clear-dashboard-date-to"
                  data-testid="button-clear-dashboard-date-to"
                  type="button"
                  className="motor-filter-clear"
                  title="Hapus filter sampai tanggal"
                  aria-label="Hapus filter sampai tanggal"
                  onClick={() => filterControls.onChangeDateTo('')}
                >
                  <Icon name="close" size={15} strokeWidth={2.2} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <KpiGrid cards={penjualanKpis} onSelect={onSelect} onInfo={onInfo} />

      <div className="dash-grid">
        {canWidget('totalStatusPenjualan') && (() => {
          const d = unwrap(widgets.totalStatusPenjualan) ?? {};
          const statusRows = [
            { label: 'Menunggu Verifikasi', value: d.menunggu_verifikasi ?? 0, status: 'MENUNGGU_VERIFIKASI' },
            { label: 'Direvisi', value: d.direvisi ?? 0, status: 'DIREVISI' },
            { label: 'Disetujui', value: d.disetujui ?? 0, status: 'DISETUJUI' },
            { label: 'Take Unit', value: d.take_unit ?? 0, status: 'MENUNGGU_PEMBAYARAN' },
            { label: 'Selesai', value: d.selesai ?? 0, status: 'SELESAI' },
            { label: 'Dibatalkan', value: d.dibatalkan ?? 0, status: 'DIBATALKAN' },
            { label: 'Total Transaksi', value: d.total ?? 0, status: '' },
          ];
          return (
            <BreakdownCard
              title="Status Penjualan"
              icon="chart"
              raw={statusRows}
              infoDesc="Distribusi jumlah transaksi berdasarkan status (Menunggu Verifikasi, Direvisi, Disetujui, Take Unit, Selesai, Dibatalkan)."
              onInfo={(info) =>
                onInfo({
                  ...info,
                  infoItems: statusRows.map((r) => [r.label, numFmt(r.value), r.label === 'Total Transaksi']),
                })
              }
              onItemClick={(item) => onSelect(MENU_PENJUALAN, { status: item.status })}
              onAction={() => onSelect(MENU_PENJUALAN)}
            />
          );
        })()}
      </div>
    </section>
  );
}
