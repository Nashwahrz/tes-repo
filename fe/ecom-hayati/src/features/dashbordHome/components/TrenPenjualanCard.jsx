import { useEffect, useMemo, useState } from 'react';
import Icon from '../../../shared/components/Icon';
import { SearchableFilterSelect } from '../../motor/components/MotorFilterToolbar';

const rupiah = (n) => `Rp ${new Intl.NumberFormat('id-ID').format(Number(n) || 0)}`;
const numFmt = (n) => new Intl.NumberFormat('id-ID').format(Number(n) || 0);
const compactRupiah = (n) => {
  const v = Number(n) || 0;
  const abs = Math.abs(v);
  if (abs >= 1_000_000_000) return `Rp ${(v / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} M`;
  if (abs >= 1_000_000) return `Rp ${(v / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} Jt`;
  return rupiah(v);
};

const NAMA_BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const formatBulanTahun = (ym) => {
  const [y, m] = String(ym ?? '').split('-');
  const idx = Number(m) - 1;
  if (!y || idx < 0 || idx > 11) return ym;
  return `${NAMA_BULAN[idx]} ${y}`;
};

const formatTopPeriodeLabel = (series, activePeriode) => {
  if (!series.length) return '';
  if (activePeriode === 'harian') {
    const months = [...new Set(series.map((s) => String(s.periode ?? '').slice(0, 7)).filter(Boolean))];
    if (!months.length) return '';
    return months.length === 1
      ? formatBulanTahun(months[0])
      : `${formatBulanTahun(months[0])} – ${formatBulanTahun(months[months.length - 1])}`;
  }
  if (activePeriode === 'bulanan') {
    const years = [...new Set(series.map((s) => String(s.periode ?? '').slice(0, 4)).filter(Boolean))];
    if (!years.length) return '';
    return years.length === 1 ? `Tahun ${years[0]}` : `Tahun ${years[0]} – ${years[years.length - 1]}`;
  }
  return '';
};

const formatAxisLabel = (periodeStr, activePeriode) => {
  const parts = String(periodeStr ?? '').split('-');
  if (activePeriode === 'harian' && parts.length === 3) return parts[2];
  if (activePeriode === 'bulanan' && parts.length >= 2) return parts[1];
  return periodeStr;
};

export default function TrenPenjualanCard({
  raw,
  trenFilters = { periode: 'harian', market_name: '', warna: '', tanggal_dari: '', tanggal_sampai: '' },
  onChangeTrenFilters,
  onInfo,
  onViewAll,
}) {
  const periode = trenFilters.periode || 'harian';
  const selectedMotor = trenFilters.market_name || '';
  const selectedWarna = trenFilters.warna || '';
  const dateFrom = trenFilters.tanggal_dari || '';
  const dateTo = trenFilters.tanggal_sampai || '';

  const [knownMotors, setKnownMotors] = useState([]);
  const [knownWarnasByMotor, setKnownWarnasByMotor] = useState({});
  const [metric, setMetric] = useState('omzet'); // 'omzet' | 'unit'
  const [activeIdx, setActiveIdx] = useState(null);

  const rows = useMemo(() => (Array.isArray(raw?.data) ? raw.data : []), [raw]);

  useEffect(() => {
    if (!rows.length) return;
    setKnownMotors((prev) => {
      const set = new Set(prev);
      rows.forEach((r) => (r.motor ?? []).forEach((m) => m.market_name && set.add(m.market_name)));
      return [...set].sort((a, b) => a.localeCompare(b, 'id'));
    });
    setKnownWarnasByMotor((prev) => {
      const next = { ...prev };
      rows.forEach((r) =>
        (r.motor ?? []).forEach((m) => {
          if (!m.market_name) return;
          const set = new Set(next[m.market_name] ?? []);
          (m.warna ?? []).forEach((w) => w.color_description && set.add(w.color_description));
          next[m.market_name] = [...set].sort((a, b) => a.localeCompare(b, 'id'));
        }),
      );
      return next;
    });
  }, [rows]);

  const motorOptions = knownMotors;

  const warnaOptions = useMemo(() => {
    if (selectedMotor) {
      return knownWarnasByMotor[selectedMotor] ?? [];
    }
    const set = new Set();
    Object.values(knownWarnasByMotor).forEach((list) => list.forEach((w) => set.add(w)));
    return [...set].sort((a, b) => a.localeCompare(b, 'id'));
  }, [knownWarnasByMotor, selectedMotor]);

  const series = useMemo(
    () =>
      rows.map((r) => ({
        periode: r.periode,
        unit: Number(r.total_terjual ?? 0),
        omzet: Number(r.total_omzet ?? 0),
        motor: r.motor ?? [],
      })),
    [rows],
  );

  const totalUnit = series.reduce((s, x) => s + x.unit, 0);
  const totalOmzet = series.reduce((s, x) => s + x.omzet, 0);

  const W = 560;
  const H = 190;
  const PAD_X = 36;
  const PAD_Y = 22;
  const innerW = W - PAD_X * 2;
  const innerH = H - PAD_Y * 2;

  const values = series.map((s) => (metric === 'omzet' ? s.omzet : s.unit));
  const maxVal = Math.max(1, ...values);

  const points = series.map((s, idx) => {
    const x =
      series.length === 1
        ? PAD_X + innerW / 2
        : PAD_X + (idx / Math.max(series.length - 1, 1)) * innerW;
    const val = metric === 'omzet' ? s.omzet : s.unit;
    const y = PAD_Y + innerH - (val / maxVal) * innerH;
    return { x, y, ...s };
  });

  const polylinePts = points.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPath =
    points.length > 0
      ? `M ${points[0].x},${PAD_Y + innerH} L ${points.map((p) => `${p.x},${p.y}`).join(' L ')} L ${points[points.length - 1].x},${PAD_Y + innerH} Z`
      : '';

  const activePeriode = raw?.periode ?? periode;
  const topPeriodeLabel = formatTopPeriodeLabel(series, activePeriode);
  const hovered = activeIdx != null ? points[activeIdx] : points[points.length - 1] ?? null;

  const buildInfoItems = () => {
    const items = [
      ['Periode Tampilan', (raw?.periode ?? periode).toUpperCase(), false],
      ['Dari Tanggal', dateFrom || 'Semua', false],
      ['Sampai Tanggal', dateTo || 'Semua', false],
      ['Filter Motor', selectedMotor || 'Semua Motor', false],
      ['Filter Warna', selectedWarna || 'Semua Warna', false],
      ['Total Unit Terjual', `${numFmt(totalUnit)} unit`],
      ['Total Omzet', rupiah(totalOmzet)],
    ];
    series.forEach((s) => {
      const motorSummary = (s.motor ?? [])
        .map((m) => {
          const warnaTxt = (m.warna ?? [])
            .map((w) => `${w.color_description} (${w.jumlah_terjual})`)
            .join(', ');
          return `${m.market_name}: ${m.jumlah_terjual} unit${warnaTxt ? ` [${warnaTxt}]` : ''}`;
        })
        .join(' | ');
      items.push([
        s.periode,
        `${numFmt(s.unit)} unit · ${rupiah(s.omzet)}${motorSummary ? ` — ${motorSummary}` : ''}`,
        false,
      ]);
    });
    return items;
  };

  return (
    <div className="dash-card dash-card-wide">
      <div className="dash-card-head">
        <h3>
          <Icon name="chart" size={17} /> Tren Penjualan
          <button
            id="btn-tren-info"
            data-testid="button-info-tren-penjualan"
            type="button"
            className="motor-info-btn"
            title="Info Tren Penjualan"
            aria-label="Info Tren Penjualan"
            onClick={() =>
              onInfo({
                title: 'Tren Penjualan',
                desc: 'Grafik garis perkembangan unit terjual dan omzet penjualan berdasarkan periode, model motor, dan warna.',
                infoItems: buildInfoItems(),
              })
            }
          >
            i
          </button>
        </h3>
        <button
          id="btn-tren-lihat-semua"
          data-testid="button-lihat-semua-tren-penjualan"
          type="button"
          className="dash-link"
          onClick={onViewAll}
        >
          Lihat semua
        </button>
      </div>

      <div className="dash-tren-filters">
        <div className="dash-tren-filter-group">
          <span className="dash-tren-filter-label">Periode &amp; Tanggal</span>
          <div className="dash-tren-filter-controls">
            <div className="motor-filter-group">
              <select
                id="tren-filter-periode"
                data-testid="select-tren-periode"
                className="dash-input dash-select-filter"
                value={periode}
                aria-label="Periode tren"
                onChange={(e) => {
                  setActiveIdx(null);
                  onChangeTrenFilters?.((prev) => ({ ...prev, periode: e.target.value }));
                }}
              >
                <option value="harian">Periode: Harian</option>
                <option value="bulanan">Periode: Bulanan</option>
              </select>
              {periode !== 'harian' && (
                <button
                  id="btn-clear-tren-periode"
                  type="button"
                  data-testid="button-clear-tren-periode"
                  className="motor-filter-clear"
                  title="Reset periode ke harian"
                  aria-label="Reset periode ke harian"
                  onClick={() => {
                    setActiveIdx(null);
                    onChangeTrenFilters?.((prev) => ({ ...prev, periode: 'harian' }));
                  }}
                >
                  <Icon name="close" size={15} strokeWidth={2.2} />
                </button>
              )}
            </div>

            <div className="motor-filter-group">
              <input
                id="tren-date-from"
                data-testid="input-tren-date-from"
                type="date"
                className="dash-input dash-select-filter"
                value={dateFrom}
                max={dateTo || undefined}
                aria-label="Dari tanggal tren"
                onChange={(e) => {
                  setActiveIdx(null);
                  onChangeTrenFilters?.((prev) => ({ ...prev, tanggal_dari: e.target.value }));
                }}
              />
              {dateFrom && (
                <button
                  id="btn-clear-tren-date-from"
                  type="button"
                  data-testid="button-clear-tren-date-from"
                  className="motor-filter-clear"
                  title="Hapus filter dari tanggal"
                  aria-label="Hapus filter dari tanggal"
                  onClick={() => {
                    setActiveIdx(null);
                    onChangeTrenFilters?.((prev) => ({ ...prev, tanggal_dari: '' }));
                  }}
                >
                  <Icon name="close" size={15} strokeWidth={2.2} />
                </button>
              )}
            </div>

            <div className="motor-filter-group">
              <input
                id="tren-date-to"
                data-testid="input-tren-date-to"
                type="date"
                className="dash-input dash-select-filter"
                value={dateTo}
                min={dateFrom || undefined}
                aria-label="Sampai tanggal tren"
                onChange={(e) => {
                  setActiveIdx(null);
                  onChangeTrenFilters?.((prev) => ({ ...prev, tanggal_sampai: e.target.value }));
                }}
              />
              {dateTo && (
                <button
                  id="btn-clear-tren-date-to"
                  type="button"
                  data-testid="button-clear-tren-date-to"
                  className="motor-filter-clear"
                  title="Hapus filter sampai tanggal"
                  aria-label="Hapus filter sampai tanggal"
                  onClick={() => {
                    setActiveIdx(null);
                    onChangeTrenFilters?.((prev) => ({ ...prev, tanggal_sampai: '' }));
                  }}
                >
                  <Icon name="close" size={15} strokeWidth={2.2} />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="dash-tren-filter-group">
          <span className="dash-tren-filter-label">Motor &amp; Warna</span>
          <div className="dash-tren-filter-controls">
            <SearchableFilterSelect
              value={selectedMotor}
              options={motorOptions}
              placeholder="Semua Motor"
              searchPlaceholder="Cari nama motor..."
              clearLabel="Hapus filter motor"
              testId="select-tren-motor"
              onChange={(val) => {
                setActiveIdx(null);
                onChangeTrenFilters?.((prev) => ({ ...prev, market_name: val, warna: '' }));
              }}
            />

            <SearchableFilterSelect
              value={selectedWarna}
              options={warnaOptions}
              placeholder="Semua Warna"
              searchPlaceholder="Cari warna..."
              clearLabel="Hapus filter warna"
              testId="select-tren-warna"
              onChange={(val) => {
                setActiveIdx(null);
                onChangeTrenFilters?.((prev) => ({ ...prev, warna: val }));
              }}
            />
          </div>
        </div>

        <div className="dash-tren-filter-group">
          <span className="dash-tren-filter-label">Tampilan Grafik</span>
          <div className="dash-tren-filter-controls">
            <select
              id="tren-filter-metric"
              data-testid="select-tren-metric"
              className="dash-input dash-select-filter"
              value={metric}
              aria-label="Metrik grafik"
              onChange={(e) => setMetric(e.target.value)}
            >
              <option value="omzet">Tampilkan: Omzet (Rp)</option>
              <option value="unit">Tampilkan: Jumlah Unit</option>
            </select>
          </div>
        </div>
      </div>

      {series.length === 0 ? (
        <p className="dash-empty">Belum ada data tren penjualan pada filter ini.</p>
      ) : (
        <>
          {topPeriodeLabel && (
            <div
              data-testid="tren-periode-header"
              className="dash-tren-periode-header"
            >
              {topPeriodeLabel}
            </div>
          )}
          <div className="dash-linechart-wrap">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="dash-linechart-svg"
              role="img"
              aria-label="Grafik garis tren penjualan"
            >
              <defs>
                <linearGradient id="trenAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#dc5200" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#dc5200" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {[0, 0.5, 1].map((ratio) => {
                const y = PAD_Y + innerH * (1 - ratio);
                const tickVal = maxVal * ratio;
                return (
                  <g key={ratio}>
                    <line
                      x1={PAD_X}
                      y1={y}
                      x2={W - PAD_X}
                      y2={y}
                      stroke="#e2e8f0"
                      strokeDasharray="3 3"
                    />
                    <text x={PAD_X - 6} y={y + 3} textAnchor="end" fontSize="9.5" fill="#64748b">
                      {metric === 'omzet' ? compactRupiah(tickVal).replace('Rp ', '') : numFmt(Math.round(tickVal))}
                    </text>
                  </g>
                );
              })}

              {areaPath && <path d={areaPath} fill="url(#trenAreaGrad)" />}
              {points.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#dc5200"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={polylinePts}
                />
              )}

              {points.map((p, idx) => {
                const isActive = hovered?.periode === p.periode;
                return (
                  <g
                    key={p.periode}
                    className="dash-linechart-point"
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => setActiveIdx(idx)}
                  >
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={isActive ? 6 : 4}
                      fill={isActive ? '#b32400' : '#dc5200'}
                      stroke="#fff"
                      strokeWidth="2"
                    />
                    <text
                      x={p.x}
                      y={H - 4}
                      textAnchor="middle"
                      fontSize="9.5"
                      fill="#475569"
                    >
                      {formatAxisLabel(p.periode, activePeriode)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {hovered && (
            <div className="dash-linechart-detail">
              <div>
                <strong>{hovered.periode}</strong>
                <span> · {numFmt(hovered.unit)} unit · {rupiah(hovered.omzet)}</span>
              </div>
              {hovered.motor.length > 0 && (
                <div className="dash-linechart-motors">
                  {hovered.motor.map((m) => (
                    <span key={m.market_name} className="dash-tag">
                      {m.market_name} ({m.jumlah_terjual} unit · {compactRupiah(m.total_omzet)})
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
