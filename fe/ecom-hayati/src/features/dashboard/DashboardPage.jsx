// src/features/dashboard/DashboardPage.jsx
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { logoutUser, getKonsumenStatusTotals } from '../../api/authServices';
import {
  MENU_HOME, MENU_MOTOR, MENU_PENJUALAN, MENU_DEALER, MENU_KONSUMEN, MENU_KWITANSI, MENU_PEMBAYARAN, MENU_ACC, MENU_ROLE, MENU_WHITELIST, MENU_SMTP, MENU_URLIP, MENU_OCR, MENU_RATELIMIT, MENU_LOG, MENU_KECAMATAN, MENU_KELURAHAN, MASTER_MENUS, MENU_PATHS, menuFromPath,
} from './utils/menuPaths';
import Loading from '../../shared/components/Loading';
import Icon from '../../shared/components/Icon';
import Sidebar from './components/Sidebar';
import HomeView from '../dashbordHome/components/HomeView';
import ConfirmModal from '../../shared/components/ConfirmModal';
import { NAV } from './utils/navConfig';
import { clearCache } from './utils/dashboardCache';
import { queryClient } from '../../api/queryClient';
import { deriveAccess } from './utils/dashboardAccess';
import { useDashboardData } from './hooks/useDashboardData';
import { useChangeWatcher, accSig, konsumenSig } from './hooks/useChangeWatcher';
import { useIdleLogout } from './hooks/useIdleLogout';
import { SALES_PROTOTYPE, salesFor } from '../penjualan/utils/salesPrototype';
import './styles/dashboard.css';
import './styles/sidebar.css';
import '../../shared/styles/toast.css';
import '../../shared/styles/loading.css';
import '../../shared/styles/switch.css';
import '../../shared/styles/pager.css';
import '../../shared/styles/icon-button.css';
import '../../shared/styles/map.css';
import '../konsumen/styles/konsumen.css';
import '../accounts/styles/accounts.css';
import '../dealer/styles/dealer.css';
import '../dashbordHome/styles/home.css';
import '../penjualan/styles/sales.css';
import '../penjualan/styles/sales-chart.css';

const IDLE_LOGOUT_MS = 15 * 60 * 1000; // 15 menit tanpa aktivitas (token BE sendiri 30 menit)

// Panel hanya dimuat saat menunya dibuka
const AccUserPanel = lazy(() => import('../accounts/components/AccUserPanel'));
const DealerPanel = lazy(() => import('../dealer/components/DealerPanel'));
const KonsumenPanel = lazy(() => import('../konsumen/components/KonsumenPanel'));
const LogPanel = lazy(() => import('../logs/components/LogPanel'));
const PenjualanPanel = lazy(() => import('../penjualan/components/PenjualanPanel'));
const PembayaranPanel = lazy(() => import('../pembayaran/components/PembayaranPanel'));
const KwitansiNumberPanel = lazy(() => import('../pembayaran/components/KwitansiNumberPanel'));
const UrlIpLoginPanel = lazy(() => import('../settings/components/UrlIpLoginPanel'));
const AppKeyOcrPanel = lazy(() => import('../settings/components/AppKeyOcrPanel'));
const EmailSmtpPanel = lazy(() => import('../settings/components/EmailSmtpPanel'));
const EmailWhitelistPanel = lazy(() => import('../settings/components/EmailWhitelistPanel'));
const RoleAccessPanel = lazy(() => import('../accounts/components/RoleAccessPanel'));
const RateLimitPanel = lazy(() => import('../settings/components/RateLimitPanel'));
const MasterPanel = lazy(() => import('../master/components/MasterPanel'));
const MotorPanel = lazy(() => import('../motor/components/MotorPanel'));

const ROLE_ADMIN = 'Super Admin';

const readUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user'));
  } catch {
    return null;
  }
};

function DashboardPage() {
  const [user] = useState(readUser);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const data = useDashboardData(user);
  const { access, loading, selfInfo, dealers, konsumenStats, recentKonsumen } = data;
  // Akun yang emailnya belum terverifikasi (email_verification false) tidak ditampilkan di mana pun: daftar, hitungan, maupun Otorisasi Akun
  const users = useMemo(() => data.allUsers.filter((u) => u.email_verification), [data.allUsers]);
  const pending = useMemo(() => users.filter((u) => u.status === 'pending'), [users]);
  const activeCount = useMemo(() => users.filter((u) => u.status === 'aktif').length, [users]);

  // BE membatasi dealer/akun/konsumen ke dealer milik user non-Super Admin (scope per dealer).
  // Role & dealer sendiri diambil dari daftar users karena respons login hanya memuat id & email.
  const me = users.find((u) => u.id === user?.id);
  const myRole = me?.role?.name ?? selfInfo?.role ?? null;
  const myDealer = me?.dealer?.name ?? null;
  const scoped = !!me && myRole !== ROLE_ADMIN && !!me.fk_dealer;
  const isAdmin = myRole === ROLE_ADMIN;
  const myDealerId = me?.fk_dealer ?? selfInfo?.fk_dealer ?? null;
  const scopeNote = scoped ? `Data dibatasi pada dealer Anda${myDealer ? `: ${myDealer}` : ''}.` : '';

  // Penjualan: Super Admin melihat semua dealer, role lain hanya dealer miliknya. Saat ini data contoh (lihat salesPrototype.js)
  const salesRows = isAdmin ? salesFor(null) : myDealerId != null ? salesFor(myDealerId) : [];
  const salesKnown = SALES_PROTOTYPE && (isAdmin || myDealerId != null);
  const salesDealerName = isAdmin ? null : dealers.find((d) => d.id === myDealerId)?.dealer_name ?? salesRows[0]?.dealer ?? null;

  // Menu sidebar & tombol aksi mengikuti menu/permission role dari BE
  const acc = deriveAccess(access);
  const { can, menus, canDealer, canUsers, canSales, canPembayaran, canKwitansi, canKonsumen, canAcc, canActivate, canRoleMenu, canRolePerm, canRole, canWhitelist, canUrlIp, canOcr, canSmtp, canLoginLog, canKonsumenLog, canOtpLog, canLog, logSources, canRateLimit, canVerifyKonsumen, canMotor } = acc;
  // Endpoint daftar konsumen menurut permission: semua > dealer sendiri > milik sendiri
  const konsumenMode = can('konsumens.lihat-semua') ? 'all' : can('konsumens.lihat-dealer') ? 'dealer' : 'mine';

  // Kartu ringkasan hanya untuk data yang boleh dilihat role; data konsumen sudah dibatasi BE sesuai dealer user
  const baseStats = [
    ...(canDealer ? [{ label: scoped ? 'Dealer Anda' : 'Total Dealer', value: dealers.length, icon: 'store', tone: 'orange', hint: 'dealer terdaftar' }] : []),
    ...(canUsers ? [{ label: 'Akun Aktif', value: activeCount, icon: 'check', tone: 'green', hint: 'akun dapat masuk ke sistem' }] : []),
    ...(canKonsumen ? [{ label: 'Total Konsumen', value: konsumenStats.total, icon: 'id', tone: 'blue', hint: 'konsumen tercatat' }] : []),
  ];
  // Role tanpa akses dealer/akun (mis. ME, Kasir): kartu dilengkapi status konsumen agar tetap tiga
  const extraStats = canKonsumen && baseStats.length < 3 && konsumenStats.pending !== null
    ? [
      { label: 'Menunggu Verifikasi', value: konsumenStats.pending, icon: 'clock', tone: 'orange', hint: 'konsumen belum diverifikasi' },
      { label: 'Konsumen Ditolak', value: konsumenStats.ditolak, icon: 'off', tone: 'red', hint: 'perlu diinput ulang' },
    ].slice(0, 3 - baseStats.length)
    : [];
  const stats = [...baseStats, ...extraStats];

  // Lencana sidebar: jumlah data yang menunggu tindakan user ini
  const badges = {
    [MENU_ACC]: canActivate ? pending.length : 0,
    [MENU_KONSUMEN]: canVerifyKonsumen ? konsumenStats.pending ?? 0 : 0,
    [MENU_MOTOR]: can('motor-price-changes.lihat') ? data.pendingPriceChangeCount : 0,
  };

  const { changed, markSeen, consume } = useChangeWatcher({
    userId: user?.id,
    watchAcc: data.watchAcc && canAcc,
    watchKonsumen: data.watchKonsumen && canKonsumen,
    pendingUsers: data.pendingUsers,
    konsumenStatus: data.konsumenStatus,
    onAccChanged: data.reloadUsers,
  });
  const [konsumenKey, setKonsumenKey] = useState(0); // naik = panel konsumen dimuat ulang
  const [penjualanPreset, setPenjualanPreset] = useState(null);

  // Menu aktif harus masih diizinkan, kalau tidak pindah ke menu pertama (menus kosong = belum dimuat)
  const routeMenu = menuFromPath(pathname) ?? MENU_HOME;
  const menu = menus.length === 0 || menus.includes(routeMenu) ? routeMenu : menus[0];
  const setMenu = (m, opts) => {
    if (m === MENU_PENJUALAN && (opts?.dealerId !== undefined || opts?.status !== undefined)) {
      setPenjualanPreset({
        dealerId: opts?.dealerId !== undefined ? String(opts.dealerId) : undefined,
        status: opts?.status !== undefined ? String(opts.status) : undefined,
        key: Date.now(),
      });
    }
    if (pathname !== MENU_PATHS[m]) navigate(MENU_PATHS[m]);
  };

  // URL harus sama dengan menu yang benar-benar tampil (mis. path menu yang tidak diizinkan role)
  useEffect(() => {
    if (pathname !== MENU_PATHS[menu]) navigate(MENU_PATHS[menu], { replace: true });
  }, [menu, pathname, navigate]);

  // Membuka menu yang bertanda: tandai sudah dilihat dan muat ulang datanya
  const openMenu = (m) => {
    setMenu(m);
    if (consume(m) && m === MENU_KONSUMEN) setKonsumenKey((k) => k + 1);
  };

  const nav = NAV
    .map((n) => (n.group ? { ...n, items: n.items.filter((m) => menus.includes(m)) } : n))
    .filter((n) => (n.group ? n.items.length > 0 : menus.includes(n.item)))
    .flatMap((n) => (n.group && n.group !== 'Daftar Motor' && n.items.length === 1 ? [{ item: n.items[0] }] : [n]));

  // Segarkan lencana; perubahan dari user sendiri tidak ditandai
  const refreshKonsumenStats = () => {
    getKonsumenStatusTotals(konsumenMode)
      .then((t) => { markSeen(MENU_KONSUMEN, konsumenSig(t)); data.setKonsumenStatus(t); })
      .catch(() => {});
  };

  const [confirmLogout, setConfirmLogout] = useState(false);
  const handleLogout = async () => {
    // Cabut token di BE; gagal (offline/token sudah kedaluwarsa) tidak boleh menahan user keluar
    await logoutUser().catch(() => {});
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('loginAt');
    localStorage.removeItem('lastActivity');
    clearCache();
    navigate('/', { replace: true });
    queryClient.clear(); // setelah pindah halaman agar panel tidak sempat refetch
  };

  // Logout/token habis di tab lain: token hilang dari localStorage -> tab ini ikut keluar
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === 'token' && !e.newValue) navigate('/', { replace: true });
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [navigate]);

  // Tidak ada aktivitas selama IDLE_LOGOUT_MS -> keluar otomatis, login menampilkan alasannya
  useIdleLogout(async () => {
    try { localStorage.setItem('sessionExpired', 'idle'); } catch { /* abaikan */ }
    await handleLogout();
  }, IDLE_LOGOUT_MS);

  const name = me?.name || selfInfo?.name || user?.email?.split('@')[0] || 'Pengguna';
  const today = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="dash">
      <Sidebar
        nav={nav}
        menu={menu}
        badges={badges}
        changed={changed}
        name={name}
        role={myRole}
        dealer={myDealer}
        onSelect={openMenu}
        onLogout={() => setConfirmLogout(true)}
      />

      {confirmLogout && (
        <ConfirmModal title="Keluar" confirmLabel="Ya, Keluar" onConfirm={handleLogout} onCancel={() => setConfirmLogout(false)}>
          <p className="dash-card-desc">Yakin ingin keluar dari akun ini?</p>
        </ConfirmModal>
      )}

      <div className="dash-main">
        <div className="dash-content">
          {menu === MENU_ACC && canAcc && (
            <div className="dash-card">
              <Suspense fallback={<Loading rows={4} />}>
                <AccUserPanel
                  users={users}
                  dealers={dealers}
                  scopeNote={scopeNote}
                  canActivate={canActivate}
                  loading={loading}
                  onUserUpdated={(updated) => {
                    const next = data.allUsers.map((u) => (u.id === updated.id ? updated : u));
                    data.setUsers(next);
                    markSeen(MENU_ACC, accSig(next));
                  }}
                />
              </Suspense>
            </div>
          )}

          {menu === MENU_MOTOR && (
            <div className="dash-card">
              <Suspense fallback={<Loading rows={4} />}>
                <MotorPanel
                  dealers={dealers}
                  pendingPriceChangeCount={data.pendingPriceChangeCount}
                  onPriceChangeUpdated={data.refreshPendingPriceChanges}
                  can={canMotor}
                />
              </Suspense>
            </div>
          )}

          {menu === MENU_PENJUALAN && canSales && (
            <div className="dash-card">
              <Suspense fallback={<Loading rows={4} />}>
                <PenjualanPanel
                  dealers={dealers}
                  scopeNote={scopeNote}
                  presetFilter={penjualanPreset}
                  can={{
                    lihat: can('penjualan.lihat'),
                    tambah: can('penjualan.tambah'),
                    ubah: can('penjualan.ubah'),
                    approve: can('penjualan.approve'),
                    batal: can('penjualan.batal'),
                    revisi:   can('penjualan.approve'),
                    takeUnit: can('penjualan.take-unit'),
                    verifikasiAdh: can('penjualan.verifikasi-adh'),
                    logs: can('penjualan.logs'),
                  }}
                  konsumenMode={konsumenMode}
                  konsumenCan={{
                    lihat: canKonsumen,
                    tambah: can('konsumens.tambah'),
                    ubah: can('konsumens.ubah'),
                    scan: can('konsumens.scan'),
                    masterAdd: {
                      kecamatan: menus.includes(MENU_KECAMATAN) && can('kecamatans.tambah'),
                      kelurahan: menus.includes(MENU_KELURAHAN) && can('kelurahans.tambah'),
                    },
                  }}
                />
              </Suspense>
            </div>
          )}

          {menu === MENU_PEMBAYARAN && canPembayaran && (
            <div className="dash-card">
              <Suspense fallback={<Loading rows={4} />}>
                <PembayaranPanel
                  dealers={dealers}
                  scopeNote={scopeNote}
                  can={{
                    lihat: can('penjualan.lihat'),
                    bayar: can('pembayaran.bayar'),
                    cekFaktur: can('pembayaran.cek-faktur'),
                    lihatKonsumen: canKonsumen,
                  }}
                />
              </Suspense>
            </div>
          )}

          {menu === MENU_KWITANSI && canKwitansi && (
            <div className="dash-card">
              <Suspense fallback={<Loading rows={4} />}>
                <KwitansiNumberPanel
                  dealers={dealers}
                  scopeNote={scopeNote}
                  canGenerate={can('kwitansi.generate')}
                />
              </Suspense>
            </div>
          )}

          {menu === MENU_DEALER && canDealer && (
            <div className="dash-card">
              {loading ? (
                <Loading rows={4} />
              ) : (
                <Suspense fallback={<Loading rows={4} />}>
                  <DealerPanel
                    dealers={dealers}
                    scopeNote={scopeNote}
                    can={{ tambah: can('dealers.tambah') && !scoped, ubah: can('dealers.ubah'), hapus: can('dealers.hapus') }}
                    onDealersChange={data.setDealers}
                  />
                </Suspense>
              )}
            </div>
          )}

          {menu === MENU_KONSUMEN && canKonsumen && (
            <div className="dash-card">
              <Suspense fallback={<Loading rows={4} />}>
                <KonsumenPanel
                  key={konsumenKey}
                  dealers={dealers}
                  users={data.allUsers}
                  myDealerId={myDealerId}
                  userId={user?.id}
                  onChanged={refreshKonsumenStats}
                  can={{ tambah: can('konsumens.tambah'), ubah: can('konsumens.ubah'), scan: can('konsumens.scan'), verifikasi: canVerifyKonsumen, jualUnit: can('penjualan.tambah'), lihatSemua: can('konsumens.lihat-semua'), mode: konsumenMode, masterAdd: { kecamatan: menus.includes(MENU_KECAMATAN) && can('kecamatans.tambah'), kelurahan: menus.includes(MENU_KELURAHAN) && can('kelurahans.tambah') } }}
                />
              </Suspense>
            </div>
          )}

          {menu === MENU_LOG && canLog && (
            <div className="dash-card">
              <Suspense fallback={<Loading rows={4} />}>
                <LogPanel canLogin={canLoginLog} canKonsumen={canKonsumenLog} canBlocked={canLoginLog} canOtp={canOtpLog} sources={logSources} />
              </Suspense>
            </div>
          )}

          {menu === MENU_WHITELIST && canWhitelist && (
            <div className="dash-card">
              <Suspense fallback={<Loading rows={4} />}>
                <EmailWhitelistPanel
                  userId={user?.id}
                  users={users}
                  can={{ tambah: can('email-whitelists.tambah'), ubah: can('email-whitelists.ubah'), hapus: can('email-whitelists.hapus') }}
                />
              </Suspense>
            </div>
          )}

          {menu === MENU_SMTP && canSmtp && (
            <div className="dash-card">
              <Suspense fallback={<Loading rows={4} />}>
                <EmailSmtpPanel
                  can={{ tambah: can('email-smtps.tambah'), ubah: can('email-smtps.ubah'), hapus: can('email-smtps.hapus') }}
                />
              </Suspense>
            </div>
          )}

          {menu === MENU_URLIP && canUrlIp && (
            <div className="dash-card">
              <Suspense fallback={<Loading rows={3} />}>
                <UrlIpLoginPanel canEdit={can('url-ip-logins.ubah')} />
              </Suspense>
            </div>
          )}

          {menu === MENU_OCR && canOcr && (
            <div className="dash-card">
              <Suspense fallback={<Loading rows={3} />}>
                <AppKeyOcrPanel canEdit={can('app-key-ocrs.ubah')} />
              </Suspense>
            </div>
          )}

          {menu === MENU_RATELIMIT && canRateLimit && (
            <div className="dash-card">
              <Suspense fallback={<Loading rows={4} />}>
                <RateLimitPanel canEdit={can('configurasi-rate-limits.ubah')} />
              </Suspense>
            </div>
          )}

          {MASTER_MENUS[menu] && menus.includes(menu) && (
            <div className="dash-card">
              <Suspense fallback={<Loading rows={4} />}>
                <MasterPanel key={menu} tabKey={MASTER_MENUS[menu]} can={can} />
              </Suspense>
            </div>
          )}

          {menu === MENU_ROLE && canRole && (
            <div className="dash-card">
              <Suspense fallback={<Loading rows={4} />}>
                <RoleAccessPanel canMenu={canRoleMenu} canPermission={canRolePerm} onSaved={data.refetchAccess} />
              </Suspense>
            </div>
          )}

          {menu === MENU_HOME && (
            <HomeView
              name={name}
              today={today}
              scopeNote={scopeNote}
              can={acc}
              active={menu === MENU_HOME}
              stats={stats}
              pending={pending}
              dealers={dealers}
              recentKonsumen={recentKonsumen}
              menus={menus}
              onSelect={setMenu}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default DashboardPage;
