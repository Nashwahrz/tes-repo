<?php

namespace App\Services;

use App\Enums\RoleEnum;
use App\Models\Dealer;
use App\Models\Motor;
use App\Models\MotorPrice;
use App\Models\MotorUnit;
use App\Models\MotorUnitMovement;
use App\Models\TempMotor;
use App\Repositories\MotorStockRepository;
use App\Repositories\MotorUnitRepository;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use PhpOffice\PhpSpreadsheet\IOFactory;
use RuntimeException;

class MotorUnitService
{
    public function __construct(
        protected MotorStockRepository $stockRepo,
        protected MotorUnitRepository $unitRepo
    ) {}

    /**
     * Input unit motor fisik baru (penerimaan dari AHM):
     * Berelasi ke master.motors menggunakan item_code dan otomatis men-SUM ke motor_stocks.
     */
    public function addUnit(array $data, ?int $userId = null): MotorUnit
    {
        return DB::transaction(function () use ($data, $userId): MotorUnit {
            $itemCode    = strtoupper(trim((string) $data['item_code']));
            $nomorRangka = strtoupper(trim((string) $data['nomor_rangka']));
            $nomorMesin  = strtoupper(trim((string) $data['nomor_mesin']));

            if (MotorUnit::query()->where('nomor_rangka', $nomorRangka)->lockForUpdate()->exists()) {
                throw new RuntimeException("Unit dengan nomor rangka {$nomorRangka} sudah terdaftar.");
            }

            if (MotorUnit::query()->where('nomor_mesin', $nomorMesin)->lockForUpdate()->exists()) {
                throw new RuntimeException("Unit dengan nomor mesin {$nomorMesin} sudah terdaftar.");
            }

            $priceId = isset($data['motor_price_id']) && $data['motor_price_id'] !== '' ? (int) $data['motor_price_id'] : null;
            if ($priceId === null) {
                throw new RuntimeException("Unit dengan nomor rangka {$nomorRangka} dilewati karena ID master harga masih kosong (null).");
            }

            $price = MotorPrice::query()
                ->where('id', $priceId)
                ->where('item_code', $itemCode)
                ->where('status', true)
                ->first();

            if (! $price) {
                throw new RuntimeException("Master harga aktif (ID {$priceId}) untuk kode item {$itemCode} tidak ditemukan atau sudah non-aktif.");
            }

            $dealerId = isset($data['dealer_id']) && $data['dealer_id'] !== '' ? (int) $data['dealer_id'] : null;
            $stock    = $this->stockRepo->findOrCreate($dealerId, $itemCode);

            $unit = MotorUnit::query()->create([
                'dealer_id'      => $dealerId,
                'item_code'      => $itemCode,
                'motor_price_id' => $price->id,
                'nomor_rangka'   => $nomorRangka,
                'nomor_mesin'    => $nomorMesin,
                'status'         => MotorUnit::STATUS_AVAILABLE,
            ]);

            $this->recordMovement(
                unit: $unit,
                jenisPergerakan: MotorUnitMovement::TYPE_STOCK_IN,
                statusAwal: null,
                statusAkhir: MotorUnit::STATUS_AVAILABLE,
                userId: $userId,
                catatan: $data['catatan'] ?? 'Penerimaan unit fisik motor baru dari AHM',
                motorStockId: $stock->id,
            );

            $stock->syncFromUnits();

            return $unit->fresh(['motor', 'motorPrice', 'motorPrices', 'dealer']);
        });
    }

    /**
     * Import data penerimaan unit fisik motor secara massal dari file Excel (.xlsx / .xls).
     * Format kolom wajib: dealer_id, item_code, motor_price_id, nomor_rangka, nomor_mesin
     * Format kolom opsional: catatan
     */
    public function importFromExcel(string $filePath, ?int $userId = null): array
    {
        $spreadsheet = IOFactory::load($filePath);
        $worksheet   = $spreadsheet->getActiveSheet();
        $rows        = $worksheet->toArray(null, true, true, true);

        if (empty($rows)) {
            return [
                'success'  => 0,
                'failed'   => 0,
                'errors'   => ['File Excel kosong.'],
                'imported' => [],
            ];
        }

        $header           = array_shift($rows);
        $normalizedHeader = array_map(fn ($h) => strtolower(trim((string) $h)), $header);
        $expectedHeader   = ['dealer_id', 'item_code', 'motor_price_id', 'nomor_rangka', 'nomor_mesin'];
        $actualHeader     = array_values(array_filter($normalizedHeader, fn ($h) => $h !== ''));

        if (array_slice($actualHeader, 0, count($expectedHeader)) !== $expectedHeader) {
            return [
                'success'  => 0,
                'failed'   => 0,
                'errors'   => ['Header Excel tidak sesuai format. Harus: ' . implode(', ', $expectedHeader) . ' (opsional: catatan)'],
                'imported' => [],
            ];
        }

        $columnMap = array_flip($normalizedHeader);

        $rules = [
            // 'dealer_id'      => ['required', 'integer', Rule::exists(Dealer::class, 'id')],
            'dealer_id'      => ['nullable', 'integer', Rule::exists(Dealer::class, 'id')],
            'item_code'      => ['required', 'string', 'max:6', Rule::exists(Motor::class, 'item_code')],
            'motor_price_id' => ['required', 'integer', Rule::exists(MotorPrice::class, 'id')],
            'nomor_rangka'   => ['required', 'string', 'max:50'],
            'nomor_mesin'    => ['required', 'string', 'max:50'],
            'catatan'        => ['nullable', 'string', 'max:500'],
        ];

        $messages = [
            // 'dealer_id.required'      => 'ID dealer wajib diisi.',
            'dealer_id.integer'       => 'ID dealer harus berupa angka.',
            'dealer_id.exists'        => 'Data dealer tidak ditemukan.',
            'item_code.required'      => 'Kode item motor wajib diisi.',
            'item_code.max'           => 'Kode item motor maksimal 6 karakter.',
            'item_code.exists'        => 'Kode item motor tidak ditemukan di master motor.',
            'motor_price_id.required' => 'ID master harga wajib diisi (baris dilewati karena harga masih null).',
            'motor_price_id.integer'  => 'ID master harga harus berupa angka.',
            'motor_price_id.exists'   => 'Master harga tidak ditemukan.',
            'nomor_rangka.required'   => 'Nomor rangka wajib diisi.',
            'nomor_rangka.max'        => 'Nomor rangka maksimal 50 karakter.',
            'nomor_mesin.required'    => 'Nomor mesin wajib diisi.',
            'nomor_mesin.max'         => 'Nomor mesin maksimal 50 karakter.',
            'catatan.max'             => 'Catatan maksimal 500 karakter.',
        ];

        $restrictedDealerId = null;
        if (Auth::check()) {
            $authUser = Auth::user();
            $roleName = $authUser->relationLoaded('role')
                ? $authUser->role?->role_name
                : $authUser->role()->value('role_name');

            if ($roleName !== RoleEnum::SuperAdmin->value && $authUser->fk_dealer) {
                $restrictedDealerId = (int) $authUser->fk_dealer;
            }
        }

        $success  = 0;
        $failed   = 0;
        $errors   = [];
        $imported = [];

        foreach ($rows as $rowIndex => $row) {
            $rowNumber = $rowIndex + 1;

            $dealerRaw   = trim((string) ($row[$columnMap['dealer_id']] ?? ''));
            $itemCode    = strtoupper(trim((string) ($row[$columnMap['item_code']] ?? '')));
            $priceRaw    = trim((string) ($row[$columnMap['motor_price_id']] ?? ''));
            $nomorRangka = strtoupper(trim((string) ($row[$columnMap['nomor_rangka']] ?? '')));
            $nomorMesin  = strtoupper(trim((string) ($row[$columnMap['nomor_mesin']] ?? '')));
            $catatanRaw  = isset($columnMap['catatan']) ? trim((string) ($row[$columnMap['catatan']] ?? '')) : '';

            if ($dealerRaw === '' && $itemCode === '' && $priceRaw === '' && $nomorRangka === '' && $nomorMesin === '') {
                continue;
            }

            $rowData = [
                'dealer_id'      => $dealerRaw !== '' ? (is_numeric($dealerRaw) ? (int) $dealerRaw : $dealerRaw) : null,
                'item_code'      => $itemCode,
                'motor_price_id' => $priceRaw !== '' ? (is_numeric($priceRaw) ? (int) $priceRaw : $priceRaw) : null,
                'nomor_rangka'   => $nomorRangka,
                'nomor_mesin'    => $nomorMesin,
                'catatan'        => $catatanRaw !== '' ? $catatanRaw : null,
            ];

            $validator = Validator::make($rowData, $rules, $messages);

            if ($validator->fails()) {
                $failed++;
                $errors[] = "Baris {$rowNumber}: " . implode(', ', $validator->errors()->all());
                continue;
            }

            if ($restrictedDealerId !== null) {
                if ($rowData['dealer_id'] === null) {
                    $rowData['dealer_id'] = $restrictedDealerId;
                } elseif ((int) $rowData['dealer_id'] !== $restrictedDealerId) {
                    $failed++;
                    $errors[] = "Baris {$rowNumber}: Anda tidak memiliki akses menginput unit untuk dealer ID {$rowData['dealer_id']}.";
                    continue;
                }
            }

            try {
                $imported[] = $this->addUnit($rowData, $userId);
                $success++;
            } catch (RuntimeException $e) {
                $failed++;
                $errors[] = "Baris {$rowNumber}: " . $e->getMessage();
            }
        }

        return [
            'success'  => $success,
            'failed'   => $failed,
            'errors'   => $errors,
            'imported' => $imported,
        ];
    }

    /**
     * Perbarui data unit fisik motor & sinkronkan stok jika status berubah.
     */
    public function updateUnit(int $unitId, array $data, ?int $userId = null): MotorUnit
    {
        return DB::transaction(function () use ($unitId, $data, $userId): MotorUnit {
            /** @var MotorUnit|null $unit */
            $unit = MotorUnit::query()->where('id', $unitId)->lockForUpdate()->first();

            if (! $unit) {
                throw new RuntimeException('Unit fisik motor tidak ditemukan.');
            }

            $updatePayload = [];

            if (array_key_exists('motor_price_id', $data)) {
                $newPriceId = $data['motor_price_id'] !== null ? (int) $data['motor_price_id'] : null;
                if ($newPriceId === null) {
                    throw new RuntimeException('ID master harga tidak boleh dikosongkan.');
                }

                $validPrice = MotorPrice::query()
                    ->where('id', $newPriceId)
                    ->where('item_code', $unit->item_code)
                    ->where('status', true)
                    ->exists();

                if (! $validPrice) {
                    throw new RuntimeException("Master harga aktif (ID {$newPriceId}) untuk kode item {$unit->item_code} tidak ditemukan atau sudah non-aktif.");
                }

                $updatePayload['motor_price_id'] = $newPriceId;
            }

            if (isset($data['nomor_rangka'])) {
                $newRangka = strtoupper(trim((string) $data['nomor_rangka']));
                if ($newRangka !== $unit->nomor_rangka && MotorUnit::query()->where('nomor_rangka', $newRangka)->where('id', '!=', $unit->id)->lockForUpdate()->exists()) {
                    throw new RuntimeException("Unit dengan nomor rangka {$newRangka} sudah terdaftar.");
                }
                $updatePayload['nomor_rangka'] = $newRangka;
            }

            if (isset($data['nomor_mesin'])) {
                $newMesin = strtoupper(trim((string) $data['nomor_mesin']));
                if ($newMesin !== $unit->nomor_mesin && MotorUnit::query()->where('nomor_mesin', $newMesin)->where('id', '!=', $unit->id)->lockForUpdate()->exists()) {
                    throw new RuntimeException("Unit dengan nomor mesin {$newMesin} sudah terdaftar.");
                }
                $updatePayload['nomor_mesin'] = $newMesin;
            }

            $statusAwal = $unit->status;
            if (isset($data['status']) && $data['status'] !== $unit->status) {
                $statusAkhir = strtoupper(trim((string) $data['status']));
                $updatePayload['status'] = $statusAkhir;

                $this->recordMovement(
                    unit: $unit,
                    jenisPergerakan: MotorUnitMovement::TYPE_STATUS_CHANGE,
                    statusAwal: $statusAwal,
                    statusAkhir: $statusAkhir,
                    userId: $userId,
                    catatan: $data['catatan'] ?? "Perubahan status unit dari {$statusAwal} ke {$statusAkhir}",
                );
            }

            if (!empty($updatePayload)) {
                $unit->update($updatePayload);
                $this->syncStockForUnit($unit);
            }

            return $unit->fresh(['motor', 'motorPrice', 'dealer', 'tempMotor.dikunciOleh']);
        });
    }

    /**
     * Kunci unit saat dipilih di proses penjualan (status menjadi RESERVED / Dalam Proses).
     * Data pengunci disimpan ke tabel temp.temp_motors.
     */
    public function reserveUnit(
        int $unitId,
        ?int $userId = null,
        ?CarbonInterface $dikunciSampai = null,
        ?string $catatan = null
    ): MotorUnit {
        return DB::transaction(function () use ($unitId, $userId, $dikunciSampai, $catatan): MotorUnit {
            /** @var MotorUnit|null $unit */
            $unit = MotorUnit::query()->where('id', $unitId)->lockForUpdate()->first();

            if (! $unit) {
                throw new RuntimeException('Unit fisik motor tidak ditemukan.');
            }

            if ($unit->status !== MotorUnit::STATUS_AVAILABLE) {
                throw new RuntimeException("Unit dengan nomor mesin {$unit->nomor_mesin} tidak dapat dikunci karena sedang berstatus {$unit->status}.");
            }

            $statusAwal = $unit->status;

            $unit->update([
                'status' => MotorUnit::STATUS_RESERVED,
            ]);

            TempMotor::updateOrCreate(
                ['master_unit_id' => $unit->id],
                [
                    'dikunci_oleh'   => $userId,
                    'dikunci_sampai' => $dikunciSampai,
                    'catatan'        => $catatan,
                ]
            );

            $this->recordMovement(
                unit: $unit,
                jenisPergerakan: MotorUnitMovement::TYPE_RESERVE,
                statusAwal: $statusAwal,
                statusAkhir: MotorUnit::STATUS_RESERVED,
                userId: $userId,
                catatan: $catatan ?? 'Unit dikunci untuk proses penjualan',
            );

            $this->syncStockForUnit($unit);

            return $unit->fresh(['motor', 'motorPrice', 'dealer', 'tempMotor.dikunciOleh']);
        });
    }

    /**
     * Lepas kunci unit jika penjualan dibatalkan sehingga kembali AVAILABLE,
     * dan hapus data kunci dari temp.temp_motors.
     */
    public function releaseUnit(
        int $unitId,
        ?int $userId = null,
        ?string $catatan = null
    ): MotorUnit {
        return DB::transaction(function () use ($unitId, $userId, $catatan): MotorUnit {
            /** @var MotorUnit|null $unit */
            $unit = MotorUnit::query()->where('id', $unitId)->lockForUpdate()->first();

            if (! $unit) {
                throw new RuntimeException('Unit fisik motor tidak ditemukan.');
            }

            if ($unit->status !== MotorUnit::STATUS_RESERVED) {
                throw new RuntimeException("Kunci unit tidak dapat dilepas dari status {$unit->status}.");
            }

            $statusAwal = $unit->status;

            $unit->update([
                'status' => MotorUnit::STATUS_AVAILABLE,
            ]);

            TempMotor::query()->where('master_unit_id', $unit->id)->delete();

            $this->recordMovement(
                unit: $unit,
                jenisPergerakan: MotorUnitMovement::TYPE_RELEASE,
                statusAwal: $statusAwal,
                statusAkhir: MotorUnit::STATUS_AVAILABLE,
                userId: $userId,
                catatan: $catatan ?? 'Kunci unit dilepas kembali ke AVAILABLE',
            );

            $this->syncStockForUnit($unit);

            return $unit->fresh(['motor', 'motorPrice', 'dealer', 'tempMotor']);
        });
    }

    /**
     * Finalisasi penjualan unit (status menjadi SOLD), hapus kunci di temp.temp_motors, & update motor_stocks.
     */
    public function sellUnit(
        int $unitId,
        ?int $userId = null,
        ?string $catatan = null
    ): MotorUnit {
        return DB::transaction(function () use ($unitId, $userId, $catatan): MotorUnit {
            /** @var MotorUnit|null $unit */
            $unit = MotorUnit::query()->where('id', $unitId)->lockForUpdate()->first();

            if (! $unit) {
                throw new RuntimeException('Unit fisik motor tidak ditemukan.');
            }

            if (! in_array($unit->status, [MotorUnit::STATUS_AVAILABLE, MotorUnit::STATUS_RESERVED], true)) {
                throw new RuntimeException("Unit dengan status {$unit->status} tidak dapat dijual.");
            }

            $statusAwal = $unit->status;

            $unit->update([
                'status'          => MotorUnit::STATUS_SOLD,
                'tanggal_terjual' => now(),
            ]);

            TempMotor::query()->where('master_unit_id', $unit->id)->delete();

            $this->recordMovement(
                unit: $unit,
                jenisPergerakan: MotorUnitMovement::TYPE_SELL,
                statusAwal: $statusAwal,
                statusAkhir: MotorUnit::STATUS_SOLD,
                userId: $userId,
                catatan: $catatan ?? 'Penjualan unit selesai (SOLD)',
            );

            $this->syncStockForUnit($unit);

            return $unit->fresh(['motor', 'motorPrice', 'dealer']);
        });
    }

    private function syncStockForUnit(MotorUnit $unit): void
    {
        $this->stockRepo->findOrCreate($unit->dealer_id, $unit->item_code)->syncFromUnits();
    }

    private function recordMovement(
        MotorUnit $unit,
        string $jenisPergerakan,
        ?string $statusAwal,
        string $statusAkhir,
        ?int $userId,
        ?string $catatan,
        ?int $motorStockId = null,
    ): void {
        $stockId = $motorStockId ?? $this->stockRepo->findOrCreate($unit->dealer_id, $unit->item_code)->id;

        MotorUnitMovement::query()->create([
            'motor_unit_id'    => $unit->id,
            'motor_stock_id'   => $stockId,
            'dealer_id'        => $unit->dealer_id,
            'item_code'        => $unit->item_code,
            'jenis_pergerakan' => $jenisPergerakan,
            'status_awal'      => $statusAwal,
            'status_akhir'     => $statusAkhir,
            'user_id'          => $userId,
            'catatan'          => $catatan,
            'created_at'       => now(),
        ]);
    }
}
