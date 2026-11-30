<?php

namespace Database\Seeders;

use App\Models\Motor;
use App\Models\MotorPrice;
use Illuminate\Database\Seeder;
use PhpOffice\PhpSpreadsheet\IOFactory;

class MotorPriceSeeder extends Seeder
{
    public function run(): void
    {
        $path = database_path('seeders/data/motor_price.xlsx');

        if (! is_file($path)) {
            $this->command?->error("File tidak ditemukan: {$path}");
            return;
        }

        $validItemCodes = Motor::query()
            ->pluck('item_code')
            ->map(fn ($code) => strtoupper(trim((string) $code)))
            ->flip();

        $reader = IOFactory::createReaderForFile($path);
        $reader->setReadDataOnly(true);
        $sheetRows = $reader->load($path)->getActiveSheet()->toArray(null, true, false, false);

        $seededCount  = 0;
        $skippedCount = 0;

        foreach ($sheetRows as $i => $cols) {
            $itemCode     = strtoupper(trim((string) ($cols[0] ?? '')));
            $tahunRaw     = trim((string) ($cols[1] ?? ''));
            $hargaKosong  = $cols[2] ?? '';
            $bbnHitam     = $cols[3] ?? '';
            $bbnMerah     = $cols[4] ?? '';
            $statusRaw    = strtolower(trim((string) ($cols[5] ?? 'aktif')));

            if ($itemCode === '' && $tahunRaw === '') {
                continue;
            }

            if ($i === 0 && strtolower($itemCode) === 'item_code') {
                continue;
            }

            if (! $validItemCodes->has($itemCode) || ! is_numeric($tahunRaw) || ! is_numeric($hargaKosong) || ! is_numeric($bbnHitam) || ! is_numeric($bbnMerah)) {
                $skippedCount++;
                continue;
            }

            $tahunProduksi = (int) $tahunRaw;
            $isActive      = in_array($statusRaw, ['aktif', '1', 'true', ''], true);

            $existingActive = MotorPrice::query()
                ->where('item_code', $itemCode)
                ->where('tahun_produksi', $tahunProduksi)
                ->where('status', true)
                ->first();

            if ($existingActive) {
                $existingActive->update([
                    'harga_kosong'   => (float) $hargaKosong,
                    'bbn_tnkb_hitam' => (float) $bbnHitam,
                    'bbn_tnkb_merah' => (float) $bbnMerah,
                    'status'         => $isActive,
                ]);
            } else {
                MotorPrice::query()->create([
                    'item_code'      => $itemCode,
                    'tahun_produksi' => $tahunProduksi,
                    'harga_kosong'   => (float) $hargaKosong,
                    'bbn_tnkb_hitam' => (float) $bbnHitam,
                    'bbn_tnkb_merah' => (float) $bbnMerah,
                    'status'         => $isActive,
                ]);
            }

            $seededCount++;
        }

        $this->command?->info("{$seededCount} master harga motor di-seed dari motor_price.xlsx ({$skippedCount} baris dilewati).");
    }
}
