<?php

namespace Database\Seeders;

use App\Enums\JenisKelamin;
use App\Enums\RoleEnum;
use App\Enums\StatusUser;
use App\Models\Agama;
use App\Models\Kelurahan;
use App\Models\Konsumen;
use App\Models\KwitansiNumber;
use App\Models\MotorUnit;
use App\Models\Pekerjaan;
use App\Models\Penjualan;
use App\Models\Role;
use App\Models\User;
use App\Services\KwitansiNumberService;
use App\Services\PenjualanService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class PenjualanSeeder extends Seeder
{
    public function run(): void
    {
        /** @var PenjualanService $penjualanService */
        $penjualanService = app(PenjualanService::class);
        /** @var KwitansiNumberService $kwitansiService */
        $kwitansiService = app(KwitansiNumberService::class);

        $defaultDealerId = MotorUnit::query()
            ->where('status', MotorUnit::STATUS_AVAILABLE)
            ->whereHas('motorPrices', fn ($q) => $q->where('status', true))
            ->value('dealer_id') ?? 2;

        $superAdmin = User::whereHas('role', fn ($q) => $q->where('role_name', RoleEnum::SuperAdmin->value))->first();

        $meRoleId    = Role::where('role_name', RoleEnum::Me->value)->value('id');
        $kacabRoleId = Role::where('role_name', RoleEnum::Kacab->value)->value('id');
        $kasirRoleId = Role::where('role_name', RoleEnum::Kasir->value)->value('id');

        $me = User::where('fk_role', $meRoleId)->whereNotNull('fk_dealer')->first()
            ?? User::firstOrCreate(
                ['email' => 'me@gmail.com'],
                [
                    'name'               => 'ME Testing',
                    'password'           => Hash::make('Me-12345'),
                    'fk_role'            => $meRoleId,
                    'fk_dealer'          => $defaultDealerId,
                    'status'             => StatusUser::Aktif->value,
                    'email_verification' => true,
                ]
            );

        $dealerId = (int) ($me->fk_dealer ?? $defaultDealerId);

        $kacab = User::where('fk_role', $kacabRoleId)->where('fk_dealer', $dealerId)->first()
            ?? User::firstOrCreate(
                ['email' => 'kacab@gmail.com'],
                [
                    'name'               => 'Kacab Testing',
                    'password'           => Hash::make('Kacab-12345'),
                    'fk_role'            => $kacabRoleId,
                    'fk_dealer'          => $dealerId,
                    'status'             => StatusUser::Aktif->value,
                    'email_verification' => true,
                ]
            );

        $kasir = User::where('fk_role', $kasirRoleId)->where('fk_dealer', $dealerId)->first()
            ?? User::firstOrCreate(
                ['email' => 'kasir@gmail.com'],
                [
                    'name'               => 'Kasir Testing',
                    'password'           => Hash::make('Kasir-12345'),
                    'fk_role'            => $kasirRoleId,
                    'fk_dealer'          => $dealerId,
                    'status'             => StatusUser::Aktif->value,
                    'email_verification' => true,
                ]
            );

        if (! $superAdmin) {
            $this->command?->error('User Super Admin belum tersedia. Jalankan DatabaseSeeder terlebih dahulu.');
            return;
        }
        $kelurahan = Kelurahan::query()->where('status', true)->with('kecamatan.kabupatenKota')->first();
        $agama     = Agama::query()->where('status', true)->first();
        $pekerjaan = Pekerjaan::query()->first();

        if (! $kelurahan || ! $agama || ! $pekerjaan) {
            $this->command?->error('Master wilayah / agama / pekerjaan belum lengkap. Jalankan DatabaseSeeder terlebih dahulu.');
            return;
        }

        $kecCode  = $kelurahan->fk_kecamatan;
        $kabCode  = $kelurahan->kecamatan?->fk_kabupaten_kota;
        $provCode = $kelurahan->kecamatan?->kabupatenKota?->fk_provinsi;

        $konsumen1 = Konsumen::firstOrCreate(
            ['nik' => '1371011205950001'],
            [
                'konsumen_name'     => 'BUDI SANTOSO',
                'fk_temp_lahir'     => $kabCode,
                'birth_date'        => '1995-05-12',
                'gender'            => JenisKelamin::LakiLaki->value,
                'ktp_address'       => 'JL. PEMUDA NO. 10 PADANG',
                'domicile_address'  => 'JL. PEMUDA NO. 10 PADANG',
                'latitude'          => '-0.9471000',
                'longitude'         => '100.4172000',
                'rt'                => '001',
                'rw'                => '002',
                'fk_kelurahan'      => $kelurahan->kelurahan_code,
                'fk_kecamatan'      => $kecCode,
                'fk_kabupaten_kota' => $kabCode,
                'fk_provinsi'       => $provCode,
                'fk_agama'          => $agama->agama_code,
                'marital_status'    => 'Kawin',
                'fk_pekerjaan'      => $pekerjaan->pekerjaan_code,
                'nationality'       => 'WNI',
                'phone'             => '081234567801',
                'email'             => 'budi.santoso@example.com',
                'foto_ktp'          => 'ktp/sample_ktp_1.jpg',
            ]
        );

        $konsumen2 = Konsumen::firstOrCreate(
            ['nik' => '1371012408920002'],
            [
                'konsumen_name'     => 'SITI RAHMAWATI',
                'fk_temp_lahir'     => $kabCode,
                'birth_date'        => '1992-08-24',
                'gender'            => JenisKelamin::Perempuan->value,
                'ktp_address'       => 'JL. KHATIB SULAIMAN NO. 25 PADANG',
                'domicile_address'  => 'JL. KHATIB SULAIMAN NO. 25 PADANG',
                'latitude'          => '-0.9242000',
                'longitude'         => '100.3626000',
                'rt'                => '003',
                'rw'                => '004',
                'fk_kelurahan'      => $kelurahan->kelurahan_code,
                'fk_kecamatan'      => $kecCode,
                'fk_kabupaten_kota' => $kabCode,
                'fk_provinsi'       => $provCode,
                'fk_agama'          => $agama->agama_code,
                'marital_status'    => 'Belum Kawin',
                'fk_pekerjaan'      => $pekerjaan->pekerjaan_code,
                'nationality'       => 'WNI',
                'phone'             => '081234567802',
                'email'             => 'siti.rahmawati@example.com',
                'foto_ktp'          => 'ktp/sample_ktp_2.jpg',
            ]
        );

        // Pastikan stok nomor kwitansi tersedia untuk dealer ini
        $tersediaCount = KwitansiNumber::where('fk_dealer', $dealerId)
            ->where('status', KwitansiNumber::STATUS_TERSEDIA)
            ->count();
        if ($tersediaCount === 0) {
            $gen = $kwitansiService->generate(['fk_dealer' => $dealerId, 'jumlah' => 10], $superAdmin);
            $this->command?->info("Generate 10 nomor kwitansi: {$gen['contoh_awal']} s/d {$gen['contoh_akhir']}");
        }

        $units = MotorUnit::query()
            ->where('dealer_id', $dealerId)
            ->where('status', MotorUnit::STATUS_AVAILABLE)
            ->whereHas('motorPrices', fn ($q) => $q->where('status', true))
            ->whereNotIn('id', Penjualan::where('status', '!=', Penjualan::STATUS_DIBATALKAN)->pluck('fk_motor_unit'))
            ->take(2)
            ->get();

        if ($units->isEmpty()) {
            $this->command?->warn('Tidak ada motor unit AVAILABLE dengan harga aktif pada dealer ME.');
            return;
        }

        $scenarios = [
            [
                'konsumen' => $konsumen1,
                'unit'     => $units[0],
                'payload'  => [
                    'fk_konsumen'          => $konsumen1->id,
                    'fk_motor_unit'        => $units[0]->id,
                    'jenis_bbn'            => 'HITAM',
                    'diskon'               => 0,
                    'catatan'              => 'Seeder siap bayar - STNK sama dengan KTP',
                    'stnk_sama_dengan_ktp' => true,
                ],
            ],
        ];

        if ($units->count() >= 2) {
            $scenarios[] = [
                'konsumen' => $konsumen2,
                'unit'     => $units[1],
                'payload'  => [
                    'fk_konsumen'          => $konsumen2->id,
                    'fk_motor_unit'        => $units[1]->id,
                    'jenis_bbn'            => 'HITAM',
                    'diskon'               => 250000,
                    'catatan'              => 'Seeder siap bayar - STNK atas nama keluarga',
                    'stnk_sama_dengan_ktp' => false,
                    'stnk_nik'             => '1371011501900009',
                    'stnk_name'            => 'AHMAD FAUZI',
                    'stnk_address'         => 'JL. KHATIB SULAIMAN NO. 25 PADANG',
                    'stnk_rt'              => '003',
                    'stnk_rw'              => '004',
                    'stnk_fk_provinsi'     => $provCode,
                    'stnk_fk_kabupaten_kota' => $kabCode,
                    'stnk_fk_kecamatan'    => $kecCode,
                    'stnk_fk_kelurahan'    => $kelurahan->kelurahan_code,
                    'stnk_phone'           => '081234567899',
                    'stnk_relation'        => 'Kakak',
                ],
            ];
        }

        foreach ($scenarios as $item) {
            $p = $penjualanService->create($item['payload'], $me);
            $p = $penjualanService->approve($p->id, $kacab);
            $p = $penjualanService->takeUnit($p->id, $me);

            $this->command?->info("Siap bayar => ID: {$p->id} | No. SPK: {$p->no_spk} | No. Faktur: {$p->no_faktur} | Total Tagihan: Rp " . number_format((float) $p->total_bayar, 0, ',', '.'));
        }
    }
}
