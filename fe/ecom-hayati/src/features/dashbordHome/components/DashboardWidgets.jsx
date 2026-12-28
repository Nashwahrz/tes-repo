import { useState } from 'react';
import Icon from '../../../shared/components/Icon';
import Loading from '../../../shared/components/Loading';
import DetailModal from '../../../shared/components/DetailModal';
import TrenPenjualanCard from './TrenPenjualanCard';
import StokMenipisCard from './StokMenipisCard';
import { fmtWaktu } from '../../../shared/utils/formatDate';
import {
  MENU_ACC,
  MENU_DEALER,
  MENU_KONSUMEN,
  MENU_KWITANSI,
  MENU_MOTOR,
  MENU_PEMBAYARAN,
  MENU_PENJUALAN,
} from '../../dashboard/utils/menuPaths';

const rupiah = (n) => `Rp ${new Intl.NumberFormat('id-ID').format(Number(n) || 0)}`;
const numFmt = (n) => new Intl.NumberFormat('id-ID').format(Number(n) || 0);

const compactRupiah = (n) => {
  const v = Number(n) || 0;
  const abs = Math.abs(v);
  if (abs >= 1_000_000_000_000) {
    return `Rp ${(v / 1_000_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} T`;
  }
  if (abs >= 1_000_000_000) {
    return `Rp ${(v / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} M`;
  }
  if (abs >= 1_000_000) {
    return `Rp ${(v / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} Jt`;
  }
  return rupiah(v);
};

const unwrap = (v) => (v && typeof v === 'object' && 'data' in v && !Array.isArray(v) ? v.data : v);

const pickNum = (raw, keys = []) => {
  const d = unwrap(raw);
  if (typeof d === 'number') return d;
  if (typeof d === 'string' && d.trim() !== '' && !Number.isNaN(Number(d))) return Number(d);
  if (!d || typeof d !== 'object') return 0;
  for (const k of [...keys, 'total', 'count', 'jumlah', 'nilai', 'value']) {
    if (d[k] !== undefined && d[k] !== null && !Number.isNaN(Number(d[k]))) {
      return Number(d[k]);
    }
  }
  return 0;
};

const pickList = (raw, keys = []) => {
  const d = unwrap(raw);
  if (Array.isArray(d)) return d;
  if (!d || typeof d !== 'object') return [];
  for (const k of [...keys, 'items', 'rows', 'list', 'data']) {
    if (Array.isArray(d[k])) return d[k];
  }
  return [];
};

const labelize = (k) =>
  String(k)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

const slugify = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

function InfoBtn({ title, onClick }) {
  const slug = slugify(title);
  return (
    <button
      id={`btn-info-${slug}`}
      data-testid={`button-info-${slug}`}
      type="button"
      className="motor-info-btn"
      title={`Info ${title}`}
      aria-label={`Info ${title}`}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      i
    </button>
  );
}

function BreakdownCard({ title, icon, raw, infoDesc, onInfo, onAction, actionLabel, onItemClick, searchable = false }) {
  const slug = slugify(title);
  const [search, setSearch] = useState('');
  const d = unwrap(raw);
  const allList = Array.isArray(d)
    ? d
    : d && typeof d === 'object'
      ? Object.entries(d)
          .filter(([, v]) => typeof v !== 'object' || v === null)
          .map(([k, v]) => ({ label: labelize(k), value: v }))
      : [];

  const q = search.trim().toLowerCase();
  const list = q
    ? allList.filter((item) =>
        String(item.label ?? item.status ?? item.metode_pembayaran ?? item.metode ?? item.name ?? '')
          .toLowerCase()
          .includes(q),
      )
    : allList;

  return (
    <div className="dash-card">
      <div className="dash-card-head">
        <h3>
          <Icon name={icon} size={17} /> {title}
          <InfoBtn title={title} onClick={() => onInfo({ title, desc: infoDesc, raw })} />
        </h3>
        {onAction && (
          <button
            id={`btn-lihat-semua-${slug}`}
            data-testid={`button-lihat-semua-${slug}`}
            type="button"
            className="dash-link"
            onClick={onAction}
          >
            {actionLabel || 'Lihat semua'}
          </button>
        )}
      </div>
      {searchable && allList.length > 4 && (
        <input
          type="search"
          className="dash-input dash-widget-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={`Filter ${title.toLowerCase()}...`}
        />
      )}
      {list.length === 0 ? (
        <p className="dash-empty">Belum ada data.</p>
      ) : (
        <div className="dash-kv-list">
          {list.map((item, idx) => {
            const label =
              item.label ?? item.status ?? item.metode_pembayaran ?? item.metode ?? item.name ?? `#${idx + 1}`;
            const count = item.total ?? item.jumlah ?? item.count ?? item.value;
            const amount = item.total_nominal ?? item.nominal ?? item.total_bayar ?? item.omzet;
            if (onItemClick) {
              return (
                <button
                  type="button"
                  key={label}
                  id={`btn-${slug}-${slugify(label)}`}
                  data-testid={`button-${slug}-${slugify(label)}`}
                  className="dash-row dash-row-compact dash-row-clickable"
                  onClick={() => onItemClick(item)}
                >
                  <div className="dash-row-body">
                    <span>{label}</span>
                    {amount !== undefined && amount !== null && <small>{rupiah(amount)}</small>}
                  </div>
                  <strong className="dash-row-right">
                    {typeof count === 'number' || (typeof count === 'string' && count !== '' && !Number.isNaN(Number(count)))
                      ? numFmt(count)
                      : String(count ?? '-')}
                  </strong>
                </button>
              );
            }
            return (
              <div className="dash-row dash-row-compact" key={label}>
                <div className="dash-row-body">
                  <span>{label}</span>
                  {amount !== undefined && amount !== null && <small>{rupiah(amount)}</small>}
                </div>
                <strong className="dash-row-right">
                  {typeof count === 'number' || (typeof count === 'string' && count !== '' && !Number.isNaN(Number(count)))
                    ? numFmt(count)
                    : String(count ?? '-')}
                </strong>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function KpiGrid({ cards, onSelect, onInfo }) {
  if (cards.length === 0) return null;
  return (
    <div className="dash-stats dash-kpi-grid">
      {cards.map((s) => (
        <div
          key={s.label}
          id={`card-kpi-${slugify(s.label)}`}
          data-testid={`card-kpi-${slugify(s.label)}`}
          role="button"
          tabIndex={0}
          className={`dash-stat tone-${s.tone} dash-stat-btn`}
          onClick={() => onSelect(s.target)}
          onKeyDown={(e) => e.key === 'Enter' && onSelect(s.target)}
        >
          <span className="dash-stat-icon"><Icon name={s.icon} size={22} /></span>
          <div className="dash-stat-body">
            <div className="dash-stat-top">
              <small>{s.label}</small>
              <InfoBtn
                title={s.label}
                onClick={() =>
                  onInfo({
                    title: s.label,
                    desc: s.desc,
                    fullValue: s.fullValue,
                    infoItems: s.infoItems,
                    raw: s.raw,
                  })
                }
              />
            </div>
            <strong title={s.fullValue}>{s.value}</strong>
            <em>{s.hint}</em>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function DashboardWidgets({
  widgets,
  loading,
  canWidget,
  filters,
  trenFilters,
  onChangeTrenFilters,
  stokBatas,
  onChangeStokBatas,
  dealerName,
  onSelect,
}) {
  const [infoModal, setInfoModal] = useState(null);
  const [motorQuery, setMotorQuery] = useState('');
  const [fakturQuery, setFakturQuery] = useState('');

  const penjualanKpis = [
    canWidget('totalTransaksiPenjualan') && (() => {
      const d = unwrap(widgets.totalTransaksiPenjualan) ?? {};
      const val = Number(d.total_penjualan ?? 0);
      return {
        label: 'Total Transaksi',
        value: numFmt(val),
        fullValue: `${numFmt(val)} transaksi`,
        hint: `Total Harga Otr (Belum diskon) ${compactRupiah(d.total_harga ?? 0)}`,
        desc: 'Jumlah total transaksi penjualan sesuai filter dealer dan periode tanggal yang dipilih.',
        icon: 'chart',
        tone: 'orange',
        target: MENU_PENJUALAN,
        infoItems: [
          ['Total Penjualan', `${numFmt(d.total_penjualan ?? 0)} transaksi`],
          ['Total Harga OTR', rupiah(d.total_harga ?? 0), false],
        //  ['Total Pembayaran', rupiah(d.total_bayar ?? 0)],
        ],
      };
    })(),
    canWidget('totalOmzet') && (() => {
      const d = unwrap(widgets.totalOmzet) ?? {};
      const val = Number(d.total_semua ?? 0);
      return {
        label: 'Total Omzet',
        value: compactRupiah(val),
        fullValue: rupiah(val),
        hint: `${numFmt(d.total_unit ?? 0)} unit terjual`,
        desc: 'Rincian omzet penjualan berdasarkan harga kosong, BBN Hitam, BBN Merah, dan diskon.',
        icon: 'dollar',
        tone: 'green',
        target: MENU_PENJUALAN,
        infoItems: [
          ['Total Unit', `${numFmt(d.total_unit ?? 0)} unit`],
          ['Total Harga Kosong', rupiah(d.total_harga_kosong ?? 0), false],
          ['Total BBN Hitam', rupiah(d.total_bbn_hitam ?? 0), false],
          ['Total BBN Merah', rupiah(d.total_bbn_merah ?? 0), false],
          ['Total Diskon', rupiah(d.total_diskon ?? 0), false],
          ['Total Omzet Bersih', rupiah(val)],
        ],
      };
    })(),
    canWidget('diskon') && (() => {
      const d = unwrap(widgets.diskon) ?? {};
      const val = Number(d.total_diskon ?? 0);
      return {
        label: 'Total Diskon',
        value: compactRupiah(val),
        fullValue: rupiah(val),
        hint: `${numFmt(d.transaksi_dengan_diskon ?? 0)} dari ${numFmt(d.total_transaksi ?? 0)} transaksi`,
        desc: 'Akumulasi dan rata-rata diskon yang diberikan pada transaksi penjualan.',
        icon: 'dollar',
        tone: 'blue',
        target: MENU_PENJUALAN,
        infoItems: [
          ['Total Transaksi', numFmt(d.total_transaksi ?? 0), false],
          ['Transaksi Dengan Diskon', numFmt(d.transaksi_dengan_diskon ?? 0), false],
          ['Total Diskon', rupiah(val)],
          ['Rata-rata Diskon (Semua)', rupiah(d.rata_rata_diskon ?? 0), false],
          ['Rata-rata Diskon Diberikan', rupiah(d.rata_rata_diskon_diberikan ?? 0), false],
        ],
      };
    })(),
  ].filter(Boolean);

  const pembayaranKpis = [
    canWidget('totalKwitansi') && (() => {
      const d = unwrap(widgets.totalKwitansi) ?? {};
      const tersedia = Number(d.tersedia ?? 0);
      const terpakai = Number(d.terpakai ?? 0);
      const total = Number(d.total ?? 0);
      return {
        label: 'Nomor Kwitansi',
        value: numFmt(tersedia),
        fullValue: `${numFmt(tersedia)} tersedia dari ${numFmt(total)} nomor`,
        hint: `tersedia dari ${numFmt(total)}`,
        desc: 'Jumlah nomor kwitansi yang masih tersedia, terpakai, dan total nomor terdaftar.',
        icon: 'file',
        tone: 'blue',
        target: MENU_KWITANSI,
        infoItems: [
          ['Tersedia', numFmt(tersedia)],
          ['Terpakai', numFmt(terpakai), false],
          ['Total Nomor', numFmt(total), false],
        ],
      };
    })(),
  ].filter(Boolean);

  const stokKpis = [
    canWidget('totalDistribusiUnit') && (() => {
      const d = unwrap(widgets.totalDistribusiUnit) ?? {};
      const val = Number(d.total ?? 0);
      return {
        label: 'Distribusi Unit',
        value: numFmt(val),
        fullValue: `${numFmt(val)} batch distribusi`,
        hint: `${numFmt(d.IN_TRANSIT ?? 0)} dalam perjalanan · ${numFmt(d.MENUNGGU_RETUR ?? 0)} retur`,
        desc: 'Ringkasan status batch distribusi unit motor antar main dealer dan cabang.',
        icon: 'truck',
        tone: 'orange',
        target: MENU_MOTOR,
        infoItems: [
          ['Sudah Sampai', numFmt(d.SUDAH_SAMPAI ?? 0), false],
          ['Dalam Perjalanan (In Transit)', numFmt(d.IN_TRANSIT ?? 0), false],
          ['Sebagian Sampai', numFmt(d.SEBAGIAN_SAMPAI ?? 0), false],
          ['Menunggu Konfirmasi Retur', numFmt(d.MENUNGGU_RETUR ?? 0), false],
          ['Retur', numFmt(d.RETUR ?? 0), false],
          ['Total Distribusi', numFmt(val)],
        ],
      };
    })(),
  ].filter(Boolean);

  const dealerKpis = [
    canWidget('totalDealer') && (() => {
      const d = unwrap(widgets.totalDealer) ?? {};
      const val = Number(d.total_dealer ?? 0);
      return {
        label: 'Total Dealer',
        value: numFmt(val),
        fullValue: `${numFmt(val)} dealer`,
        hint: 'dealer terdaftar',
        desc: 'Jumlah dealer aktif yang terdaftar di dalam jaringan sistem.',
        icon: 'store',
        tone: 'orange',
        target: MENU_DEALER,
        infoItems: [['Total Dealer', numFmt(val)]],
      };
    })(),
  ].filter(Boolean);

  const konsumenKpis = [
    canWidget('totalKonsumen') && (() => {
      const d = unwrap(widgets.totalKonsumen) ?? {};
      const val = Number(d.total ?? 0);
      return {
        label: 'Total Konsumen',
        value: numFmt(val),
        fullValue: `${numFmt(val)} konsumen`,
        hint: `${numFmt(d.diterima ?? 0)} diterima · ${numFmt(d.menunggu ?? 0)} menunggu`,
        desc: 'Ringkasan jumlah konsumen berdasarkan status verifikasi.',
        icon: 'id',
        tone: 'blue',
        target: MENU_KONSUMEN,
        infoItems: [
          ['Menunggu Verifikasi', numFmt(d.menunggu ?? 0), false],
          ['Diterima', numFmt(d.diterima ?? 0), false],
          ['Revisi', numFmt(d.revisi ?? 0), false],
          ['Ditolak', numFmt(d.ditolak ?? 0), false],
          ['Total Konsumen', numFmt(val)],
        ],
      };
    })(),
  ].filter(Boolean);

  const akunKpis = [
    canWidget('totalAkun') && (() => {
      const d = unwrap(widgets.totalAkun) ?? {};
      const val = Number(d.total ?? 0);
      return {
        label: 'Total Akun',
        value: numFmt(val),
        fullValue: `${numFmt(val)} akun`,
        hint: `${numFmt(d.aktif ?? 0)} aktif · ${numFmt(d.pending ?? 0)} pending`,
        desc: 'Ringkasan status akun pengguna yang terdaftar di sistem.',
        icon: 'shield',
        tone: 'green',
        target: MENU_ACC,
        infoItems: [
          ['Aktif', numFmt(d.aktif ?? 0), false],
          ['Pending', numFmt(d.pending ?? 0), false],
          ['Nonaktif', numFmt(d.nonaktif ?? 0), false],
          ['Ditolak', numFmt(d.ditolak ?? 0), false],
          ['Total Akun', numFmt(val)],
        ],
      };
    })(),
  ].filter(Boolean);

  const hasPenjualanGroup =
    penjualanKpis.length > 0 ||
    canWidget('totalStatusPenjualan') ||
    canWidget('trenPenjualan') ||
    canWidget('perbandinganDealer') ||
    canWidget('topMotor');

  const hasPembayaranGroup =
    pembayaranKpis.length > 0 ||
    canWidget('breakdownPembayaran') ||
    canWidget('fakturMenungguPembayaran');

  const hasStokGroup =
    stokKpis.length > 0 ||
    canWidget('stokMotor') ||
    canWidget('perubahanHarga') ||
    canWidget('stokMenipis');

  const dealerRows = pickList(widgets.perbandinganDealer, ['dealers']);

  const topMotorRows = pickList(widgets.topMotor, ['motors']).filter((m) =>
    !motorQuery.trim()
      ? true
      : `${m.market_name ?? m.motor_name ?? ''} ${m.item_code ?? ''} ${m.color_description ?? ''}`
          .toLowerCase()
          .includes(motorQuery.trim().toLowerCase()),
  );

  const fakturRows = pickList(widgets.fakturMenungguPembayaran, ['fakturs', 'penjualan']).filter((f) =>
    !fakturQuery.trim()
      ? true
      : `${f.no_faktur ?? ''} ${f.no_spk ?? ''} ${f.pembeli?.konsumen_name ?? f.konsumen_name ?? ''}`
          .toLowerCase()
          .includes(fakturQuery.trim().toLowerCase()),
  );

  if (loading && Object.keys(widgets).length === 0) {
    return <Loading rows={4} />;
  }

  return (
    <>
      {hasPenjualanGroup && (
        <section className="dash-section-group">
          <div className="dash-section-title">
            <Icon name="chart" size={16} />
            <h2>Penjualan & Performa</h2>
          </div>
          <KpiGrid cards={penjualanKpis} onSelect={onSelect} onInfo={setInfoModal} />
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
                    setInfoModal({
                      ...info,
                      infoItems: statusRows.map((r) => [r.label, numFmt(r.value), r.label === 'Total Transaksi']),
                    })
                  }
                  onItemClick={(item) => onSelect(MENU_PENJUALAN, { status: item.status })}
                  onAction={() => onSelect(MENU_PENJUALAN)}
                />
              );
            })()}

            {canWidget('trenPenjualan') && (
              <TrenPenjualanCard
                raw={widgets.trenPenjualan}
                trenFilters={trenFilters}
                onChangeTrenFilters={onChangeTrenFilters}
                onInfo={setInfoModal}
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
                        setInfoModal({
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
                ) : (
                  dealerRows.slice(0, 6).map((d, i) => {
                    const omzet = d.total_omzet ?? 0;
                    return (
                      <button
                        type="button"
                        key={d.dealer_id ?? i}
                        id={`btn-perbandingan-dealer-${d.dealer_id ?? i}`}
                        data-testid={`button-perbandingan-dealer-${d.dealer_id ?? i}`}
                        className="dash-row dash-row-compact dash-row-clickable"
                        title={`Lihat penjualan ${d.dealer_name ?? ''}`}
                        onClick={() => onSelect(MENU_PENJUALAN, { dealerId: d.dealer_id })}
                      >
                        <span className="dash-row-icon"><Icon name="store" size={14} /></span>
                        <div className="dash-row-body">
                          <span>{d.dealer_name ?? '-'}</span>
                          <small>{d.dealer_code ? `${d.dealer_code} · ` : ''}{numFmt(d.jumlah_unit ?? 0)} unit</small>
                        </div>
                        <strong className="dash-row-right" title={rupiah(omzet)}>
                          {compactRupiah(omzet)}
                        </strong>
                      </button>
                    );
                  })
                )}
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
                        setInfoModal({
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
                <input
                  type="search"
                  className="dash-input dash-widget-search"
                  value={motorQuery}
                  onChange={(e) => setMotorQuery(e.target.value)}
                  placeholder="Cari model atau kode motor..."
                />
                {topMotorRows.length === 0 ? (
                  <p className="dash-empty">Belum ada data motor terlaris.</p>
                ) : (
                  topMotorRows.slice(0, 6).map((m, i) => (
                    <div className="dash-row dash-row-compact" key={m.item_code ?? m.id ?? i}>
                      <span className="dash-row-icon"><Icon name="motorcycle" size={14} /></span>
                      <div className="dash-row-body">
                        <span>{m.market_name ?? '-'}</span>
                        <small>{m.color_description ?? m.item_code ?? ''}</small>
                      </div>
                      <strong className="dash-row-right">
                        {numFmt(m.jumlah_terjual ?? 0)} unit
                      </strong>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {hasPembayaranGroup && (
        <section className="dash-section-group">
          <div className="dash-section-title">
            <Icon name="dollar" size={16} />
            <h2>Pembayaran & Kwitansi</h2>
          </div>
          <KpiGrid cards={pembayaranKpis} onSelect={onSelect} onInfo={setInfoModal} />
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
                    setInfoModal({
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
                        setInfoModal({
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
      )}

      {hasStokGroup && (
        <section className="dash-section-group">
          <div className="dash-section-title">
            <Icon name="box" size={16} />
            <h2>Stok, Distribusi & Harga Motor</h2>
          </div>
          <KpiGrid cards={stokKpis} onSelect={onSelect} onInfo={setInfoModal} />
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
                    setInfoModal({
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
                    setInfoModal({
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
                onInfo={setInfoModal}
                onViewAll={() => onSelect(MENU_MOTOR)}
              />
            )}
          </div>
        </section>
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

      {infoModal && (
        <DetailModal
          title={`Informasi — ${infoModal.title}`}
          items={[
            ['Keterangan', infoModal.desc || '-', false],
            ...(infoModal.fullValue ? [['Nilai Lengkap', infoModal.fullValue]] : []),
            ['Filter Dealer', dealerName || 'Semua Dealer', false],
            [
              'Periode Tanggal',
              filters?.tanggal_dari || filters?.tanggal_sampai
                ? `${filters.tanggal_dari || '...'} s/d ${filters.tanggal_sampai || '...'}`
                : 'Semua Tanggal',
              false,
            ],
            ...(infoModal.infoItems
              ? infoModal.infoItems
              : infoModal.raw && typeof unwrap(infoModal.raw) === 'object' && !Array.isArray(unwrap(infoModal.raw))
                ? Object.entries(unwrap(infoModal.raw))
                    .filter(([, v]) => typeof v !== 'object' || v === null)
                    .map(([k, v]) => {
                      const isNum =
                        typeof v === 'number' ||
                        (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v)));
                      const isMoney = /(harga|bayar|omzet|diskon|nominal|tagihan|uang|nilai)/i.test(k);
                      const formatted = isNum
                        ? isMoney
                          ? rupiah(v)
                          : numFmt(v)
                        : String(v ?? '-');
                      return [labelize(k), formatted, false];
                    })
                : []),
          ]}
          onClose={() => setInfoModal(null)}
        />
      )}
    </>
  );
}
