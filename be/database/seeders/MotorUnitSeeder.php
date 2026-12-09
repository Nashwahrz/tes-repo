<?php

namespace Database\Seeders;

use App\Models\Dealer;
use App\Models\Motor;
use App\Models\MotorStock;
use App\Models\MotorUnit;
use App\Models\MotorUnitMovement;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class MotorUnitSeeder extends Seeder
{
    public function run(): void
    {
        $path = database_path('seeders/data/motor_unit.SL');
        if (! is_file($path)) {
            $path = database_path('seeders/data/motor_unit.sl');
        }

        if (! is_file($path)) {
            $this->command?->error("File tidak ditemukan: {$path}");
            return;
        }

        $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if ($lines === false || empty($lines)) {
            $this->command?->warn('File motor_unit.SL kosong.');
            return;
        }

        $validItemCodes = Motor::query()
            ->pluck('item_code')
            ->map(fn ($code) => strtoupper(trim((string) $code)))
            ->flip();

        $mainDealerId = Dealer::withoutGlobalScopes()
            ->where('dealer_name', 'Main Dealer')
            ->value('id');

        $actorId = User::query()->value('id');

        $seededCount      = 0;
        $updatedCount     = 0;
        $skippedCount     = 0;
        $affectedStockIds = [];

        DB::transaction(function () use (
            $lines,
            $validItemCodes,
            $mainDealerId,
            $actorId,
            &$seededCount,
            &$updatedCount,
            &$skippedCount,
            &$affectedStockIds
        ) {
            foreach ($lines as $i => $rawLine) {
                $lineNumber = $i + 1;
                $line = preg_replace('/^\xEF\xBB\xBF/', '', trim($rawLine));
                if ($line === '') {
                    continue;
                }

                $cols = explode(';', $line);
                if (count($cols) < 4) {
                    $this->command?->warn("Baris {$lineNumber} dilewati (kolom kurang).");
                    $skippedCount++;
                    continue;
                }

                $mesinTanpaSpasi = strtoupper(str_replace(' ', '', $this->clean($cols[11] ?? '')));
                $mesinSpasi      = strtoupper(str_replace(' ', '', $this->clean($cols[0] ?? '')));
                $nomorMesin      = $mesinTanpaSpasi !== '' ? $mesinTanpaSpasi : $mesinSpasi;
                $nomorRangka     = strtoupper($this->clean($cols[1] ?? ''));
                $typeCode        = strtoupper($this->clean($cols[2] ?? ''));
                $colorCode       = strtoupper($this->clean($cols[3] ?? ''));
                $itemCode        = ($typeCode !== '' && $colorCode !== '') ? "{$typeCode}-{$colorCode}" : '';
                $kodeDo          = strtoupper($this->clean($cols[5] ?? ''));
                $noSuratJalan    = $this->clean($cols[6] ?? '');
                $tglSuratJalan   = $this->parseSlDate($this->clean($cols[7] ?? ''));
                $noPolisi        = strtoupper($this->clean($cols[8] ?? ''));
                $kodeNegara      = strtoupper($this->clean($cols[12] ?? ''));
                $tahunRaw        = $this->clean($cols[15] ?? '');
                $tahunInt        = $tahunRaw !== '' && is_numeric($tahunRaw) ? (int) $tahunRaw : 2026;

                if ($itemCode === '' || $nomorRangka === '' || $nomorMesin === '') {
                    $this->command?->warn("Baris {$lineNumber} dilewati (data wajib kurang).");
                    $skippedCount++;
                    continue;
                }

                if (! $validItemCodes->has($itemCode)) {
                    $this->command?->warn("Baris {$lineNumber} dilewati (item_code '{$itemCode}' tidak ditemukan di master.motors).");
                    $skippedCount++;
                    continue;
                }

                $existingUnit = MotorUnit::query()
                    ->where('nomor_rangka', $nomorRangka)
                    ->orWhere('nomor_mesin', $nomorMesin)
                    ->first();

                if ($existingUnit) {
                    $patch = [];
                    if ($existingUnit->tahun_produksi === null) {
                        $patch['tahun_produksi'] = $tahunInt;
                    }
                    if ($existingUnit->kode_do === null && $kodeDo !== '') {
                        $patch['kode_do'] = $kodeDo;
                    }
                    if ($existingUnit->no_surat_jalan === null && $noSuratJalan !== '') {
                        $patch['no_surat_jalan'] = $noSuratJalan;
                    }
                    if ($existingUnit->tgl_surat_jalan === null && $tglSuratJalan !== null) {
                        $patch['tgl_surat_jalan'] = $tglSuratJalan;
                    }
                    if ($existingUnit->no_polisi === null && $noPolisi !== '') {
                        $patch['no_polisi'] = $noPolisi;
                    }
                    if ($existingUnit->kode_negara === null && $kodeNegara !== '') {
                        $patch['kode_negara'] = $kodeNegara;
                    }

                    if (! empty($patch)) {
                        $existingUnit->update($patch);
                        $updatedCount++;
                    }
                    continue;
                }

                $stock = MotorStock::firstOrCreate(
                    ['dealer_id' => $mainDealerId, 'item_code' => $itemCode],
                    ['stok_tersedia' => 0, 'stok_dalam_proses' => 0, 'stok_dalam_perjalanan' => 0, 'stok_rusak' => 0, 'stok_gudang' => 0, 'stok_terjual' => 0]
                );

                $unit = MotorUnit::query()->create([
                    'dealer_id'       => $mainDealerId,
                    'item_code'       => $itemCode,
                    'tahun_produksi'  => $tahunInt,
                    'kode_do'         => $kodeDo !== '' ? $kodeDo : null,
                    'no_surat_jalan'  => $noSuratJalan !== '' ? $noSuratJalan : null,
                    'tgl_surat_jalan' => $tglSuratJalan,
                    'no_polisi'       => $noPolisi !== '' ? $noPolisi : null,
                    'kode_negara'     => $kodeNegara !== '' ? $kodeNegara : null,
                    'nomor_rangka'    => $nomorRangka,
                    'nomor_mesin'     => $nomorMesin,
                    'status'          => MotorUnit::STATUS_AVAILABLE,
                ]);

                MotorUnitMovement::query()->create([
                    'motor_unit_id'    => $unit->id,
                    'motor_stock_id'   => $stock->id,
                    'dealer_id'        => $mainDealerId,
                    'item_code'        => $itemCode,
                    'jenis_pergerakan' => MotorUnitMovement::TYPE_STOCK_IN,
                    'status_awal'      => null,
                    'status_akhir'     => MotorUnit::STATUS_AVAILABLE,
                    'user_id'          => $actorId,
                    'catatan'          => 'Seed data unit motor dari file .sl',
                    'created_at'       => now(),
                ]);

                $affectedStockIds[$stock->id] = $stock;
                $seededCount++;
            }

            foreach ($affectedStockIds as $stock) {
                $stock->syncFromUnits();
            }
        });

        $this->command?->info("{$seededCount} unit motor di-seed, {$updatedCount} unit dilengkapi ({$skippedCount} baris dilewati).");
    }

    private function parseSlDate(string $raw): ?string
    {
        if ($raw === '') {
            return null;
        }

        if (preg_match('/^\d{8}$/', $raw) === 1) {
            $parsed = Carbon::createFromFormat('!dmY', $raw);
            if ($parsed && $parsed->format('dmY') === $raw) {
                return $parsed->format('Y-m-d');
            }
        }

        return null;
    }

    private function clean(mixed $value): string
    {
        return trim(str_replace("\xC2\xA0", ' ', (string) $value));
    }
}
