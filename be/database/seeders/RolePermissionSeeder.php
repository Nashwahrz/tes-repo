<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class RolePermissionSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $now = now();

        $akses = [
            'Super Admin' => [
                'dealers.lihat',
                'dealers.tambah',
                'dealers.ubah',
                'dealers.hapus',
                'users.lihat',
                'users.aktivasi',
                'users.logs',
                'role-menus.kelola',
                'role-permissions.kelola',
                'konsumens.lihat',
                'konsumens.lihat-semua',
                'konsumens.tambah',
                'konsumens.ubah',
               // 'konsumens.hapus',
                'konsumens.scan',
                'konsumens.logs',
                'email-whitelists.lihat',
                'email-whitelists.tambah',
                'email-whitelists.ubah',
                'email-whitelists.hapus',
                'log-users.lihat',
                'log-otps.lihat',
                'agamas.lihat',
                'agamas.tambah',
                'agamas.ubah',
                'agamas.hapus',
                'agamas.lihat-aktif',
                'agamas.lihat-non-aktif',
                'pekerjaans.lihat',
                'pekerjaans.lihat-all',
                'pekerjaans.tambah',
                'pekerjaans.ubah',
                'pekerjaans.hapus',
                'pekerjaans.lihat-aktif',
                'pekerjaans.lihat-non-aktif',
                'provinsis.lihat',
                'provinsis.tambah',
                'provinsis.ubah',
                'provinsis.hapus',
                'provinsis.lihat-aktif',
                'provinsis.lihat-non-aktif',
                'kabupaten-kotas.lihat',
                'kabupaten-kotas.tambah',
                'kabupaten-kotas.ubah',
                'kabupaten-kotas.hapus',
                'kabupaten-kotas.lihat-aktif',
                'kabupaten-kotas.lihat-non-aktif',
                'kecamatans.lihat',
                'kecamatans.tambah',
                'kecamatans.ubah',
                'kecamatans.hapus',
                'kecamatans.lihat-aktif',
                'kecamatans.lihat-non-aktif',
                'kelurahans.lihat',
                'kelurahans.tambah',
                'kelurahans.ubah',
                'kelurahans.hapus',
                'kelurahans.lihat-aktif',
                'kelurahans.lihat-non-aktif',
                'configurasi-rate-limits.lihat',
                'configurasi-rate-limits.ubah',
                'configurasi-rate-limits.logs',
                'email-smtps.lihat',
                'email-smtps.tambah',
                'email-smtps.ubah',
                'email-smtps.hapus',
                'url-ip-logins.lihat',
                'url-ip-logins.ubah',
                'app-key-ocrs.lihat',
                'app-key-ocrs.ubah',
                'motors.lihat',
                'motors.tambah',
                'motors.ubah',
                'motors.hapus',
                'motor-stocks.lihat',
                'motor-stocks.tambah',
                'motor-stocks.ubah',
                'motor-stocks.hapus',
                'motor-units.lihat',
                'motor-units.tambah',
                'motor-units.ubah',
                'motor-units.lock',
                'motor-units.hapus',
                'motor-units.logs',
                'motor-units.distribute',
                'motor-units.distribute-lihat',
                'motor-units.distribute-pdf',
                'motor-units.shipping-lists',
                'motor-units.email-settings',
                'motor-units.retur-lihat',
                'motor-units.konfirmasi-rusak',
                'motor-units.tolak-rusak',
                'motor-prices.lihat',
                'motor-prices.tambah',
                'motor-prices.ubah',
                'motor-prices.hapus',
                'motor-price-changes.lihat',
                'motor-price-changes.tambah',
                'penjualan.lihat',
                'penjualan.tambah',
                'penjualan.approve',
                'penjualan.take-unit',
                // 'penjualan.selesai',
                'penjualan.batal',
            ],
            'Owner' => [
                'dealers.lihat',
                'motors.lihat',
                'motor-prices.lihat',
                'motor-price-changes.lihat',
                'motor-price-changes.approve',
            ],
            'Kacab' => [
                'dealers.lihat',
                'dealers.tambah',
                'dealers.ubah',
                'users.lihat',
                'konsumens.lihat-dealer',
                'konsumens.tambah',
                'konsumens.ubah',
               // 'konsumens.hapus',
                'konsumens.scan',
                'konsumens.aktivasi',
                'agamas.lihat-aktif',
                'pekerjaans.lihat',
                'provinsis.lihat-aktif',
                'kabupaten-kotas.lihat-aktif',
                'kecamatans.lihat-aktif',
                'kelurahans.lihat-aktif',
                'motor-stocks.lihat',
                'motor-units.lihat',
                'motor-units.konfirmasi',
                'motor-units.konfirmasi-datang',
                'motor-units.retur',
                // 'motor-units.distribute',
                'motor-units.distribute-lihat',
                'penjualan.lihat',
                'penjualan.approve',
                'penjualan.take-unit',
                // 'penjualan.selesai',
                'penjualan.batal',
            ],
            'ADH' => [
                'dealers.lihat',
                'users.lihat',
                'users.aktivasi',
                'konsumens.lihat',
                'konsumens.tambah',
                'konsumens.ubah',
               // 'konsumens.hapus',
                'konsumens.scan',
                'agamas.lihat-aktif',
                'pekerjaans.lihat',
                'provinsis.lihat-aktif',
                'kabupaten-kotas.lihat-aktif',
                'kecamatans.lihat-aktif',
                'kelurahans.lihat-aktif',
                'penjualan.lihat',
                // 'penjualan.approve',
                'penjualan.batal',
            ],
            'ME' => [
                'dealers.lihat',
                'konsumens.lihat',
                'konsumens.tambah',
                'konsumens.ubah',
               // 'konsumens.hapus',
                'konsumens.scan',
                'agamas.lihat-aktif',
                'pekerjaans.lihat',
                'provinsis.lihat-aktif',
                'kabupaten-kotas.lihat-aktif',
                'kecamatans.lihat-aktif',
                'kelurahans.lihat-aktif',
                'motor-stocks.lihat',
                'motor-units.lihat',
                'motor-units.lock',
                'motor-units.konfirmasi',
                'penjualan.lihat',
                'penjualan.tambah',
                'penjualan.take-unit',
                'penjualan.batal',
            ],
            'Kasir' => [
                'dealers.lihat',
                'konsumens.lihat',
                'konsumens.scan',
                'konsumens.tambah',
                'agamas.lihat-aktif',
                'pekerjaans.lihat',
                'provinsis.lihat-aktif',
                'kabupaten-kotas.lihat-aktif',
                'kecamatans.lihat-aktif',
                'kelurahans.lihat-aktif',
                'penjualan.lihat',
                // 'penjualan.selesai',
            ],
        ];
        foreach ($akses as $namaRole => $daftarPermission) {
            $idRole = DB::table('hak_akses.roles')->where('role_name', $namaRole)->value('id');
 
            if (! $idRole) {
                $this->command?->warn("Role '{$namaRole}' tidak ditemukan, dilewati.");
                continue;
            }
 
            $idPermissions = DB::table('hak_akses.permissions')
                ->whereIn('permission_name', $daftarPermission)
                ->pluck('id');
 
            if ($idPermissions->count() !== count($daftarPermission)) {
                $this->command?->warn("Ada permission untuk role '{$namaRole}' yang belum ada di tabel permissions.");
            }
            $rows = $idPermissions->map(fn ($idPermission) => [
                'fk_role'       => $idRole,
                'fk_permission' => $idPermission,
                'created_at' => $now,
                'updated_at' => $now,
            ])->all();
 
            DB::table('hak_akses.permission_roles')->insert($rows);
 
            $this->command?->info("{$namaRole}: {$idPermissions->count()} permission.");
        }   
    }
}
