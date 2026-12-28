import Icon from '../../../../shared/components/Icon';
import { MENU_MOTOR } from '../../../dashboard/utils/menuPaths';
import { numFmt, unwrap } from '../../utils/widgetFormatters';
import { BreakdownCard, KpiGrid } from '../WidgetShared';
import StokMenipisCard from '../StokMenipisCard';

export default function StokMotorSection({
  widgets,
  canWidget,
  stokKpis,
  stokBatas,
  onChangeStokBatas,
  onSelect,
  onInfo,
}) {
  return (
    <section className="dash-section-group">
      <div className="dash-section-title">
        <Icon name="box" size={16} />
        <h2>Stok, Distribusi &amp; Harga Motor</h2>
      </div>
      <KpiGrid cards={stokKpis} onSelect={onSelect} onInfo={onInfo} />
      <div className="dash-grid">
        {canWidget('stokMotor') && (() => {
          const d = unwrap(widgets.stokMotor) ?? {};
          const stokRows = [
            { label: 'Tersedia', value: d.tersedia ?? 0 },
            { label: 'Dalam Proses', value: d.dalam_proses ?? 0 },
            { label: 'Dalam Perjalanan', value: d.dalam_perjalanan ?? 0 },
            { label: 'Rusak', value: d.rusak ?? 0 },
            { label: 'Gudang', value: d.gudang ?? 0 },
            { label: 'Terjual Bulan Ini', value: d.terjual_bulan_ini ?? 0 },
            { label: 'Terjual Total', value: d.terjual_total ?? 0 },
          ];
          return (
            <BreakdownCard
              title="Ringkasan Stok Motor"
              icon="box"
              raw={stokRows}
              infoDesc="Ringkasan jumlah unit tersedia, dalam proses, dalam perjalanan, rusak, gudang, dan terjual."
              onInfo={(info) =>
                onInfo({
                  ...info,
                  infoItems: stokRows.map((r) => [r.label, `${numFmt(r.value)} unit`, r.label === 'Tersedia']),
                })
              }
              onAction={() => onSelect(MENU_MOTOR)}
            />
          );
        })()}

        {canWidget('perubahanHarga') && (() => {
          const d = unwrap(widgets.perubahanHarga) ?? {};
          const hargaRows = [{ label: 'Menunggu Persetujuan', value: d.pending ?? 0 }];
          return (
            <BreakdownCard
              title="Pengajuan Perubahan Harga"
              icon="swap"
              raw={hargaRows}
              infoDesc="Jumlah pengajuan perubahan harga motor yang masih menunggu persetujuan."
              onInfo={(info) =>
                onInfo({
                  ...info,
                  infoItems: [['Menunggu Persetujuan', `${numFmt(d.pending ?? 0)} pengajuan`]],
                })
              }
              onAction={() => onSelect(MENU_MOTOR)}
            />
          );
        })()}

        {canWidget('stokMenipis') && (
          <StokMenipisCard
            raw={widgets.stokMenipis}
            batas={stokBatas}
            onChangeBatas={onChangeStokBatas}
            onInfo={onInfo}
            onViewAll={() => onSelect(MENU_MOTOR)}
          />
        )}
      </div>
    </section>
  );
}
