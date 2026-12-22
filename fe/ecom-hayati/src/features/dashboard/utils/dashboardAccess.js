import {
  MENU_HOME,
  MENU_MOTOR,
  MENU_PENJUALAN,
  MENU_DEALER,
  MENU_KONSUMEN,
  MENU_KWITANSI,
  MENU_PEMBAYARAN,
  MENU_ACC,
  MENU_ROLE,
  MENU_WHITELIST,
  MENU_SMTP,
  MENU_URLIP,
  MENU_OCR,
  MENU_RATELIMIT,
  MENU_LOG,
  MENU_AGAMA,
  MENU_PEKERJAAN,
  MENU_PROVINSI,
  MENU_KABUPATEN,
  MENU_KECAMATAN,
  MENU_KELURAHAN,
} from './menuPaths';
import { MENU_URL } from './navConfig';
import { availableLogSources } from '../../../api/activityLogs';

export const EMPTY_ACCESS = { menus: [], permissions: [] };

export function deriveAccess(access) {
  const hasMenu = (url) => access.menus.includes(url);
  const can = (perm) => access.permissions.includes(perm);
  // Wilayah punya menu/permission sendiri di BE (provinsis, kabupaten-kotas, kecamatans, kelurahans)
  const canWil = (url) => hasMenu(url) && can(`${url}.lihat`);

  const canDealer = hasMenu('dealers') && can('dealers.lihat');
  const canUsers = hasMenu('users') && can('users.lihat');
  const canSales = hasMenu('penjualan') && can('penjualan.lihat');
  const canPembayaran =
    hasMenu('penjualan') &&
    (can('penjualan.lihat') || can('pembayaran.cek-faktur') || can('pembayaran.bayar'));
  const canKwitansi = hasMenu('penjualan') && can('kwitansi.lihat');
  const canKonsumen = hasMenu('konsumens') && (can('konsumens.lihat') || can('konsumens.lihat-dealer') || can('konsumens.lihat-semua'));
  // Menu Pengguna & Akses cukup users.lihat; tombol setujui/tolak/atur hanya muncul bila users.aktivasi dicentang
  const canAcc = canUsers;
  const canActivate = canAcc && can('users.aktivasi');
  const canRoleMenu = hasMenu('role-menus') && can('role-menus.kelola');
  const canRolePerm = hasMenu('role-menus') && can('role-permissions.kelola');
  const canRole = canRoleMenu || canRolePerm;
  const canWhitelist = hasMenu('email-whitelists') && can('email-whitelists.lihat');
  const canUrlIp = hasMenu('url-ip-logins') && can('url-ip-logins.lihat');
  const canOcr = hasMenu('app-key-ocrs') && can('app-key-ocrs.lihat');
  const canSmtp = hasMenu('email-smtps') && can('email-smtps.lihat');
  const canLoginLog = hasMenu('log-users') && can('log-users.lihat');
  const canKonsumenLog = hasMenu('konsumens') && can('konsumens.logs');
  const canOtpLog = hasMenu('log-otps') && can('log-otps.lihat');
  const logSources = availableLogSources(hasMenu, can); // log perubahan data lain (dealer, master, wilayah, pengaturan, role)
  const canLog = canLoginLog || canKonsumenLog || canOtpLog || logSources.length > 0;
  const canRateLimit = hasMenu('configurasi-rate-limits') && can('configurasi-rate-limits.lihat');
  const canAgama = hasMenu('agamas') && can('agamas.lihat');
  const canPekerjaan = hasMenu('pekerjaans') && can('pekerjaans.lihat');
  const canVerifyKonsumen = canKonsumen && can('konsumens.aktivasi');
  const canMotor = {
    importMotor: can('motors.tambah'),
    exportMotor: can('motors.lihat'),
    lihatMotor: can('motors.lihat'),
    lihatUnit: can('motor-units.lihat') || can('motors.lihat') || can('motor-stocks.lihat') || can('motor-units.distribute') || can('motor-units.shipping-lists') || can('motor-units.logs'),
    lihatUnitList: can('motor-units.lihat'),
    lihatDealerUnit: can('dealers.lihat'),
    lihatStock: can('motors.lihat') || can('motor-stocks.lihat'),
    lihatDistributionHistory: can('motor-units.distribute-lihat'),
    downloadDistributionPdf: can('motor-units.distribute-pdf'),
    confirmDistribution: can('motor-units.konfirmasi-datang'),
    returnDistribution: can('motor-units.retur'),
    confirmUnitReturns: can('motor-units.konfirmasi-rusak'),
    rejectUnitReturns: can('motor-units.tolak-rusak'),
    lihatHistoryImportMotor: can('motor-units.shipping-lists'),
    lihatUnitDistribute: can('motor-units.distribute-lihat'),
    lihatUnitLog: can('motor-units.logs'),
    importUnit: can('motor-units.tambah'),
    exportUnit: can('motor-units.lihat'),
    createUnit: can('motor-units.tambah'),
    distributeUnit: can('motor-units.distribute'),
    lihatPrice: can('motors.lihat') || can('motor-prices.lihat'),
    exportPrice: can('motors.lihat') || can('motor-prices.lihat'),
    importPrice: can('motors.tambah') || can('motor-prices.tambah'),
    exportUnit: can('motor-prices.lihat') || can('motors.lihat'),
    createPrice: can('motors.tambah') || can('motor-prices.tambah'),
    updatePrice: can('motors.ubah') || can('motor-prices.ubah'),
    lihatPerubahanHarga: can('motor-price-changes.lihat'),
    createPerubahanHarga: can('motor-price-changes.tambah'),
    approvePerubahanHarga: can('motor-price-changes.approve'),
  };

  const menus = [
    ...(hasMenu(MENU_URL[MENU_HOME]) ? [MENU_HOME] : []),
    ...(hasMenu(MENU_URL[MENU_MOTOR]) ? [MENU_MOTOR] : []),
    ...(canSales ? [MENU_PENJUALAN] : []),
    ...(canPembayaran ? [MENU_PEMBAYARAN] : []),
    ...(canKwitansi ? [MENU_KWITANSI] : []),
    ...(canDealer ? [MENU_DEALER] : []),
    ...(canKonsumen ? [MENU_KONSUMEN] : []),
    ...(canAcc ? [MENU_ACC] : []),
    ...(canRole ? [MENU_ROLE] : []),
    ...(canWhitelist ? [MENU_WHITELIST] : []),
    ...(canSmtp ? [MENU_SMTP] : []),
    ...(canUrlIp ? [MENU_URLIP] : []),
    ...(canOcr ? [MENU_OCR] : []),
    ...(canRateLimit ? [MENU_RATELIMIT] : []),
    ...(canLog ? [MENU_LOG] : []),
    ...(canAgama ? [MENU_AGAMA] : []),
    ...(canPekerjaan ? [MENU_PEKERJAAN] : []),
    ...(canWil('provinsis') ? [MENU_PROVINSI] : []),
    ...(canWil('kabupaten-kotas') ? [MENU_KABUPATEN] : []),
    ...(canWil('kecamatans') ? [MENU_KECAMATAN] : []),
    ...(canWil('kelurahans') ? [MENU_KELURAHAN] : []),
  ];

  return {
    hasMenu,
    can,
    menus,
    canDealer,
    canUsers,
    canSales,
    canPembayaran,
    canKwitansi,
    canKonsumen,
    canAcc,
    canActivate,
    canRoleMenu,
    canRolePerm,
    canRole,
    canWhitelist,
    canUrlIp,
    canOcr,
    canSmtp,
    canLoginLog,
    canKonsumenLog,
    canOtpLog,
    canLog,
    logSources,
    canRateLimit,
    canVerifyKonsumen,
    canMotor,
  };
}
