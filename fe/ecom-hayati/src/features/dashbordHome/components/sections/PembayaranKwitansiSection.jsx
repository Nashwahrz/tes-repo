import { useState } from 'react';
import Icon from '../../../../shared/components/Icon';
import { fmtWaktu } from '../../../../shared/utils/formatDate';
import { MENU_PEMBAYARAN } from '../../../dashboard/utils/menuPaths';
import { compactRupiah, numFmt, pickList, rupiah, unwrap } from '../../utils/widgetFormatters';
import { BreakdownCard, InfoBtn, KpiGrid } from '../WidgetShared';

export default function PembayaranKwitansiSection({
  widgets,
  canWidget,
  pembayaranKpis,
  onSelect,
  onInfo,
}) {
  const [fakturQuery, setFakturQuery] = useState('');

  const fakturRows = pickList(widgets.fakturMenungguPembayaran, ['fakturs', 'penjualan']).filter((f) =>
    !fakturQuery.trim()
      ? true
      : `${f.no_faktur ?? ''} ${f.no_spk ?? ''} ${f.pembeli?.konsumen_name ?? f.konsumen_name ?? ''}`
          .toLowerCase()
          .includes(fakturQuery.trim().toLowerCase()),
  );

  return (
    <section className="dash-section-group">
      <div className="dash-section-title">
        <Icon name="dollar" size={16} />
        <h2>Pembayaran &amp; Kwitansi</h2>
      </div>
      <KpiGrid cards={pembayaranKpis} onSelect={onSelect} onInfo={onInfo} />
      <div className="dash-grid">
        {canWidget('breakdownPembayaran') && (() => {
          const d = unwrap(widgets.breakdownPembayaran) ?? {};
          const payRows = Object.entries(d).map(([metode, v]) => ({
            label: metode,
            total: v?.jumlah ?? 0,
            total_nominal: v?.total_nominal ?? 0,
          }));
          return (
            <BreakdownCard
              title="Breakdown Pembayaran"
              icon="dollar"
              raw={payRows}
              infoDesc="Rincian pembayaran berdasarkan metode (CASH vs TRANSFER) dan total nominal masuk."
              onInfo={(info) =>
                onInfo({
                  ...info,
                  infoItems: payRows.map((r) => [
                    r.label,
                    `${numFmt(r.total)} transaksi · ${rupiah(r.total_nominal)}`,
                    false,
                  ]),
                })
              }
              onAction={() => onSelect(MENU_PEMBAYARAN)}
            />
          );
        })()}

        {canWidget('fakturMenungguPembayaran') && (
          <div className="dash-card">
            <div className="dash-card-head">
              <h3>
                <Icon name="file" size={17} /> Faktur Menunggu Pembayaran
                <InfoBtn
                  title="Faktur Menunggu Pembayaran"
                  onClick={() =>
                    onInfo({
                      title: 'Faktur Menunggu Pembayaran',
                      desc: 'Daftar faktur penjualan yang sudah diterbitkan dan siap dibayar di kasir.',
                      raw: widgets.fakturMenungguPembayaran,
                    })
                  }
                />
              </h3>
              <button
                id="btn-lihat-semua-faktur-pembayaran"
                data-testid="button-lihat-semua-faktur-pembayaran"
                type="button"
                className="dash-link"
                onClick={() => onSelect(MENU_PEMBAYARAN)}
              >
                Ke pembayaran
              </button>
            </div>
            <input
              type="search"
              className="dash-input dash-widget-search"
              value={fakturQuery}
              onChange={(e) => setFakturQuery(e.target.value)}
              placeholder="Cari no. faktur, SPK, atau konsumen..."
            />
            {fakturRows.length === 0 ? (
              <p className="dash-empty">Tidak ada faktur yang menunggu pembayaran.</p>
            ) : (
              fakturRows.slice(0, 6).map((f, i) => {
                const tagihan = f.total_tagihan ?? f.total_bayar ?? 0;
                return (
                  <div className="dash-row dash-row-compact" key={f.id ?? f.no_faktur ?? i}>
                    <span className="dash-row-icon"><Icon name="file" size={14} /></span>
                    <div className="dash-row-body">
                      <span>{f.no_faktur ?? f.no_spk ?? '-'}</span>
                      <small>
                        {f.pembeli?.konsumen_name ?? f.konsumen_name ?? '-'}
                        {f.tanggal_faktur ? ` · ${fmtWaktu(f.tanggal_faktur)}` : ''}
                      </small>
                    </div>
                    <strong className="dash-row-right" title={rupiah(tagihan)}>
                      {compactRupiah(tagihan)}
                    </strong>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </section>
  );
}
