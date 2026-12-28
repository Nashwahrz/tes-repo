const AXIS_TEXT_STYLE = {
  fontSize: 11,
  color: '#64748b',
};

const LABEL_TEXT_STYLE = {
  fontSize: 11,
  color: '#334155',
};

const GRIDLINES_STYLE = {
  color: '#f1f5f9',
};

const compactAxisValue = (v) => {
  const n = Number(v) || 0;
  if (n === 0) return '0';
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000_000) {
    return `${(n / 1_000_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} T`;
  }
  if (abs >= 1_000_000_000) {
    return `${(n / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} M`;
  }
  if (abs >= 1_000_000) {
    return `${(n / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} Jt`;
  }
  if (abs >= 1_000) {
    return `${(n / 1_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} Rb`;
  }
  return String(n);
};

export const buildRupiahTicks = (values = [], steps = 4) => {
  const max = Math.max(0, ...values.map((v) => Number(v) || 0));
  if (max === 0) return [{ v: 0, f: '0' }];
  const rawStep = max / steps;
  const pow = 10 ** Math.floor(Math.log10(rawStep));
  const norm = rawStep / pow;
  const niceMult = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  const step = niceMult * pow;
  const top = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = 0; v <= top; v += step) {
    ticks.push({ v, f: compactAxisValue(v) });
  }
  return ticks;
};

export const BASE_CHART_OPTIONS = {
  legend: { position: 'none' },
  backgroundColor: 'transparent',
};

export const getPerbandinganDealerChartOptions = (values = []) => ({
  ...BASE_CHART_OPTIONS,
  colors: ['#dc5200'],
  vAxis: {
    minValue: 0,
    ticks: buildRupiahTicks(values),
    textStyle: AXIS_TEXT_STYLE,
    gridlines: GRIDLINES_STYLE,
  },
  hAxis: {
    textStyle: LABEL_TEXT_STYLE,
  },
  chartArea: { left: 56, right: 16, top: 18, bottom: 36 },
  bar: { groupWidth: '46%' },
});

export const TOP_MOTOR_CHART_OPTIONS = {
  ...BASE_CHART_OPTIONS,
  colors: ['#ea580c'],
  hAxis: {
    minValue: 0,
    format: '0',
    textStyle: AXIS_TEXT_STYLE,
    gridlines: GRIDLINES_STYLE,
  },
  vAxis: {
    textStyle: LABEL_TEXT_STYLE,
  },
  chartArea: { left: 140, right: 24, top: 14, bottom: 28 },
  bar: { groupWidth: '58%' },
};

export const getTrenPenjualanChartOptions = (metric = 'omzet', values = []) => ({
  ...BASE_CHART_OPTIONS,
  colors: ['#dc5200'],
  areaOpacity: 0.16,
  lineWidth: 2.5,
  pointSize: 6,
  vAxis: {
    ...(metric === 'omzet' ? { ticks: buildRupiahTicks(values) } : { format: '0' }),
    minValue: 0,
    textStyle: AXIS_TEXT_STYLE,
    gridlines: GRIDLINES_STYLE,
  },
  hAxis: {
    textStyle: LABEL_TEXT_STYLE,
  },
  chartArea: { left: 64, right: 20, top: 18, bottom: 36 },
});
