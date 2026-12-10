<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class PermissionSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        
        $now = now();
        $daftar = [
            'dealers.lihat',    
            'dealers.tambah',   
            'dealers.ubah',     
            'dealers.hapus', 
            'dealers.logs',   
            'users.lihat',      
            'users.aktivasi',
            'users.logs',   
            'role-menus.kelola',       
            'role-permissions.kelola',  
            'konsumens.lihat',
            'konsumens.lihat-semua',
            'konsumens.lihat-dealer',
            'konsumens.tambah',
            'konsumens.ubah',
          //  'konsumens.hapus',
            'konsumens.scan',
            'konsumens.aktivasi',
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
            'motor-units.hapus',
            'motor-units.logs',
            'motor-units.distribute',
            'motor-units.distribute-lihat',
            'motor-units.distribute-pdf',
            'motor-units.shipping-lists',
            'motor-units.email-settings',
            'motor-units.konfirmasi',
            'motor-units.konfirmasi-datang',
            'motor-units.retur',
            'motor-units.retur-lihat',
            'motor-units.konfirmasi-rusak',
            'motor-units.tolak-rusak',
            'motor-prices.lihat',
            'motor-prices.tambah',
            'motor-prices.ubah',
            'motor-prices.hapus',
            'motor-price-changes.lihat',
            'motor-price-changes.tambah',
            'motor-price-changes.approve',
            
        ];
        $rows = array_map(fn ($nama) => [
            'permission_name' => $nama,
            'created_at'      => $now,
            'updated_at'      => $now,
        ], $daftar);
 
        DB::table('hak_akses.permissions')->upsert($rows, ['permission_name'], ['updated_at']);
    }
}
