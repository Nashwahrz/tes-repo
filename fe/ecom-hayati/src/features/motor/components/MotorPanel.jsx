import { useState } from 'react';
import MotorCatalogTab from '../tabs/MotorCatalogTab';
import MotorUnitTab from '../tabs/MotorUnitTab';
import MotorPriceTab from '../tabs/MotorPriceTab';
import MotorPriceChangeTab from '../tabs/MotorPriceChangeTab';
import '../styles/motor.css';

const TABS = {
  'daftar-motor': { label: 'Daftar Motor' },
  'harga-motor': { label: 'Harga Motor' },
  'perubahan-harga': { label: 'Riwayat Perubahan Harga' },
  'motor-unit': { label: 'Motor Unit' },
};

export default function MotorPanel({
  can = {
    import: true,
    export: true,
    importMotor: true,
    exportMotor: true,
    lihatMotor: true,
    lihatPerubahanHarga: true,
    lihatUnit: true,
    lihatUnitList: true,
    lihatStock: true,
    lihatDistributionHistory: true,
    downloadDistributionPdf: true,
    confirmDistribution: true,
    returnDistribution: true,
    confirmUnitReturns: true,
    rejectUnitReturns: true,
    lihatHistoryImportMotor: true,
    lihatUnitLog: true,
    importUnit: true,
    exportUnit: true,
    createUnit: true,
    distributeUnit: true,
    lihatPrice: true,
    importPrice: true,
    exportPrice: true,
    createPrice: true,
    updatePrice: true,
    createPerubahanHarga: true,
    approvePerubahanHarga: true,
  },
  dealers = [],
  pendingPriceChangeCount = 0,
  onPriceChangeUpdated,
}) {
  const lihatMotor = can.lihatMotor ?? true;
  const lihatUnit = can.lihatUnit ?? true;
  const lihatPrice = can.lihatPrice ?? true;
  const createUnit = can.createUnit ?? true;
  const lihatPerubahanHarga = can.lihatPerubahanHarga ?? true;

  const tabs = [...(lihatMotor ? ['daftar-motor'] : []), ...(lihatPrice ? ['harga-motor'] : []), ...(lihatPerubahanHarga ? ['perubahan-harga'] : []), ...(lihatUnit ? ['motor-unit'] : [])];

  const [tab, setTab] = useState(tabs[0] ?? 'daftar-motor');
  const activeTab = tabs.includes(tab) ? tab : tabs[0];

  const switchTab = (nextTab) => {
    setTab(nextTab);
  };

  return (
    <div>
      {tabs.length > 1 && (
        <div className="dash-tabs wide">
          {tabs.map((k) => (
            <button
              id={`btn-daftar-motor-tab-${k}`}
              key={k}
              type="button"
              className={`dash-tab${activeTab === k ? ' active' : ''}`}
              onClick={() => switchTab(k)}
            >
              {TABS[k].label}
              {k === 'perubahan-harga' && pendingPriceChangeCount > 0 && (
                <span
                  className="motor-tab-badge"
                  title={`${pendingPriceChangeCount} pengajuan menunggu persetujuan`}
                >
                  {pendingPriceChangeCount > 99 ? '99+' : pendingPriceChangeCount}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {activeTab === 'daftar-motor' && <MotorCatalogTab can={{ import: can.importMotor ?? can.import, export: can.exportMotor ?? can.export }} />}
      {activeTab === 'harga-motor' && (
        <MotorPriceTab
          can={{
            change: can.createPerubahanHarga ?? true,
            export: can.exportPrice ?? can.lihatPrice ?? true,
            import: can.importPrice ?? can.import,
            create: can.createPrice,
            ubah: can.updatePrice ?? true,
          }}
          onPriceChangeSubmitted={onPriceChangeUpdated}
        />
      )}
      {activeTab === 'perubahan-harga' && (
        <MotorPriceChangeTab
          can={{
            view: lihatPerubahanHarga,
            // change: can.createPerubahanHarga ?? false,
            approve: can.approvePerubahanHarga ?? false,
          }}
          pendingCount={pendingPriceChangeCount}
          onUpdated={onPriceChangeUpdated}
        />
      )}
      {activeTab === 'motor-unit' && (
        <MotorUnitTab
          can={{
            import: can.importUnit ?? can.import,
            export: can.exportUnit ?? lihatUnit,
            create: createUnit,
            distribute: can.distributeUnit ?? true,
            unit: can.lihatUnitList ?? true,
            stock: can.lihatStock ?? true,
            distributionHistory: can.lihatDistributionHistory ?? true,
            downloadDistributionPdf: can.downloadDistributionPdf ?? true,
            confirmDistribution: can.confirmDistribution ?? false,
            returnDistribution: can.returnDistribution ?? false,
            confirmReturns: can.confirmUnitReturns ?? false,
            rejectReturns: can.rejectUnitReturns ?? false,
            importHistory: can.lihatHistoryImportMotor ?? true,
            logs: can.lihatUnitLog ?? true,
          }}
          dealers={dealers}
        />
      )}
    </div>
  );
}
