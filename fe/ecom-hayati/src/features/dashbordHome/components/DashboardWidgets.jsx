import { useState } from 'react';
import Icon from '../../../shared/components/Icon';
import Loading from '../../../shared/components/Loading';
import {
  buildAkunKpis,
  buildDealerKpis,
  buildKonsumenKpis,
  buildPembayaranKpis,
  buildPenjualanKpis,
  buildStokKpis,
} from '../utils/widgetKpis';
import { KpiGrid, WidgetInfoModal } from './WidgetShared';
import PenjualanPerformaSection from './sections/PenjualanPerformaSection';
import TrenPeringkatSection from './sections/TrenPeringkatSection';
import PembayaranKwitansiSection from './sections/PembayaranKwitansiSection';
import StokMotorSection from './sections/StokMotorSection';

export default function DashboardWidgets({
  widgets,
  loading,
  canWidget,
  filters,
  filterControls,
  trenFilters,
  onChangeTrenFilters,
  stokBatas,
  onChangeStokBatas,
  dealerName,
  onSelect,
}) {
  const [infoModal, setInfoModal] = useState(null);

  if (loading && Object.keys(widgets).length === 0) {
    return <Loading rows={4} />;
  }

  const penjualanKpis = buildPenjualanKpis(widgets, canWidget);
  const pembayaranKpis = buildPembayaranKpis(widgets, canWidget);
  const stokKpis = buildStokKpis(widgets, canWidget);
  const dealerKpis = buildDealerKpis(widgets, canWidget);
  const konsumenKpis = buildKonsumenKpis(widgets, canWidget);
  const akunKpis = buildAkunKpis(widgets, canWidget);

  const hasPenjualanGroup = penjualanKpis.length > 0 || canWidget('totalStatusPenjualan');
  const hasTrenPeringkatGroup =
    canWidget('trenPenjualan') || canWidget('perbandinganDealer') || canWidget('topMotor');
  const hasPembayaranGroup =
    pembayaranKpis.length > 0 ||
    canWidget('breakdownPembayaran') ||
    canWidget('fakturMenungguPembayaran');
  const hasStokGroup =
    stokKpis.length > 0 ||
    canWidget('stokMotor') ||
    canWidget('perubahanHarga') ||
    canWidget('stokMenipis');

  return (
    <>
      {hasPenjualanGroup && (
        <PenjualanPerformaSection
          widgets={widgets}
          loading={loading}
          canWidget={canWidget}
          penjualanKpis={penjualanKpis}
          filterControls={filterControls}
          onSelect={onSelect}
          onInfo={setInfoModal}
        />
      )}

      {hasTrenPeringkatGroup && (
        <TrenPeringkatSection
          widgets={widgets}
          canWidget={canWidget}
          trenFilters={trenFilters}
          onChangeTrenFilters={onChangeTrenFilters}
          onSelect={onSelect}
          onInfo={setInfoModal}
        />
      )}

      {hasPembayaranGroup && (
        <PembayaranKwitansiSection
          widgets={widgets}
          canWidget={canWidget}
          pembayaranKpis={pembayaranKpis}
          onSelect={onSelect}
          onInfo={setInfoModal}
        />
      )}

      {hasStokGroup && (
        <StokMotorSection
          widgets={widgets}
          canWidget={canWidget}
          stokKpis={stokKpis}
          stokBatas={stokBatas}
          onChangeStokBatas={onChangeStokBatas}
          onSelect={onSelect}
          onInfo={setInfoModal}
        />
      )}

      {dealerKpis.length > 0 && (
        <section className="dash-section-group">
          <div className="dash-section-title">
            <Icon name="store" size={16} />
            <h2>Dealer</h2>
          </div>
          <KpiGrid cards={dealerKpis} onSelect={onSelect} onInfo={setInfoModal} />
        </section>
      )}

      {konsumenKpis.length > 0 && (
        <section className="dash-section-group">
          <div className="dash-section-title">
            <Icon name="id" size={16} />
            <h2>Konsumen</h2>
          </div>
          <KpiGrid cards={konsumenKpis} onSelect={onSelect} onInfo={setInfoModal} />
        </section>
      )}

      {akunKpis.length > 0 && (
        <section className="dash-section-group">
          <div className="dash-section-title">
            <Icon name="shield" size={16} />
            <h2>Akun Pengguna</h2>
          </div>
          <KpiGrid cards={akunKpis} onSelect={onSelect} onInfo={setInfoModal} />
        </section>
      )}

      <WidgetInfoModal
        infoModal={infoModal}
        dealerName={dealerName}
        filters={filters}
        onClose={() => setInfoModal(null)}
      />
    </>
  );
}
