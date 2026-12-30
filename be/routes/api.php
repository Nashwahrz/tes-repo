<?php

use App\Http\Controllers\AgamaController;
use App\Http\Controllers\AppKeyOcrController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\ConfigurasiRateLimitController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DealerController;
use App\Http\Controllers\EmailSmtpController;
use App\Http\Controllers\EmailWhiteListController;
use App\Http\Controllers\KabupatenKotaController;
use App\Http\Controllers\KecamatanController;
use App\Http\Controllers\KelurahanController;
use App\Http\Controllers\KonsumenController;
use App\Http\Controllers\KwitansiNumberController;
use App\Http\Controllers\LaporanPenjualanController;
use App\Http\Controllers\LogBlockedUserController;
use App\Http\Controllers\LogUserController;
use App\Http\Controllers\OtpController;
use App\Http\Controllers\PekerjaanController;
use App\Http\Controllers\PembayaranController;
use App\Http\Controllers\ProvinsiController;
use App\Http\Controllers\RoleMenuController;
use App\Http\Controllers\RolePermissionController;
use App\Http\Controllers\UrlIpLoginController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\MotorController;
use App\Http\Controllers\MotorImportEmailSettingController;
use App\Http\Controllers\MotorPriceController;
use App\Http\Controllers\MotorStockController;
use App\Http\Controllers\MotorUnitController;
use App\Http\Controllers\PenjualanController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

// Route::get('/user', function (Request $request) {
//     return $request->user();
// })->middleware('auth:sanctum');

    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/reset-password', [AuthController::class, 'resetPassword']);
    Route::prefix('otp')->group(function () {
        Route::post('/send', [OtpController::class, 'sendOtp'])->middleware('throttle:otp-send');
        Route::post('/send-reset-password', [OtpController::class, 'sendOtpResetPassword'])->middleware('throttle:otp-send');
        Route::post('/verify', [OtpController::class, 'verifyOtp'])->middleware('throttle:otp-verify');
        Route::post('/verify-reset-password', [OtpController::class, 'verifyOtpResetPassword'])->middleware('throttle:otp-verify');
    });
    Route::get('/konsumens/{id}/foto-ktp', [KonsumenController::class, 'fotoKtp'])
            ->name('konsumens.foto-ktp')
            ->middleware('signed:relative');
    Route::get('/motor-units/distributions/{batchCode}/download', [MotorUnitController::class, 'distributionPdf'])
            ->name('motor-units.distributions.download')
            ->middleware('signed:relative');

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/profile', [UserController::class, 'profile']);
        Route::post('/profile/photo', [UserController::class, 'updatePhoto']);
        Route::get('/profile/photo', [UserController::class, 'profilePhoto']);
        Route::prefix('dashboard')->middleware('menu.access:dashboard')->group(function () {
            Route::get('/total-transaksi-penjualan', [DashboardController::class, 'totalTransaksiPenjualan'])->middleware('permission:dashboard.total-transaksi-penjualan');
            Route::get('/total-omzet', [DashboardController::class, 'totalOmzet'])->middleware('permission:dashboard.total-omzet');
            Route::get('/total-dealer', [DashboardController::class, 'totalDealer'])->middleware('permission:dashboard.total-dealer');
            Route::get('/total-akun', [DashboardController::class, 'totalAkun'])->middleware('permission:dashboard.total-akun');
            Route::get('/total-konsumen', [DashboardController::class, 'totalKonsumen'])->middleware('permission:dashboard.total-konsumen');
            Route::get('/diskon', [DashboardController::class, 'diskon'])->middleware('permission:dashboard.diskon');
            Route::get('/total-distribusi-unit', [DashboardController::class, 'totalDistribusiUnit'])->middleware('permission:dashboard.total-distribusi-unit');
            Route::get('/total-kwitansi', [DashboardController::class, 'totalKwitansi'])->middleware('permission:dashboard.total-kwitansi');
            Route::get('/total-status-penjualan', [DashboardController::class, 'totalStatusPenjualan'])->middleware('permission:dashboard.total-status-penjualan');
            Route::get('/tren-penjualan', [DashboardController::class, 'trenPenjualan'])->middleware('permission:dashboard.tren-penjualan');
            Route::get('/perbandingan-dealer', [DashboardController::class, 'perbandinganDealer'])->middleware('permission:dashboard.perbandingan-dealer');
            Route::get('/top-motor', [DashboardController::class, 'topMotor'])->middleware('permission:dashboard.top-motor');
            Route::get('/breakdown-pembayaran', [DashboardController::class, 'breakdownPembayaran'])->middleware('permission:dashboard.breakdown-pembayaran');
            Route::get('/stok-motor', [DashboardController::class, 'stokMotor'])->middleware('permission:dashboard.stok-motor');
            Route::get('/perubahan-harga', [DashboardController::class, 'perubahanHarga'])->middleware('permission:dashboard.perubahan-harga');
            Route::get('/stok-menipis', [DashboardController::class, 'stokMenipis'])->middleware('permission:dashboard.stok-menipis');
            Route::get('/faktur-menunggu-pembayaran', [DashboardController::class, 'fakturMenungguPembayaran'])->middleware('permission:dashboard.faktur-menunggu-pembayaran');
        });
        Route::prefix('dealers')->middleware('menu.access:dealers')->group(function () {
            Route::get('/', [DealerController::class, 'index'])->middleware('permission:dealers.lihat');
            Route::post('/', [DealerController::class, 'store'])->middleware('permission:dealers.tambah');
            // Route::get('/logs', [DealerController::class, 'logs'])->middleware('permission:dealers.logs');
            Route::get('/{id}', [DealerController::class, 'show'])->middleware('permission:dealers.lihat');
            Route::put('/{id}', [DealerController::class, 'update'])->middleware('permission:dealers.ubah');
            Route::delete('/{id}', [DealerController::class, 'destroy'])->middleware('permission:dealers.hapus');
        });
        Route::prefix('agamas')->middleware('menu.access:agamas')->group(function () {
            Route::get('/', [AgamaController::class, 'index'])->middleware('permission:agamas.lihat');
            Route::get('/aktif', [AgamaController::class, 'indexAktif'])->middleware('permission:agamas.lihat-aktif');
            Route::get('/non-aktif', [AgamaController::class, 'indexNonAktif'])->middleware('permission:agamas.lihat-non-aktif');
           
            Route::post('/', [AgamaController::class, 'store'])->middleware('permission:agamas.tambah');
            Route::post('/import', [AgamaController::class, 'import'])->middleware('permission:agamas.tambah');
            Route::get('/export', [AgamaController::class, 'export'])->middleware('permission:agamas.lihat');
            Route::get('/{id}', [AgamaController::class, 'show'])->middleware('permission:agamas.lihat');
            Route::put('/{id}', [AgamaController::class, 'update'])->middleware('permission:agamas.ubah');
            Route::put('/{id}/status', [AgamaController::class, 'status'])->middleware('permission:agamas.ubah');
            // Route::delete('/{id}', [AgamaController::class, 'destroy'])->middleware('permission:agamas.hapus');
        });
        Route::prefix('pekerjaans')->middleware('menu.access:pekerjaans')->group(function () {
            Route::get('/', [PekerjaanController::class, 'index'])->middleware('permission:pekerjaans.lihat');
            Route::get('/all', [PekerjaanController::class, 'indexAll'])->middleware('permission:pekerjaans.lihat-all');
            Route::get('/aktif', [PekerjaanController::class, 'index'])->middleware('permission:pekerjaans.lihat-aktif');
            // Route::get('/non-aktif', [PekerjaanController::class, 'indexNonAktif'])->middleware('permission:pekerjaans.lihat-non-aktif');
            Route::post('/', [PekerjaanController::class, 'store'])->middleware('permission:pekerjaans.tambah');
            Route::post('/import', [PekerjaanController::class, 'import'])->middleware('permission:pekerjaans.tambah');
            Route::get('/export', [PekerjaanController::class, 'export'])->middleware('permission:pekerjaans.lihat');
            Route::get('/{id}', [PekerjaanController::class, 'show'])->middleware('permission:pekerjaans.lihat');
            Route::put('/{id}', [PekerjaanController::class, 'update'])->middleware('permission:pekerjaans.ubah');
            Route::put('/{id}/status', [PekerjaanController::class, 'status'])->middleware('permission:pekerjaans.ubah');
            // Route::delete('/{id}', [PekerjaanController::class, 'destroy'])->middleware('permission:pekerjaans.hapus');
        });
        Route::prefix('provinsis')->middleware('menu.access:provinsis')->group(function () {
            Route::get('/', [ProvinsiController::class, 'index'])->middleware('permission:provinsis.lihat');
            Route::get('/aktif', [ProvinsiController::class, 'indexAktif'])->middleware('permission:provinsis.lihat-aktif');
            Route::get('/non-aktif', [ProvinsiController::class, 'indexNonAktif'])->middleware('permission:provinsis.lihat-non-aktif');
            Route::post('/', [ProvinsiController::class, 'store'])->middleware('permission:provinsis.tambah');
            Route::post('/import', [ProvinsiController::class, 'import'])->middleware('permission:provinsis.tambah');
            Route::get('/export', [ProvinsiController::class, 'export'])->middleware('permission:provinsis.lihat');
            Route::get('/{id}', [ProvinsiController::class, 'show'])->middleware('permission:provinsis.lihat');
            Route::put('/{id}', [ProvinsiController::class, 'update'])->middleware('permission:provinsis.ubah');
            Route::put('/{id}/status', [ProvinsiController::class, 'status'])->middleware('permission:provinsis.ubah');
            // Route::delete('/{id}', [ProvinsiController::class, 'destroy'])->middleware('permission:provinsis.hapus');
        });
         Route::prefix('kabupaten-kotas')->middleware('menu.access:kabupaten-kotas')->group(function () {
            Route::get('/', [KabupatenKotaController::class, 'index'])->middleware('permission:kabupaten-kotas.lihat');
            Route::post('/', [KabupatenKotaController::class, 'store'])->middleware('permission:kabupaten-kotas.tambah');
            Route::post('/import', [KabupatenKotaController::class, 'import'])->middleware('permission:kabupaten-kotas.tambah');
            Route::get('/export', [KabupatenKotaController::class, 'export'])->middleware('permission:kabupaten-kotas.lihat');
            Route::get('/aktif', [KabupatenKotaController::class, 'indexAktif'])->middleware('permission:kabupaten-kotas.lihat-aktif');
            Route::get('/non-aktif', [KabupatenKotaController::class, 'indexNonAktif'])->middleware('permission:kabupaten-kotas.lihat-non-aktif');
            Route::get('/{id}', [KabupatenKotaController::class, 'show'])->middleware('permission:kabupaten-kotas.lihat');
            Route::put('/{id}', [KabupatenKotaController::class, 'update'])->middleware('permission:kabupaten-kotas.ubah');
            Route::put('/{id}/status', [KabupatenKotaController::class, 'status'])->middleware('permission:kabupaten-kotas.ubah');
        });

        Route::prefix('kecamatans')->middleware('menu.access:kecamatans')->group(function () {
            Route::get('/', [KecamatanController::class, 'index'])->middleware('permission:kecamatans.lihat');
            Route::post('/', [KecamatanController::class, 'store'])->middleware('permission:kecamatans.tambah');
            Route::post('/import', [KecamatanController::class, 'import'])->middleware('permission:kecamatans.tambah');
            Route::get('/export', [KecamatanController::class, 'export'])->middleware('permission:kecamatans.lihat');
            Route::get('/aktif', [KecamatanController::class, 'indexAktif'])->middleware('permission:kecamatans.lihat-aktif');
            Route::get('/non-aktif', [KecamatanController::class, 'indexNonAktif'])->middleware('permission:kecamatans.lihat-non-aktif');
            Route::get('/{id}', [KecamatanController::class, 'show'])->middleware('permission:kecamatans.lihat');
            Route::put('/{id}', [KecamatanController::class, 'update'])->middleware('permission:kecamatans.ubah');
            Route::put('/{id}/status', [KecamatanController::class, 'status'])->middleware('permission:kecamatans.ubah');
        });
        Route::prefix('kelurahans')->middleware('menu.access:kelurahans')->group(function () {
            Route::get('/', [KelurahanController::class, 'index'])->middleware('permission:kelurahans.lihat');
            Route::get('/aktif', [KelurahanController::class, 'indexAktif'])->middleware('permission:kelurahans.lihat-aktif');
            Route::get('/non-aktif', [KelurahanController::class, 'indexNonAktif'])->middleware('permission:kelurahans.lihat-non-aktif');
            Route::post('/', [KelurahanController::class, 'store'])->middleware('permission:kelurahans.tambah');
            Route::post('/import', [KelurahanController::class, 'import'])->middleware('permission:kelurahans.tambah');
            Route::get('/export', [KelurahanController::class, 'export'])->middleware('permission:kelurahans.lihat');
            Route::get('/{id}', [KelurahanController::class, 'show'])->middleware('permission:kelurahans.lihat');
            Route::put('/{id}', [KelurahanController::class, 'update'])->middleware('permission:kelurahans.ubah');
            Route::put('/{id}/status', [KelurahanController::class, 'status'])->middleware('permission:kelurahans.ubah');
        });
        Route::prefix('configurasi-rate-limits')->middleware('menu.access:configurasi-rate-limits')->group(function () {
            Route::get('/', [ConfigurasiRateLimitController::class, 'index'])->middleware('permission:configurasi-rate-limits.lihat');
            Route::get('/logs', [ConfigurasiRateLimitController::class, 'logs'])->middleware('permission:configurasi-rate-limits.logs');
            Route::get('/{id}', [ConfigurasiRateLimitController::class, 'show'])->middleware('permission:configurasi-rate-limits.lihat');
            Route::put('/{id}', [ConfigurasiRateLimitController::class, 'update'])->middleware('permission:configurasi-rate-limits.ubah');
        });

        Route::prefix('log-blocked-users')->group(function () {
            Route::get('/', [LogBlockedUserController::class, 'index']);
            Route::post('/{id}/unblock', [LogBlockedUserController::class, 'unblockById']);
            
        });

        Route::prefix('email-smtps')->middleware('menu.access:email-smtps')->group(function () {
            Route::get('/', [EmailSmtpController::class, 'index'])->middleware('permission:email-smtps.lihat');
            Route::post('/', [EmailSmtpController::class, 'store'])->middleware('permission:email-smtps.tambah');
            Route::get('/{id}', [EmailSmtpController::class, 'show'])->middleware('permission:email-smtps.lihat');
            Route::put('/{id}', [EmailSmtpController::class, 'update'])->middleware('permission:email-smtps.ubah');
            Route::delete('/{id}', [EmailSmtpController::class, 'destroy'])->middleware('permission:email-smtps.hapus');
        });

        Route::prefix('url-ip-logins')->middleware('menu.access:url-ip-logins')->group(function () {
            Route::get('/', [UrlIpLoginController::class, 'index'])->middleware('permission:url-ip-logins.lihat');
            Route::get('/logs', [UrlIpLoginController::class, 'logs'])->middleware('permission:url-ip-logins.logs');
            Route::get('/{id}', [UrlIpLoginController::class, 'show'])->middleware('permission:url-ip-logins.lihat');
            Route::put('/{id}', [UrlIpLoginController::class, 'update'])->middleware('permission:url-ip-logins.ubah');
        });
        Route::prefix('app-key-ocrs')->middleware('menu.access:app-key-ocrs')->group(function () {
            Route::get('/', [AppKeyOcrController::class, 'index'])->middleware('permission:app-key-ocrs.lihat');
            Route::get('/logs', [AppKeyOcrController::class, 'logs'])->middleware('permission:app-key-ocrs.logs');
            Route::get('/{id}', [AppKeyOcrController::class, 'show'])->middleware('permission:app-key-ocrs.lihat');
            Route::put('/{id}', [AppKeyOcrController::class, 'update'])->middleware('permission:app-key-ocrs.ubah');
        });

        Route::prefix('users')->middleware('menu.access:users')->group(function () {
            Route::get('/', [UserController::class, 'index'])->middleware('permission:users.lihat');
            Route::get('/pending', [UserController::class, 'pendingUsers'])->middleware('permission:users.lihat');
            Route::get('/aktif', [UserController::class, 'aktifUsers'])->middleware('permission:users.lihat');
            Route::get('/ditolak', [UserController::class, 'ditolakUsers'])->middleware('permission:users.lihat');
            Route::get('/nonaktif', [UserController::class, 'nonaktifUsers'])->middleware('permission:users.lihat');
            Route::get('/atasan-options', [UserController::class, 'getAtasanOptions'])->middleware('permission:users.lihat');
            Route::get('/logs', [UserController::class, 'logs'])->middleware('permission:users.logs');
            Route::put('/{id}', [UserController::class, 'activate'])->middleware('permission:users.aktivasi');
        });
        Route::prefix('log-users')->middleware('menu.access:log-users')->group(function () {
            Route::get('/', [LogUserController::class, 'index'])->middleware('permission:log-users.lihat');
        });
        Route::prefix('log-otps')->middleware('menu.access:log-otps')->group(function () {
            Route::get('/', [OtpController::class, 'logs'])->middleware('permission:log-otps.lihat');
        });
        Route::prefix('role-menus')->group(function () {
            Route::get('/user-menus', [RoleMenuController::class, 'userMenus']);

            Route::middleware(['menu.access:role-menus', 'permission:role-menus.kelola'])->group(function () {
                Route::get('/', [RoleMenuController::class, 'index']);
                Route::get('/menus', [RoleMenuController::class, 'getMenus']);
                Route::get('/logs', [RoleMenuController::class, 'logMenuRoles']);
                Route::get('/{roleId}', [RoleMenuController::class, 'show']);
                Route::put('/{roleId}', [RoleMenuController::class, 'update']);
            });
        });

        Route::prefix('role-permissions')->group(function () {
            Route::get('/user-permissions', [RolePermissionController::class, 'userPermissions']);

            Route::middleware(['menu.access:role-menus', 'permission:role-permissions.kelola'])->group(function () {
                Route::get('/', [RolePermissionController::class, 'index']);
                Route::get('/permissions', [RolePermissionController::class, 'getPermissions']);
                Route::get('/logs', [RolePermissionController::class, 'logPermissionRoles']);
                Route::get('/{roleId}', [RolePermissionController::class, 'show']);
                Route::put('/{roleId}', [RolePermissionController::class, 'update']);
            });
        });
        Route::prefix('konsumens')->middleware('menu.access:konsumens')->group(function () {
            Route::post('/scan-ktp', [KonsumenController::class, 'scanKtp'])->middleware('permission:konsumens.scan', 'throttle:scan-ktp');
            Route::post('/check-nik', [KonsumenController::class, 'checkNik'])->middleware('permission:konsumens.lihat');
            Route::get('/', [KonsumenController::class, 'index'])->middleware('permission:konsumens.lihat');
            Route::get('/all', [KonsumenController::class, 'indexAll'])->middleware('permission:konsumens.lihat-semua');
            Route::get('/dealer-all', [KonsumenController::class, 'indexDealerAll'])->middleware('permission:konsumens.lihat-dealer');
            Route::post('/', [KonsumenController::class, 'store'])->middleware('permission:konsumens.tambah');
           // Route::get('/status', [KonsumenController::class, 'status'])->middleware('permission:konsumens.lihat');
            Route::get('/logs', [KonsumenController::class, 'logs'])->middleware('permission:konsumens.logs');
            Route::get('/{id}', [KonsumenController::class, 'show'])->middleware('permission:konsumens.lihat');
            // Route::put('/{id}', [KonsumenController::class, 'update'])->middleware('permission:konsumens.ubah');
            Route::put('/{id}', [KonsumenController::class, 'update'])
                    ->whereNumber('id')
                    ->middleware('permission:konsumens.ubah');
            Route::post('/{id}/update', [KonsumenController::class, 'update'])
                    ->whereNumber('id')
                    ->middleware('permission:konsumens.ubah');
         //   Route::delete('/{id}', [KonsumenController::class, 'destroy'])->middleware('permission:konsumens.hapus');
            Route::put('/activate/{id}', [KonsumenController::class, 'activate'])->middleware('permission:konsumens.aktivasi');
           
        });
        Route::prefix('email-whitelists')->middleware('menu.access:email-whitelists')->group(function () {
            Route::get('/', [EmailWhiteListController::class, 'index'])->middleware('permission:email-whitelists.lihat');
            Route::post('/', [EmailWhiteListController::class, 'store'])->middleware('permission:email-whitelists.tambah');
            Route::get('/{id}', [EmailWhiteListController::class, 'show'])->middleware('permission:email-whitelists.lihat');
            Route::put('/{id}', [EmailWhiteListController::class, 'update'])->middleware('permission:email-whitelists.ubah');
            Route::delete('/{id}', [EmailWhiteListController::class, 'destroy'])->middleware('permission:email-whitelists.hapus');
        });
        Route::prefix('motors')->middleware('menu.access:motors')->group(function () {
            Route::get('/', [MotorController::class, 'index'])->middleware('permission:motors.lihat');
            // Route::post('/', [MotorController::class, 'store'])->middleware('permission:motors.tambah');
            Route::post('/import', [MotorController::class, 'import'])->middleware('permission:motors.tambah');
            Route::get('/export', [MotorController::class, 'export'])->middleware('permission:motors.lihat');
            Route::get('/{id}', [MotorController::class, 'show'])->middleware('permission:motors.lihat');
            // Route::put('/{id}', [MotorController::class, 'update'])->middleware('permission:motors.ubah');
            // Route::delete('/{id}', [MotorController::class, 'destroy'])->middleware('permission:motors.hapus');
        });
        Route::prefix('motor-stocks')->group(function () {
            Route::get('/', [MotorStockController::class, 'index'])->middleware('permission:motors.lihat,motor-stocks.lihat');
            Route::get('/{id}', [MotorStockController::class, 'show'])->middleware('permission:motors.lihat,motor-stocks.lihat');
        });
        Route::prefix('motor-units')->group(function () {
            Route::get('/', [MotorUnitController::class, 'index'])->middleware('permission:motor-units.lihat');
            Route::get('/logs', [MotorUnitController::class, 'logs'])->middleware('permission:motor-units.logs');
            Route::get('/export', [MotorUnitController::class, 'export'])->middleware('permission:motor-units.lihat');
            Route::get('/pdf', [MotorUnitController::class, 'exportPdf'])->middleware('permission:motor-units.lihat');
            Route::post('/import', [MotorUnitController::class, 'import'])->middleware('permission:motor-units.tambah');
            Route::get('/shipping-lists', [MotorUnitController::class, 'shippingLists'])->middleware('permission:motor-units.shipping-lists');
            Route::get('/distributions', [MotorUnitController::class, 'distributions'])->middleware('permission:motor-units.distribute-lihat');
            // Route::get('/distributions/{batchCode}', [MotorUnitController::class, 'distributionDetail'])->middleware('permission:motor-units.distribute-lihat,motor-units.konfirmasi');
            Route::get('/distributions/{batchCode}', [MotorUnitController::class, 'distributionDetail'])->middleware('permission:motor-units.distribute-lihat,motor-units.konfirmasi');
            Route::get('/distributions/{batchCode}/pdf', [MotorUnitController::class, 'distributionPdf'])->middleware('permission:motor-units.distribute-pdf');
            Route::get('/incoming-distributions', [MotorUnitController::class, 'incomingDistributions'])->middleware('permission:motor-units.konfirmasi');
            Route::post('/distributions/{batchCode}/confirm', [MotorUnitController::class, 'confirmDistribution'])->middleware('permission:motor-units.konfirmasi-datang');
            Route::get('/returns', [MotorUnitController::class, 'incomingReturns'])->middleware('permission:motor-units.retur-lihat');
            Route::get('/returns/{batchCode}', [MotorUnitController::class, 'returnBatchDetail'])->middleware('permission:motor-units.retur-lihat');
            Route::post('/return', [MotorUnitController::class, 'returnUnits'])->middleware('permission:motor-units.retur');
            Route::post('/returns/confirm', [MotorUnitController::class, 'confirmReturns'])->middleware('permission:motor-units.konfirmasi-rusak');
            Route::post('/returns/reject', [MotorUnitController::class, 'rejectReturns'])->middleware('permission:motor-units.tolak-rusak');
            Route::post('/returns/{batchCode}/confirm', [MotorUnitController::class, 'confirmReturnByBatch'])->middleware('permission:motor-units.konfirmasi-rusak');
            Route::post('/returns/{batchCode}/reject', [MotorUnitController::class, 'rejectReturnByBatch'])->middleware('permission:motor-units.tolak-rusak');
            Route::post('/distribute', [MotorUnitController::class, 'distribute'])->middleware('permission:motor-units.distribute');
            Route::prefix('email-settings')->middleware('permission:motor-units.email-settings')->group(function () {
                Route::get('/', [MotorImportEmailSettingController::class, 'index']);
                Route::post('/', [MotorImportEmailSettingController::class, 'store']);
                Route::put('/{id}', [MotorImportEmailSettingController::class, 'update']);
                Route::patch('/{id}/toggle', [MotorImportEmailSettingController::class, 'toggle']);
                Route::delete('/{id}', [MotorImportEmailSettingController::class, 'destroy']);
            });
            Route::get('/{id}', [MotorUnitController::class, 'show'])->middleware('permission:motor-units.lihat');
            Route::post('/', [MotorUnitController::class, 'store'])->middleware('permission:motor-units.tambah');
            Route::put('/{id}', [MotorUnitController::class, 'update'])->middleware('permission:motor-units.ubah');
            // Route::post('/{id}/lock', [MotorUnitController::class, 'lock'])->middleware('permission:motor-units.lock');
            // Route::post('/{id}/unlock', [MotorUnitController::class, 'unlock'])->middleware('permission:motor-units.lock');
            Route::get('/{id}/movements', [MotorUnitController::class, 'movements'])->middleware('permission:motor-units.logs');
            Route::get('/{id}/price', [MotorUnitController::class, 'price'])->middleware('permission:motor-units.lihat');
        });
        Route::prefix('penjualan')->middleware('menu.access:penjualan')->group(function () {
            Route::get('/', [PenjualanController::class, 'index'])->middleware('permission:penjualan.lihat');
            Route::get('/logs', [PenjualanController::class, 'logs'])->middleware('permission:penjualan.logs');
            Route::post('/', [PenjualanController::class, 'store'])->middleware('permission:penjualan.tambah');
            Route::get('/{id}', [PenjualanController::class, 'show'])->whereNumber('id')->middleware('permission:penjualan.lihat');
            Route::put('/{id}', [PenjualanController::class, 'update'])->whereNumber('id')->middleware('permission:penjualan.ubah');
            Route::get('/{id}/logs', [PenjualanController::class, 'penjualanLogs'])->whereNumber('id')->middleware('permission:penjualan.logs');
            Route::post('/{id}/approve', [PenjualanController::class, 'approve'])->whereNumber('id')->middleware('permission:penjualan.approve');
            Route::post('/{id}/revise', [PenjualanController::class, 'revise'])->whereNumber('id')->middleware('permission:penjualan.approve');
            Route::post('/{id}/take-unit', [PenjualanController::class, 'takeUnit'])->whereNumber('id')->middleware('permission:penjualan.take-unit');
            Route::post('/{id}/bayar', [PembayaranController::class, 'store'])->whereNumber('id')->middleware('permission:pembayaran.bayar');
            Route::post('/{id}/verifikasi-adh', [PenjualanController::class, 'verifikasiAdh'])->whereNumber('id')->middleware('permission:penjualan.verifikasi-adh');
            Route::get('/{id}/faktur-pdf', [PenjualanController::class, 'fakturPdf'])->whereNumber('id')->middleware('permission:penjualan.lihat');
            Route::get('/{id}/laporan-adh-pdf', [PenjualanController::class, 'laporanAdhPdf'])->whereNumber('id')->middleware('permission:penjualan.cetak-laporan-adh');
            Route::get('/{id}/kwitansi-pdf', [PembayaranController::class, 'kwitansiByPenjualanPdf'])->whereNumber('id')->middleware('permission:pembayaran.cetak-kwitansi,penjualan.lihat');
            // Route::post('/{id}/complete', [PenjualanController::class, 'complete'])->whereNumber('id')->middleware('permission:penjualan.selesai');
            Route::post('/{id}/cancel', [PenjualanController::class, 'cancel'])->whereNumber('id')->middleware('permission:penjualan.batal');
            Route::get('/konsumens', [PenjualanController::class, 'konsumens'])->middleware('permission:konsumens.lihat');
            Route::post('/konsumens/check-nik', [PenjualanController::class, 'checkNik'])->middleware('permission:konsumens.lihat');
            Route::get('/konsumens/{id}', [PenjualanController::class, 'showKonsumen'])->whereNumber('id')->middleware('permission:konsumens.lihat');
            Route::get('/motor-stocks', [MotorStockController::class, 'index'])->middleware('permission:motors.lihat,motor-stocks.lihat');
            Route::get('/motor-stocks/{id}', [MotorStockController::class, 'show'])->whereNumber('id')->middleware('permission:motors.lihat,motor-stocks.lihat');
            Route::get('/motor-units', [MotorUnitController::class, 'index'])->middleware('permission:motor-units.lihat');
            Route::get('/motor-units/{id}/price', [MotorUnitController::class, 'price'])->whereNumber('id')->middleware('permission:motor-units.lihat');
            Route::post('/motor-units/{id}/lock', [MotorUnitController::class, 'lock'])->whereNumber('id')->middleware('permission:motor-units.lock');
            Route::post('/motor-units/{id}/unlock', [MotorUnitController::class, 'unlock'])->whereNumber('id')->middleware('permission:motor-units.lock');
        });
        Route::prefix('pembayaran')->middleware('menu.access:penjualan')->group(function () {
            Route::get('/', [PembayaranController::class, 'index'])->middleware('permission:pembayaran.lihat');
            Route::get('/cek-faktur', [PembayaranController::class, 'cekFaktur'])->middleware('permission:pembayaran.cek-faktur');
            Route::post('/', [PembayaranController::class, 'storeByFaktur'])->middleware('permission:pembayaran.bayar');
            Route::get('/{id}', [PembayaranController::class, 'show'])->whereNumber('id')->middleware('permission:pembayaran.lihat');
            Route::get('/{id}/kwitansi-pdf', [PembayaranController::class, 'kwitansiPdf'])->whereNumber('id')->middleware('permission:pembayaran.cetak-kwitansi');
        });
        Route::prefix('kwitansi-numbers')->middleware('menu.access:penjualan')->group(function () {
            Route::get('/', [KwitansiNumberController::class, 'index'])->middleware('permission:kwitansi.lihat');
            Route::get('/summary', [KwitansiNumberController::class, 'summary'])->middleware('permission:kwitansi.lihat');
            Route::post('/generate', [KwitansiNumberController::class, 'generate'])->middleware('permission:kwitansi.generate');
        });
        Route::prefix('laporan-penjualan')->middleware('menu.access:laporan-penjualan')->group(function () {
            Route::get('/', [LaporanPenjualanController::class, 'index'])->middleware('permission:laporan-penjualan.lihat');
            Route::get('/export-pdf', [LaporanPenjualanController::class, 'exportPdf'])->middleware('permission:laporan-penjualan.export');
            Route::get('/export-excel', [LaporanPenjualanController::class, 'exportExcel'])->middleware('permission:laporan-penjualan.export');
        });
        Route::prefix('motor-prices')->group(function () {
            Route::get('/', [MotorPriceController::class, 'index'])->middleware('permission:motors.lihat,motor-prices.lihat');
            Route::get('/aktif', [MotorPriceController::class, 'active'])->middleware('permission:motors.lihat,motor-prices.lihat');
            Route::get('/nonaktif', [MotorPriceController::class, 'inactive'])->middleware('permission:motors.lihat,motor-prices.lihat');
            Route::get('/export', [MotorPriceController::class, 'export'])->middleware('permission:motors.lihat,motor-prices.lihat');
            Route::post('/', [MotorPriceController::class, 'store'])->middleware('permission:motors.tambah,motor-prices.tambah');
            Route::get('/perubahan-harga', [MotorPriceController::class, 'pengajuanPerubahanHarga'])->middleware('permission:motor-price-changes.lihat');
            Route::post('/perubahan-harga', [MotorPriceController::class, 'perubahanHarga'])->name('motor-prices.perubahan-harga')->middleware('permission:motor-price-changes.tambah');
            Route::post('/perubahan-harga/{id}/approve', [MotorPriceController::class, 'approvePerubahanHarga'])->middleware('permission:motor-price-changes.approve');
            Route::post('/perubahan-harga/{id}/reject', [MotorPriceController::class, 'rejectPerubahanHarga'])->middleware('permission:motor-price-changes.approve');
            Route::post('/import', [MotorPriceController::class, 'import'])->middleware('permission:motors.tambah,motor-prices.tambah');
            Route::get('/{id}', [MotorPriceController::class, 'show'])->middleware('permission:motors.lihat,motor-prices.lihat');
            Route::put('/{id}', [MotorPriceController::class, 'update'])->middleware('permission:motors.ubah,motor-prices.ubah');
            Route::put('/{id}/status', [MotorPriceController::class, 'status'])->middleware('permission:motors.ubah,motor-prices.ubah');
            Route::delete('/{id}', [MotorPriceController::class, 'destroy'])->middleware('permission:motors.hapus,motor-prices.hapus');
        });

    });