import { useState } from 'react';
import { Chart } from 'react-google-charts';
import Icon from '../../../../shared/components/Icon';
import { MENU_DEALER, MENU_MOTOR, MENU_PENJUALAN } from '../../../dashboard/utils/menuPaths';
import { numFmt, pickList, rupiah } from '../../utils/widgetFormatters';
import { InfoBtn } from '../WidgetShared';
import TrenPenjualanCard from '../TrenPenjualanCard';
import {
  getPerbandinganDealerChartOptions,
  TOP_MOTOR_CHART_OPTIONS,
} from '../../styles/chartOptions';

export default function TrenPeringkatSection({
  widgets,
  canWidget,
  trenFilters,
  onChangeTrenFilters,
  onSelect,
  onInfo,
}) {
  const [motorQuery, setMotorQuery] = useState('');

  const dealerRows = pickList(widgets.perbandinganDealer, ['dealers']);
  const topMotorRows = pickList(widgets.topMotor, ['motors']).filter((m) =>
    !motorQuery.trim()
      ? true
      : `${m.market_name ?? m.motor_name ?? ''} ${m.item_code ?? ''} ${m.color_description ?? ''}`
          .toLowerCase()
          .includes(motorQuery.trim().toLowerCase()),
  );

  return (
    <section className="dash-section-group">
      <div className="dash-section-title">
        <Icon name="chart" size={16} />
        <h2>Tren &amp; Peringkat Penjualan</h2>
      </div>
      <div className="dash-grid">
        {canWidget('trenPenjualan') && (
          <TrenPenjualanCard
            raw={widgets.trenPenjualan}
            trenFilters={trenFilters}
            onChangeTrenFilters={onChangeTrenFilters}
            onInfo={onInfo}
            onViewAll={() => onSelect(MENU_PENJUALAN)}
          />
        )}

        {canWidget('perbandinganDealer') && (
          <div className="dash-card">
            <div className="dash-card-head">
              <h3>
                <Icon name="store" size={17} /> Perbandingan Dealer
                <InfoBtn
                  title="Perbandingan Dealer"
                  onClick={() =>
                    onInfo({
                      title: 'Perbandingan Dealer',
                      desc: 'Perbandingan jumlah unit terjual dan total omzet antar dealer.',
                      infoItems: dealerRows.map((d) => [
                        `${d.dealer_name} (${d.dealer_code})`,
                        `${numFmt(d.jumlah_unit ?? 0)} unit · ${rupiah(d.total_omzet ?? 0)}`,
                        false,
                      ]),
                    })
                  }
                />
              </h3>
              <button
                id="btn-lihat-semua-perbandingan-dealer"
                data-testid="button-lihat-semua-perbandingan-dealer"
                type="button"
                className="dash-link"
                onClick={() => onSelect(MENU_DEALER)}
              >
                Lihat semua
              </button>
            </div>
            {dealerRows.length === 0 ? (
              <p className="dash-empty">Belum ada data perbandingan dealer.</p>
            ) : (() => {
              const visibleDealers = dealerRows.slice(0, 6);
              const dealerChartData = [
                ['Dealer', 'Omzet (Rp)', { role: 'tooltip', type: 'string' }],
                ...visibleDealers.map((d) => [
                  d.dealer_code || d.dealer_name || '-',
                  Number(d.total_omzet ?? 0),
                  `${d.dealer_name ?? '-'}\n${numFmt(d.jumlah_unit ?? 0)} unit · ${rupiah(d.total_omzet ?? 0)}`,
                ]),
              ];
              return (
                <div className="dash-gchart-wrap" data-testid="chart-perbandingan-dealer">
                  <Chart
                    chartType="ColumnChart"
                    width="100%"
                    height="240px"
                    data={dealerChartData}
                    options={getPerbandinganDealerChartOptions(
                      visibleDealers.map((d) => d.total_omzet ?? 0),
                    )}
                    chartEvents={[
                      {
                        eventName: 'select',
                        callback: ({ chartWrapper }) => {
                          const sel = chartWrapper?.getChart()?.getSelection();
                          const rowIdx = sel?.[0]?.row;
                          if (rowIdx == null) return;
                          const clicked = visibleDealers[rowIdx];
                          if (clicked?.dealer_id) {
                            onSelect(MENU_PENJUALAN, { dealerId: clicked.dealer_id });
                          }
                        },
                      },
                    ]}
                  />
                </div>
              );
            })()}
          </div>
        )}

        {canWidget('topMotor') && (
          <div className="dash-card">
            <div className="dash-card-head">
              <h3>
                <Icon name="motorcycle" size={17} /> Top Motor Terlaris
                <InfoBtn
                  title="Top Motor Terlaris"
                  onClick={() =>
                    onInfo({
                      title: 'Top Motor Terlaris',
                      desc: 'Daftar unit motor dengan penjualan terbanyak sesuai periode dan dealer.',
                      raw: widgets.topMotor,
                    })
                  }
                />
              </h3>
              <button
                id="btn-lihat-semua-top-motor"
                data-testid="button-lihat-semua-top-motor"
                type="button"
                className="dash-link"
                onClick={() => onSelect(MENU_MOTOR)}
              >
                Lihat semua
              </button>
            </div>
            {/* <input
              id="top-motor-search"
              data-testid="input-top-motor-search"
              type="search"
              className="dash-input dash-widget-search"
              value={motorQuery}
              onChange={(e) => setMotorQuery(e.target.value)}
              placeholder="Cari model atau kode motor..."
            /> */}
            {topMotorRows.length === 0 ? (
              <p className="dash-empty">Belum ada data motor terlaris.</p>
            ) : (() => {
              const visibleMotors = topMotorRows.slice(0, 6);
              const motorChartData = [
                ['Motor', 'Unit Terjual', { role: 'tooltip', type: 'string' }],
                ...visibleMotors.map((m) => {
                  const label = m.color_description
                    ? `${m.market_name ?? '-'} (${m.color_description})`
                    : m.market_name ?? m.item_code ?? '-';
                  const qty = Number(m.jumlah_terjual ?? 0);
                  return [label, qty, `${label}\n${numFmt(qty)} unit terjual`];
                }),
              ];
              const chartHeight = `${Math.max(200, visibleMotors.length * 42 + 40)}px`;
              return (
                <div className="dash-gchart-wrap" data-testid="chart-top-motor">
                  <Chart
                    chartType="BarChart"
                    width="100%"
                    height={chartHeight}
                    data={motorChartData}
                    options={TOP_MOTOR_CHART_OPTIONS}
                  />
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </section>
  );
}
