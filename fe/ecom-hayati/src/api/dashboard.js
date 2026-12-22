import api from './axios';

const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  );

const fetchWidget = async (path, params = {}) =>
  (await api.get(`/dashboard/${path}`, { params: cleanParams(params) })).data;

export const getDashboardTotalTransaksiPenjualan = (params) =>
  fetchWidget('total-transaksi-penjualan', params);

export const getDashboardTotalOmzet = (params) =>
  fetchWidget('total-omzet', params);

export const getDashboardTotalDealer = (params) =>
  fetchWidget('total-dealer', params);

export const getDashboardTotalAkun = (params) =>
  fetchWidget('total-akun', params);

export const getDashboardTotalKonsumen = (params) =>
  fetchWidget('total-konsumen', params);

export const getDashboardDiskon = (params) =>
  fetchWidget('diskon', params);

export const getDashboardTotalDistribusiUnit = (params) =>
  fetchWidget('total-distribusi-unit', params);

export const getDashboardTotalKwitansi = (params) =>
  fetchWidget('total-kwitansi', params);

export const getDashboardTotalStatusPenjualan = (params) =>
  fetchWidget('total-status-penjualan', params);

export const getDashboardTrenPenjualan = (params) =>
  fetchWidget('tren-penjualan', params);

export const getDashboardPerbandinganDealer = (params) =>
  fetchWidget('perbandingan-dealer', params);

export const getDashboardTopMotor = (params) =>
  fetchWidget('top-motor', params);

export const getDashboardBreakdownPembayaran = (params) =>
  fetchWidget('breakdown-pembayaran', params);

export const getDashboardStokMotor = (params) =>
  fetchWidget('stok-motor', params);

export const getDashboardPerubahanHarga = (params) =>
  fetchWidget('perubahan-harga', params);

export const getDashboardStokMenipis = (params) =>
  fetchWidget('stok-menipis', params);

export const getDashboardFakturMenungguPembayaran = (params) =>
  fetchWidget('faktur-menunggu-pembayaran', params);

export const DASHBOARD_WIDGETS = [
  { key: 'totalTransaksiPenjualan', perm: 'dashboard.total-transaksi-penjualan', fn: getDashboardTotalTransaksiPenjualan },
  { key: 'totalOmzet', perm: 'dashboard.total-omzet', fn: getDashboardTotalOmzet },
  { key: 'totalDealer', perm: 'dashboard.total-dealer', fn: getDashboardTotalDealer },
  { key: 'totalAkun', perm: 'dashboard.total-akun', fn: getDashboardTotalAkun },
  { key: 'totalKonsumen', perm: 'dashboard.total-konsumen', fn: getDashboardTotalKonsumen },
  { key: 'diskon', perm: 'dashboard.diskon', fn: getDashboardDiskon },
  { key: 'totalDistribusiUnit', perm: 'dashboard.total-distribusi-unit', fn: getDashboardTotalDistribusiUnit },
  { key: 'totalKwitansi', perm: 'dashboard.total-kwitansi', fn: getDashboardTotalKwitansi },
  { key: 'totalStatusPenjualan', perm: 'dashboard.total-status-penjualan', fn: getDashboardTotalStatusPenjualan },
  { key: 'trenPenjualan', perm: 'dashboard.tren-penjualan', fn: getDashboardTrenPenjualan },
  { key: 'perbandinganDealer', perm: 'dashboard.perbandingan-dealer', fn: getDashboardPerbandinganDealer },
  { key: 'topMotor', perm: 'dashboard.top-motor', fn: getDashboardTopMotor },
  { key: 'breakdownPembayaran', perm: 'dashboard.breakdown-pembayaran', fn: getDashboardBreakdownPembayaran },
  { key: 'stokMotor', perm: 'dashboard.stok-motor', fn: getDashboardStokMotor },
  { key: 'perubahanHarga', perm: 'dashboard.perubahan-harga', fn: getDashboardPerubahanHarga },
  { key: 'stokMenipis', perm: 'dashboard.stok-menipis', fn: getDashboardStokMenipis },
  { key: 'fakturMenungguPembayaran', perm: 'dashboard.faktur-menunggu-pembayaran', fn: getDashboardFakturMenungguPembayaran },
];
