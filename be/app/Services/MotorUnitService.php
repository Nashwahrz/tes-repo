<?php

namespace App\Services;

use App\Enums\RoleEnum;
use App\Models\Dealer;
use App\Models\Motor;
use App\Models\MotorDistribution;
use App\Models\MotorDistributionItem;
use App\Models\MotorPrice;
use App\Models\MotorUnit;
use App\Models\MotorUnitMovement;
use App\Models\Penjualan;
use App\Models\TempMotor;
use App\Models\User;
use App\Repositories\MotorStockRepository;
use App\Repositories\MotorUnitRepository;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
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

            $errors = [];

            if (MotorUnit::query()->where('nomor_rangka', $nomorRangka)->lockForUpdate()->exists()) {
                $errors[] = "Unit dengan nomor rangka {$nomorRangka} sudah terdaftar.";
            }

            if (MotorUnit::query()->where('nomor_mesin', $nomorMesin)->lockForUpdate()->exists()) {
                $errors[] = "Unit dengan nomor mesin {$nomorMesin} sudah terdaftar.";
            }

            $tahunProduksi = isset($data['tahun_produksi']) && $data['tahun_produksi'] !== '' ? (int) $data['tahun_produksi'] : null;
            if ($tahunProduksi === null) {
                $errors[] = "Unit dengan nomor rangka {$nomorRangka} dilewati karena tahun produksi masih kosong.";
            }

            if (! empty($errors)) {
                throw new RuntimeException(implode(' ', $errors));
            }

            $dealerId = isset($data['dealer_id']) && $data['dealer_id'] !== ''
                ? (int) $data['dealer_id']
                : Dealer::withoutGlobalScopes()->where('dealer_name', 'Main Dealer')->value('id');
            $stock    = $this->stockRepo->findOrCreate($dealerId, $itemCode);

            $unit = MotorUnit::query()->create([
                'dealer_id'       => $dealerId,
                'item_code'       => $itemCode,
                'tahun_produksi'  => $tahunProduksi,
                'kode_do'         => isset($data['kode_do']) && trim((string) $data['kode_do']) !== '' ? strtoupper(trim((string) $data['kode_do'])) : null,
                'no_surat_jalan'  => isset($data['no_surat_jalan']) && trim((string) $data['no_surat_jalan']) !== '' ? trim((string) $data['no_surat_jalan']) : null,
                'tgl_surat_jalan' => ! empty($data['tgl_surat_jalan']) ? $data['tgl_surat_jalan'] : null,
                'no_polisi'       => isset($data['no_polisi']) && trim((string) $data['no_polisi']) !== '' ? strtoupper(trim((string) $data['no_polisi'])) : null,
                'kode_negara'     => isset($data['kode_negara']) && trim((string) $data['kode_negara']) !== '' ? strtoupper(trim((string) $data['kode_negara'])) : null,
                'nomor_rangka'    => $nomorRangka,
                'nomor_mesin'     => $nomorMesin,
                'status'          => MotorUnit::STATUS_AVAILABLE,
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

            return $unit->fresh(['motor', 'motorPrices', 'dealer']);
        });
    }

    /**
     * Import data penerimaan unit fisik motor secara massal dari file Excel (.xlsx / .xls).
     * Format kolom wajib: dealer_id, item_code, tahun_produksi, nomor_rangka, nomor_mesin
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
        $expectedHeader   = ['dealer_id', 'item_code', 'tahun_produksi', 'nomor_rangka', 'nomor_mesin'];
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
            'tahun_produksi' => ['required', 'integer', 'min:2000', 'max:2100'],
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
            'tahun_produksi.required' => 'Tahun produksi wajib diisi.',
            'tahun_produksi.integer'  => 'Tahun produksi harus berupa angka tahun.',
            'tahun_produksi.min'      => 'Tahun produksi minimal tahun 2000.',
            'tahun_produksi.max'      => 'Tahun produksi maksimal tahun 2100.',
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

        $failed     = 0;
        $errors     = [];
        $validRows  = [];
        $seenRangka = [];
        $seenMesin  = [];

        foreach ($rows as $rowIndex => $row) {
            $rowNumber = $rowIndex + 1;

            $dealerRaw   = trim((string) ($row[$columnMap['dealer_id']] ?? ''));
            $itemCode    = strtoupper(trim((string) ($row[$columnMap['item_code']] ?? '')));
            $tahunRaw    = trim((string) ($row[$columnMap['tahun_produksi']] ?? ''));
            $nomorRangka = strtoupper(trim((string) ($row[$columnMap['nomor_rangka']] ?? '')));
            $nomorMesin  = strtoupper(trim((string) ($row[$columnMap['nomor_mesin']] ?? '')));
            $catatanRaw  = isset($columnMap['catatan']) ? trim((string) ($row[$columnMap['catatan']] ?? '')) : '';

            if ($dealerRaw === '' && $itemCode === '' && $tahunRaw === '' && $nomorRangka === '' && $nomorMesin === '') {
                continue;
            }

            $rowData = [
                'dealer_id'      => $dealerRaw !== '' ? (is_numeric($dealerRaw) ? (int) $dealerRaw : $dealerRaw) : null,
                'item_code'      => $itemCode,
                'tahun_produksi' => $tahunRaw !== '' ? (is_numeric($tahunRaw) ? (int) $tahunRaw : $tahunRaw) : null,
                'nomor_rangka'   => $nomorRangka,
                'nomor_mesin'    => $nomorMesin,
                'catatan'        => $catatanRaw !== '' ? $catatanRaw : null,
            ];

            if ($restrictedDealerId !== null && $rowData['dealer_id'] === null) {
                $rowData['dealer_id'] = $restrictedDealerId;
            }

            $rowErrors = $this->collectRowValidationErrors(
                $rowData,
                $rules,
                $messages,
                $restrictedDealerId,
                $rowNumber,
                $seenRangka,
                $seenMesin
            );

            if (! empty($rowErrors)) {
                $failed++;
                $errors[] = "Baris {$rowNumber}: " . implode(' ', $rowErrors);
                continue;
            }

            $validRows[$rowNumber] = $rowData;
        }

        return $this->commitValidatedImportRows($validRows, $errors, $failed, $userId);
    }

    /**
     * Import data penerimaan unit fisik motor secara massal dari file .sl (semicolon-separated).
     * Kolom: NO_MESIN(spasi);NO_RANGKA;kode_tipe;kode_warna;kode_md;kode_do;no_surat_jalan;tgl_surat_jalan;no_polisi;nama_ekspedisi;kode_md;no_mesin;kode_negara;nama_md;kota_md;tahun_produksi(default 2026)
     */
    public function importFromSl(string $filePath, ?int $userId = null, ?int $dealerId = null): array
    {
        $lines = file($filePath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if ($lines === false || empty($lines)) {
            return [
                'success'  => 0,
                'failed'   => 1,
                'errors'   => ['File shipping list (.sl) kosong atau tidak dapat dibaca.'],
                'imported' => [],
            ];
        }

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

        $targetDealerId = $restrictedDealerId ?? $dealerId;

        $rules = [
            'item_code'      => ['required', 'string', 'max:6', Rule::exists(Motor::class, 'item_code')],
            'tahun_produksi' => ['required', 'integer', 'min:2000', 'max:2100'],
            'nomor_rangka'    => ['required', 'string', 'max:50'],
            'nomor_mesin'     => ['required', 'string', 'max:50'],
            'kode_do'         => ['nullable', 'string', 'max:50'],
            'no_surat_jalan'  => ['nullable', 'string', 'max:100'],
            'tgl_surat_jalan' => ['nullable', 'date_format:Y-m-d'],
            'no_polisi'       => ['nullable', 'string', 'max:30'],
            'kode_negara'     => ['nullable', 'string', 'max:20'],
        ];

        $messages = [
            'item_code.required'          => 'Kode tipe dan kode warna (item_code) wajib diisi.',
            'item_code.max'               => 'Kode item ":input" maksimal 6 karakter.',
            'item_code.exists'            => 'Kode item ":input" tidak ditemukan di master motor.',
            'tahun_produksi.required'     => 'Tahun produksi wajib diisi.',
            'tahun_produksi.integer'      => 'Tahun produksi ":input" tidak sesuai, harus berupa angka tahun (contoh: 2026).',
            'tahun_produksi.min'          => 'Tahun produksi ":input" minimal tahun 2000.',
            'tahun_produksi.max'          => 'Tahun produksi ":input" maksimal tahun 2100.',
            'nomor_rangka.required'       => 'Nomor rangka wajib diisi.',
            'nomor_rangka.max'            => 'Nomor rangka ":input" maksimal 50 karakter.',
            'nomor_mesin.required'        => 'Nomor mesin wajib diisi.',
            'nomor_mesin.max'             => 'Nomor mesin ":input" maksimal 50 karakter.',
            'tgl_surat_jalan.date_format' => 'Tanggal surat jalan ":input" tidak valid (format harus ddmmyyyy).',
        ];

        $failed     = 0;
        $errors     = [];
        $validRows  = [];
        $seenRangka = [];
        $seenMesin  = [];

        foreach ($lines as $index => $line) {
            $lineNumber = $index + 1;
            $line = preg_replace('/^\xEF\xBB\xBF/', '', trim($line));
            if ($line === '') {
                continue;
            }

            $cols = explode(';', $line);
            if (count($cols) === 1) {
                $failed++;
                $errors[] = "Baris {$lineNumber}: Format file .sl tidak sesuai (tidak ditemukan pemisah titik koma ';').";
                continue;
            }
            if (count($cols) < 4) {
                $failed++;
                $errors[] = "Baris {$lineNumber}: Format kolom shipping list tidak lengkap (ditemukan " . count($cols) . ' kolom, minimal 4 kolom: no_mesin;no_rangka;kode_tipe;kode_warna).';
                continue;
            }

            $mesinTanpaSpasi = strtoupper(str_replace(' ', '', trim((string) ($cols[11] ?? ''))));
            $mesinSpasi      = strtoupper(str_replace(' ', '', trim((string) ($cols[0] ?? ''))));
            $nomorMesin      = $mesinTanpaSpasi !== '' ? $mesinTanpaSpasi : $mesinSpasi;
            $nomorRangka     = strtoupper(trim((string) ($cols[1] ?? '')));
            $typeCode        = strtoupper(trim((string) ($cols[2] ?? '')));
            $colorCode       = strtoupper(trim((string) ($cols[3] ?? '')));
            $itemCode        = ($typeCode !== '' && $colorCode !== '') ? "{$typeCode}-{$colorCode}" : '';
            $tahunRaw        = trim((string) ($cols[15] ?? ''));
            $tahunProduksi   = $tahunRaw !== '' ? (is_numeric($tahunRaw) ? (int) $tahunRaw : $tahunRaw) : 2026;

            $kodeDo           = strtoupper(trim((string) ($cols[5] ?? '')));
            $noSuratJalan     = trim((string) ($cols[6] ?? ''));
            $tglSuratJalanRaw = trim((string) ($cols[7] ?? ''));
            $tglSuratJalan    = $this->parseSlDate($tglSuratJalanRaw);
            $noPolisi         = strtoupper(trim((string) ($cols[8] ?? '')));
            $kodeNegara       = strtoupper(trim((string) ($cols[12] ?? '')));

            $catatanParts = ['Import file shipping list'];
            if ($kodeDo !== '') {
                $catatanParts[] = "DO: {$kodeDo}";
            }
            if ($noSuratJalan !== '') {
                $catatanParts[] = "SJ: {$noSuratJalan}";
            }

            $rowData = [
                'dealer_id'       => $targetDealerId,
                'item_code'       => $itemCode,
                'tahun_produksi'  => $tahunProduksi,
                'kode_do'         => $kodeDo !== '' ? $kodeDo : null,
                'no_surat_jalan'  => $noSuratJalan !== '' ? $noSuratJalan : null,
                'tgl_surat_jalan' => $tglSuratJalan,
                'no_polisi'       => $noPolisi !== '' ? $noPolisi : null,
                'kode_negara'     => $kodeNegara !== '' ? $kodeNegara : null,
                'nomor_rangka'    => $nomorRangka,
                'nomor_mesin'     => $nomorMesin,
                'catatan'         => implode(' | ', $catatanParts),
            ];

            $rowErrors = $this->collectRowValidationErrors(
                $rowData,
                $rules,
                $messages,
                $restrictedDealerId,
                $lineNumber,
                $seenRangka,
                $seenMesin
            );

            if (! empty($rowErrors)) {
                $failed++;
                $errors[] = "Baris {$lineNumber}: " . implode(' ', $rowErrors);
                continue;
            }

            $validRows[$lineNumber] = $rowData;
        }

        return $this->commitValidatedImportRows($validRows, $errors, $failed, $userId);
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

            if ($unit->status === MotorUnit::STATUS_SOLD) {
                throw new RuntimeException('Unit yang sudah terjual (SOLD) tidak dapat diubah.');
            }

            $updatePayload = [];
            $oldDealerId   = $unit->dealer_id;
            $dealerChanged = false;

            if (array_key_exists('dealer_id', $data)) {
                $newDealerId = $data['dealer_id'] !== null && $data['dealer_id'] !== '' ? (int) $data['dealer_id'] : null;
                if ($newDealerId !== $oldDealerId) {
                    if ($unit->status === MotorUnit::STATUS_RESERVED) {
                        throw new RuntimeException('Unit yang sedang dikunci (RESERVED) tidak dapat dipindahkan ke dealer lain.');
                    }
                    $updatePayload['dealer_id'] = $newDealerId;
                    $dealerChanged = true;
                }
            }

            if (array_key_exists('tahun_produksi', $data)) {
                $newTahun = $data['tahun_produksi'] !== null ? (int) $data['tahun_produksi'] : null;
                if ($newTahun === null) {
                    throw new RuntimeException('Tahun produksi tidak boleh dikosongkan.');
                }

                $validPrice = MotorPrice::query()
                    ->where('item_code', $unit->item_code)
                    ->where('tahun_produksi', $newTahun)
                    ->where('status', true)
                    ->exists();

                if (! $validPrice) {
                    throw new RuntimeException("Master harga aktif untuk kode item {$unit->item_code} tahun {$newTahun} tidak ditemukan atau sudah non-aktif.");
                }

                $updatePayload['tahun_produksi'] = $newTahun;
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

            $statusAwal    = $unit->status;
            $statusChanged = false;
            if (isset($data['status'])) {
                $statusAkhir = strtoupper(trim((string) $data['status']));
                if ($statusAkhir !== $statusAwal) {
                    if ($statusAwal === MotorUnit::STATUS_RESERVED) {
                        throw new RuntimeException('Unit sedang dikunci (RESERVED). Gunakan lepas kunci (unlock) untuk mengubah status.');
                    }

                    if (! in_array($statusAkhir, [MotorUnit::STATUS_AVAILABLE, MotorUnit::STATUS_IN_TRANSIT, MotorUnit::STATUS_DAMAGED], true)) {
                        throw new RuntimeException('Status RESERVED dan SOLD tidak dapat diubah langsung melalui pembaruan unit.');
                    }

                    $updatePayload['status'] = $statusAkhir;
                    $statusChanged = true;
                }
            }

            if (! empty($updatePayload)) {
                $unit->update($updatePayload);

                if ($statusChanged) {
                    $this->recordMovement(
                        unit: $unit,
                        jenisPergerakan: MotorUnitMovement::TYPE_STATUS_CHANGE,
                        statusAwal: $statusAwal,
                        statusAkhir: $unit->status,
                        userId: $userId,
                        catatan: $data['catatan'] ?? "Perubahan status unit dari {$statusAwal} ke {$unit->status}",
                        batchCode: $data['batch_code'] ?? null,
                    );
                } elseif ($dealerChanged) {
                    $fromLabel = $oldDealerId ?? 'Main Dealer';
                    $toLabel   = $unit->dealer_id ?? 'Main Dealer';
                    $this->recordMovement(
                        unit: $unit,
                        jenisPergerakan: MotorUnitMovement::TYPE_STATUS_CHANGE,
                        statusAwal: $statusAwal,
                        statusAkhir: $unit->status,
                        userId: $userId,
                        catatan: $data['catatan'] ?? "Mutasi dealer unit dari {$fromLabel} ke {$toLabel}",
                        batchCode: $data['batch_code'] ?? null,
                    );
                }

                if ($dealerChanged) {
                    $this->stockRepo->findOrCreate($oldDealerId, $unit->item_code)->syncFromUnits();
                }

                $this->syncStockForUnit($unit);
            }

            return $unit->fresh(['motor', 'motorPrices', 'dealer', 'tempMotor.dikunciOleh']);
        });
    }

    /**
     * Distribusikan banyak unit sekaligus ke dealer tujuan tertentu.
     */
    public function distributeUnits(array $unitIds, int $dealerId, ?int $userId = null, ?string $catatan = null): array
    {
        $dealer = Dealer::query()->find($dealerId);
        if (! $dealer) {
            throw new RuntimeException("Dealer tujuan ID {$dealerId} tidak ditemukan.");
        }

        return DB::transaction(function () use ($unitIds, $dealerId, $dealer, $userId, $catatan): array {
            $uniqueUnitIds = array_values(array_unique(array_map('intval', $unitIds)));
            $this->ensureFifoDistributionOrder($uniqueUnitIds);

            $updated   = [];
            $note      = $catatan ? trim($catatan) : "Distribusi tujuan unit ke {$dealer->dealer_name}";
            $batchCode = 'DIST-' . now()->format('YmdHis') . '-' . strtoupper(Str::random(4));

            foreach ($uniqueUnitIds as $unitId) {
                $updated[] = $this->updateUnit($unitId, [
                    'dealer_id'  => $dealerId,
                    'status'     => MotorUnit::STATUS_IN_TRANSIT,
                    'catatan'    => $note,
                    'batch_code' => $batchCode,
                ], $userId);
            }

            $this->createDistributionRecord($batchCode, $dealerId, $userId, $note, $uniqueUnitIds);

            return [
                'batch_code' => $batchCode,
                'count'      => count($updated),
                'units'      => $updated,
            ];
        });
    }

    /**
     * Distribusikan unit motor otomatis berdasarkan item_code dan qty dengan aturan FIFO (tgl_surat_jalan paling lama dulu).
     *
     * @param  array<int, array{item_code: string, qty: int}>  $items
     */
    public function distributeByQuantity(array $items, int $dealerId, ?int $userId = null, ?string $catatan = null): array
    {
        $dealer = Dealer::query()->find($dealerId);
        if (! $dealer) {
            throw new RuntimeException("Dealer tujuan ID {$dealerId} tidak ditemukan.");
        }

        $groupedQty = [];
        foreach ($items as $item) {
            $code = strtoupper(trim((string) ($item['item_code'] ?? '')));
            $qty  = (int) ($item['qty'] ?? 0);
            if ($code === '' || $qty < 1) {
                continue;
            }
            $groupedQty[$code] = ($groupedQty[$code] ?? 0) + $qty;
        }

        if (empty($groupedQty)) {
            throw new RuntimeException('Daftar item dan jumlah unit distribusi wajib diisi.');
        }

        return DB::transaction(function () use ($groupedQty, $dealerId, $dealer, $userId, $catatan): array {
            $mainDealerId = Dealer::withoutGlobalScopes()
                ->where('dealer_name', 'Main Dealer')
                ->value('id');

            $selectedUnitIds = [];

            foreach ($groupedQty as $itemCode => $qty) {
                $units = MotorUnit::query()
                    ->where('item_code', $itemCode)
                    ->where('status', MotorUnit::STATUS_AVAILABLE)
                    ->where(function ($q) use ($mainDealerId) {
                        $q->whereNull('dealer_id');
                        if ($mainDealerId) {
                            $q->orWhere('dealer_id', $mainDealerId);
                        }
                    })
                    ->orderByRaw('tgl_surat_jalan ASC NULLS LAST')
                    ->orderBy('id', 'asc')
                    ->lockForUpdate()
                    ->limit($qty)
                    ->get(['id']);

                if ($units->count() < $qty) {
                    throw new RuntimeException(
                        "Stok unit AVAILABLE di Main Dealer untuk kode item {$itemCode} tidak mencukupi (tersedia {$units->count()} unit, diminta {$qty} unit)."
                    );
                }

                foreach ($units as $unit) {
                    $selectedUnitIds[] = (int) $unit->id;
                }
            }

            $updated   = [];
            $note      = $catatan ? trim($catatan) : "Distribusi tujuan unit ke {$dealer->dealer_name}";
            $batchCode = 'DIST-' . now()->format('YmdHis') . '-' . strtoupper(Str::random(4));

            foreach ($selectedUnitIds as $unitId) {
                $updated[] = $this->updateUnit($unitId, [
                    'dealer_id'  => $dealerId,
                    'status'     => MotorUnit::STATUS_IN_TRANSIT,
                    'catatan'    => $note,
                    'batch_code' => $batchCode,
                ], $userId);
            }

            $this->createDistributionRecord($batchCode, $dealerId, $userId, $note, $selectedUnitIds);

            return [
                'batch_code' => $batchCode,
                'count'      => count($updated),
                'units'      => $updated,
            ];
        });
    }

    /**
     * Distribusikan unit motor ke banyak dealer tujuan sekaligus dalam 1 transaksi atomik (FIFO).
     *
     * @param  array<int, array{dealer_id: int, items: array<int, array{item_code: string, qty: int}>, catatan?: string|null}>  $distributions
     * @return array{count: int, distributions: array<int, array{batch_code: string, dealer_id: int, count: int, units: array}>}
     */
    public function distributeMultipleDealers(array $distributions, ?int $userId = null): array
    {
        return DB::transaction(function () use ($distributions, $userId): array {
            $results    = [];
            $totalCount = 0;

            foreach ($distributions as $entry) {
                $dealerId = (int) $entry['dealer_id'];
                $catatan  = $entry['catatan'] ?? null;
                $res      = $this->distributeByQuantity(
                    items: $entry['items'],
                    dealerId: $dealerId,
                    userId: $userId,
                    catatan: $catatan,
                );

                $results[] = [
                    'batch_code' => $res['batch_code'],
                    'dealer_id'  => $dealerId,
                    'catatan'    => $catatan,
                    'count'      => $res['count'],
                    'units'      => $res['units'],
                ];
                $totalCount += (int) $res['count'];
            }

            return [
                'count'         => $totalCount,
                'distributions' => $results,
            ];
        });
    }

    /**
     * Konfirmasi penerimaan unit yang berstatus IN_TRANSIT oleh Kacab/Super Admin menjadi AVAILABLE,
     * serta mendukung retur unit rusak (IN_TRANSIT_RETURN kembali ke Main Dealer).
     *
     * @param  array<int, int>|null  $unitIds
     * @param  array<int, array{motor_unit_id: int, reason: string}>  $returnedItems
     */
    public function confirmDistributionBatch(
        string $batchCode,
        ?int $userId = null,
        ?int $scopedDealerId = null,
        ?array $unitIds = null,
        ?string $catatan = null,
        array $returnedItems = []
    ): array {
        return DB::transaction(function () use ($batchCode, $userId, $scopedDealerId, $unitIds, $catatan, $returnedItems): array {
            $distributionQuery = MotorDistribution::query()
                ->where('batch_code', $batchCode)
                ->lockForUpdate();

            if ($scopedDealerId !== null) {
                $distributionQuery->where('dealer_id', $scopedDealerId);
            }

            /** @var MotorDistribution|null $distribution */
            $distribution = $distributionQuery->first();

            if (! $distribution) {
                throw new RuntimeException("Data pengiriman dengan nomor batch {$batchCode} tidak ditemukan.");
            }

            $itemQuery = MotorDistributionItem::query()
                ->where('motor_distribution_id', $distribution->id)
                ->where('status', MotorDistributionItem::STATUS_IN_TRANSIT)
                ->lockForUpdate();

            if (! empty($unitIds)) {
                $itemQuery->whereIn('motor_unit_id', array_values(array_unique(array_map('intval', $unitIds))));
            }

            $itemsToProcess = $itemQuery->get();
            if ($itemsToProcess->isEmpty()) {
                throw new RuntimeException("Tidak ada unit berstatus IN_TRANSIT yang perlu dikonfirmasi pada batch {$batchCode}.");
            }

            $returnReasonsByUnit = [];
            foreach ($returnedItems as $ret) {
                $uid    = (int) ($ret['motor_unit_id'] ?? 0);
                $reason = trim((string) ($ret['reason'] ?? ''));
                if ($uid > 0) {
                    $returnReasonsByUnit[$uid] = $reason !== '' ? $reason : 'Unit rusak saat pengiriman';
                }
            }

            $mainDealerId = Dealer::withoutGlobalScopes()
                ->where('dealer_name', 'Main Dealer')
                ->value('id');

            $confirmed        = [];
            $returned         = [];
            $affectedStockIds = [];
            $note             = $catatan ? trim($catatan) : "Konfirmasi penerimaan unit batch {$batchCode}";
            $now              = now();

            $unitsById = MotorUnit::query()
                ->whereIn('id', $itemsToProcess->pluck('motor_unit_id')->all())
                ->where('status', MotorUnit::STATUS_IN_TRANSIT)
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            foreach ($itemsToProcess as $item) {
                /** @var MotorUnit|null $unit */
                $unit = $unitsById->get($item->motor_unit_id);
                if (! $unit) {
                    continue;
                }

                $oldDealerId = $unit->dealer_id;
                $oldStock    = $this->stockRepo->findOrCreate($oldDealerId, $unit->item_code);
                $affectedStockIds[$oldStock->id] = $oldStock;

                if (array_key_exists($unit->id, $returnReasonsByUnit)) {
                    $reason = $returnReasonsByUnit[$unit->id];

                    $unit->update([
                        'dealer_id' => $mainDealerId,
                        'status'    => MotorUnit::STATUS_IN_TRANSIT_RETURN,
                    ]);

                    $item->update([
                        'status'        => MotorDistributionItem::STATUS_PENDING_RETURN,
                        'return_reason' => $reason,
                        'confirmed_at'  => null,
                    ]);

                    $mainStock = $this->stockRepo->findOrCreate($mainDealerId, $unit->item_code);
                    $affectedStockIds[$mainStock->id] = $mainStock;

                    $this->recordMovement(
                        unit: $unit,
                        jenisPergerakan: MotorUnitMovement::TYPE_STATUS_CHANGE,
                        statusAwal: MotorUnit::STATUS_IN_TRANSIT,
                        statusAkhir: MotorUnit::STATUS_IN_TRANSIT_RETURN,
                        userId: $userId,
                        catatan: "Retur unit batch {$batchCode}: {$reason}",
                        motorStockId: $mainStock->id,
                        batchCode: $batchCode,
                    );

                    $returned[] = $unit->fresh(['motor', 'motorPrices', 'dealer', 'tempMotor.dikunciOleh']);
                    continue;
                }

                $unit->update(['status' => MotorUnit::STATUS_AVAILABLE]);

                $item->update([
                    'status'       => MotorDistributionItem::STATUS_CONFIRMED,
                    'confirmed_at' => $now,
                ]);

                $this->recordMovement(
                    unit: $unit,
                    jenisPergerakan: MotorUnitMovement::TYPE_STATUS_CHANGE,
                    statusAwal: MotorUnit::STATUS_IN_TRANSIT,
                    statusAkhir: MotorUnit::STATUS_AVAILABLE,
                    userId: $userId,
                    catatan: $note,
                    motorStockId: $oldStock->id,
                    batchCode: $batchCode,
                );

                $confirmed[] = $unit->fresh(['motor', 'motorPrices', 'dealer', 'tempMotor.dikunciOleh']);
            }

            if (empty($confirmed) && empty($returned)) {
                throw new RuntimeException("Tidak ada unit berstatus IN_TRANSIT yang perlu dikonfirmasi pada batch {$batchCode}.");
            }

            foreach ($affectedStockIds as $stock) {
                $stock->syncFromUnits();
            }

            $distStatus = $this->recalculateDistributionStatus($distribution);

            $distribution->update([
                'status'       => $distStatus,
                'confirmed_by' => $userId,
                'confirmed_at' => $now,
            ]);

            return [
                'batch_code'     => $batchCode,
                'status'         => $distribution->status,
                'count'          => count($confirmed),
                'returned_count' => count($returned),
                'units'          => $confirmed,
                'returned_units' => $returned,
            ];
        });
    }

    /**
     * Ajukan retur susulan oleh Kacab/Super Admin untuk unit yang sudah berada di dealer (AVAILABLE / IN_TRANSIT).
     *
     * @param  array<int, array{motor_unit_id: int, reason: string}>  $items
     */
    public function returnUnits(array $items, ?int $userId = null, ?int $scopedDealerId = null): array
    {
        return DB::transaction(function () use ($items, $userId, $scopedDealerId): array {
            $mainDealerId = Dealer::withoutGlobalScopes()
                ->where('dealer_name', 'Main Dealer')
                ->value('id');

            $returned         = [];
            $affectedStockIds = [];
            $now              = now();

            foreach ($items as $entry) {
                $unitId = (int) ($entry['motor_unit_id'] ?? 0);
                $reason = trim((string) ($entry['reason'] ?? ''));

                /** @var MotorUnit|null $unit */
                $unit = MotorUnit::query()->where('id', $unitId)->lockForUpdate()->first();
                if (! $unit) {
                    throw new RuntimeException("Unit motor ID {$unitId} tidak ditemukan.");
                }

                if ($scopedDealerId !== null && (int) $unit->dealer_id !== $scopedDealerId) {
                    throw new RuntimeException("Anda tidak memiliki akses untuk meretur unit {$unit->nomor_rangka}.");
                }

                if ($unit->dealer_id === null || ($mainDealerId !== null && (int) $unit->dealer_id === (int) $mainDealerId)) {
                    throw new RuntimeException("Unit {$unit->nomor_rangka} sudah berada di Main Dealer.");
                }

                if (! in_array($unit->status, [MotorUnit::STATUS_AVAILABLE, MotorUnit::STATUS_IN_TRANSIT], true)) {
                    throw new RuntimeException("Unit {$unit->nomor_rangka} tidak dapat diretur karena berstatus {$unit->status}.");
                }

                $oldStatus   = $unit->status;
                $oldDealerId = $unit->dealer_id;
                $oldStock    = $this->stockRepo->findOrCreate($oldDealerId, $unit->item_code);
                $affectedStockIds[$oldStock->id] = $oldStock;

                $unit->update([
                    'dealer_id' => $mainDealerId,
                    'status'    => MotorUnit::STATUS_IN_TRANSIT_RETURN,
                ]);

                $mainStock = $this->stockRepo->findOrCreate($mainDealerId, $unit->item_code);
                $affectedStockIds[$mainStock->id] = $mainStock;

                /** @var MotorDistributionItem|null $distItem */
                $distItem = MotorDistributionItem::query()
                    ->where('motor_unit_id', $unit->id)
                    ->whereNotIn('status', [MotorDistributionItem::STATUS_PENDING_RETURN, MotorDistributionItem::STATUS_RETURNED])
                    ->latest('id')
                    ->first();

                $batchCode = null;
                if ($distItem) {
                    $distItem->update([
                        'status'        => MotorDistributionItem::STATUS_PENDING_RETURN,
                        'return_reason' => $reason !== '' ? $reason : 'Unit rusak',
                        'confirmed_at'  => null,
                    ]);

                    $dist = $distItem->distribution()->first();
                    if ($dist) {
                        $batchCode = $dist->batch_code;
                        $dist->update([
                            'status' => $this->recalculateDistributionStatus($dist),
                        ]);
                    }
                }

                $this->recordMovement(
                    unit: $unit,
                    jenisPergerakan: MotorUnitMovement::TYPE_STATUS_CHANGE,
                    statusAwal: $oldStatus,
                    statusAkhir: MotorUnit::STATUS_IN_TRANSIT_RETURN,
                    userId: $userId,
                    catatan: 'Retur unit ke Main Dealer: ' . ($reason !== '' ? $reason : 'Unit rusak'),
                    motorStockId: $mainStock->id,
                    batchCode: $batchCode,
                );

                $returned[] = $unit->fresh(['motor', 'motorPrices', 'dealer', 'tempMotor.dikunciOleh']);
            }

            foreach ($affectedStockIds as $stock) {
                $stock->syncFromUnits();
            }

            return [
                'count' => count($returned),
                'units' => $returned,
            ];
        });
    }

    /**
     * Konfirmasi penerimaan fisik unit retur (IN_TRANSIT_RETURN -> DAMAGED) oleh Main Dealer (Super Admin).
     *
     * @param  array<int, int>  $unitIds
     */
    public function confirmReturnUnits(array $unitIds, ?int $userId = null, ?string $catatan = null): array
    {
        return DB::transaction(function () use ($unitIds, $userId, $catatan): array {
            $uniqueIds = array_values(array_unique(array_map('intval', $unitIds)));
            $units     = MotorUnit::query()
                ->whereIn('id', $uniqueIds)
                ->where('status', MotorUnit::STATUS_IN_TRANSIT_RETURN)
                ->lockForUpdate()
                ->get();

            if ($units->isEmpty()) {
                throw new RuntimeException('Tidak ada unit berstatus IN_TRANSIT_RETURN yang ditemukan untuk dikonfirmasi.');
            }

            $confirmed              = [];
            $affectedStockIds       = [];
            $affectedDistributions  = [];
            $note                   = $catatan ? trim($catatan) : 'Konfirmasi penerimaan unit retur rusak di Main Dealer';
            $now                    = now();

            foreach ($units as $unit) {
                $unit->update(['status' => MotorUnit::STATUS_DAMAGED]);

                $stock = $this->stockRepo->findOrCreate($unit->dealer_id, $unit->item_code);
                $affectedStockIds[$stock->id] = $stock;

                /** @var MotorDistributionItem|null $distItem */
                $distItem = MotorDistributionItem::query()
                    ->where('motor_unit_id', $unit->id)
                    ->where('status', MotorDistributionItem::STATUS_PENDING_RETURN)
                    ->latest('id')
                    ->first();

                $batchCode = null;
                if ($distItem) {
                    $distItem->update([
                        'status'       => MotorDistributionItem::STATUS_RETURNED,
                        'confirmed_at' => $now,
                    ]);

                    $dist = $distItem->distribution()->first();
                    if ($dist) {
                        $batchCode = $dist->batch_code;
                        $affectedDistributions[$dist->id] = $dist;
                    }
                }

                $this->recordMovement(
                    unit: $unit,
                    jenisPergerakan: MotorUnitMovement::TYPE_STATUS_CHANGE,
                    statusAwal: MotorUnit::STATUS_IN_TRANSIT_RETURN,
                    statusAkhir: MotorUnit::STATUS_DAMAGED,
                    userId: $userId,
                    catatan: $note,
                    motorStockId: $stock->id,
                    batchCode: $batchCode,
                );

                $confirmed[] = $unit->fresh(['motor', 'motorPrices', 'dealer', 'tempMotor.dikunciOleh']);
            }

            foreach ($affectedStockIds as $stock) {
                $stock->syncFromUnits();
            }

            foreach ($affectedDistributions as $dist) {
                $dist->update([
                    'status' => $this->recalculateDistributionStatus($dist),
                ]);
            }

            return [
                'count' => count($confirmed),
                'units' => $confirmed,
            ];
        });
    }

    /**
     * Tolak pengajuan retur oleh Main Dealer (kembalikan unit ke dealer asal dengan status AVAILABLE).
     *
     * @param  array<int, int>  $unitIds
     */
    public function rejectReturnUnits(array $unitIds, ?int $userId = null, ?string $reason = null): array
    {
        return DB::transaction(function () use ($unitIds, $userId, $reason): array {
            $uniqueIds = array_values(array_unique(array_map('intval', $unitIds)));
            $units     = MotorUnit::query()
                ->whereIn('id', $uniqueIds)
                ->where('status', MotorUnit::STATUS_IN_TRANSIT_RETURN)
                ->lockForUpdate()
                ->get();

            if ($units->isEmpty()) {
                throw new RuntimeException('Tidak ada unit berstatus IN_TRANSIT_RETURN yang ditemukan untuk ditolak.');
            }

            $rejected              = [];
            $affectedStockIds      = [];
            $affectedDistributions = [];
            $note                  = $reason ? trim($reason) : 'Pengajuan retur ditolak oleh Main Dealer';
            $now                   = now();

            foreach ($units as $unit) {
                $mainStock = $this->stockRepo->findOrCreate($unit->dealer_id, $unit->item_code);
                $affectedStockIds[$mainStock->id] = $mainStock;

                /** @var MotorDistributionItem|null $distItem */
                $distItem = MotorDistributionItem::query()
                    ->with('distribution')
                    ->where('motor_unit_id', $unit->id)
                    ->where('status', MotorDistributionItem::STATUS_PENDING_RETURN)
                    ->latest('id')
                    ->first();

                $targetDealerId = $distItem?->distribution?->dealer_id;
                if (! $targetDealerId) {
                    throw new RuntimeException("Dealer asal untuk unit {$unit->nomor_rangka} tidak ditemukan.");
                }

                $unit->update([
                    'dealer_id' => $targetDealerId,
                    'status'    => MotorUnit::STATUS_AVAILABLE,
                ]);

                $branchStock = $this->stockRepo->findOrCreate($targetDealerId, $unit->item_code);
                $affectedStockIds[$branchStock->id] = $branchStock;

                $batchCode = $distItem->distribution->batch_code;
                $distItem->update([
                    'status'        => MotorDistributionItem::STATUS_CONFIRMED,
                    'return_reason' => null,
                    'confirmed_at'  => $now,
                ]);
                $affectedDistributions[$distItem->distribution->id] = $distItem->distribution;

                $this->recordMovement(
                    unit: $unit,
                    jenisPergerakan: MotorUnitMovement::TYPE_STATUS_CHANGE,
                    statusAwal: MotorUnit::STATUS_IN_TRANSIT_RETURN,
                    statusAkhir: MotorUnit::STATUS_AVAILABLE,
                    userId: $userId,
                    catatan: "Retur ditolak Main Dealer: {$note}",
                    motorStockId: $branchStock->id,
                    batchCode: $batchCode,
                );

                $rejected[] = $unit->fresh(['motor', 'motorPrices', 'dealer', 'tempMotor.dikunciOleh']);
            }

            foreach ($affectedStockIds as $stock) {
                $stock->syncFromUnits();
            }

            foreach ($affectedDistributions as $dist) {
                $dist->update([
                    'status' => $this->recalculateDistributionStatus($dist),
                ]);
            }

            return [
                'count' => count($rejected),
                'units' => $rejected,
            ];
        });
    }

    /**
     * Konfirmasi penerimaan fisik unit retur berdasarkan batch_code distribusi,
     * serta mendukung penolakan sebagian unit retur (rejected_items) dalam 1 transaksi.
     *
     * @param  array<int, int>|null  $unitIds
     * @param  array<int, array{motor_unit_id: int, reason: string}>  $rejectedItems
     */
    public function confirmReturnBatch(
        string $batchCode,
        ?int $userId = null,
        ?string $catatan = null,
        ?array $unitIds = null,
        array $rejectedItems = []
    ): array {
        return DB::transaction(function () use ($batchCode, $userId, $catatan, $unitIds, $rejectedItems): array {
            $distribution = MotorDistribution::query()->where('batch_code', $batchCode)->first();
            if (! $distribution) {
                throw new RuntimeException("Data pengiriman dengan nomor batch {$batchCode} tidak ditemukan.");
            }

            $itemQuery = MotorDistributionItem::query()
                ->where('motor_distribution_id', $distribution->id)
                ->where('status', MotorDistributionItem::STATUS_PENDING_RETURN);

            if (! empty($unitIds)) {
                $itemQuery->whereIn('motor_unit_id', array_values(array_unique(array_map('intval', $unitIds))));
            }

            $pendingUnitIds = $itemQuery->pluck('motor_unit_id')->map(fn ($id) => (int) $id)->all();
            if (empty($pendingUnitIds)) {
                throw new RuntimeException("Tidak ada unit berstatus menunggu konfirmasi retur pada batch {$batchCode}.");
            }

            $rejectReasonsByUnit = [];
            foreach ($rejectedItems as $rej) {
                $uid    = (int) ($rej['motor_unit_id'] ?? 0);
                $reason = trim((string) ($rej['reason'] ?? ''));
                if ($uid > 0 && in_array($uid, $pendingUnitIds, true)) {
                    $rejectReasonsByUnit[$uid] = $reason !== '' ? $reason : 'Pengajuan retur ditolak oleh Main Dealer';
                }
            }

            $toConfirmIds = array_values(array_diff($pendingUnitIds, array_keys($rejectReasonsByUnit)));

            $confirmedUnits = [];
            $rejectedUnits  = [];

            if (! empty($toConfirmIds)) {
                $confRes        = $this->confirmReturnUnits($toConfirmIds, $userId, $catatan);
                $confirmedUnits = $confRes['units'] ?? [];
            }

            foreach ($rejectReasonsByUnit as $uid => $reason) {
                $rejRes        = $this->rejectReturnUnits([$uid], $userId, $reason);
                $rejectedUnits = array_merge($rejectedUnits, $rejRes['units'] ?? []);
            }

            return [
                'batch_code'     => $batchCode,
                'status'         => $distribution->fresh()?->status,
                'count'          => count($confirmedUnits),
                'rejected_count' => count($rejectedUnits),
                'units'          => $confirmedUnits,
                'rejected_units' => $rejectedUnits,
            ];
        });
    }

    /**
     * Tolak pengajuan retur berdasarkan batch_code distribusi.
     *
     * @param  array<int, int>|null  $unitIds
     */
    public function rejectReturnBatch(string $batchCode, ?int $userId = null, ?string $reason = null, ?array $unitIds = null): array
    {
        $distribution = MotorDistribution::query()->where('batch_code', $batchCode)->first();
        if (! $distribution) {
            throw new RuntimeException("Data pengiriman dengan nomor batch {$batchCode} tidak ditemukan.");
        }

        $itemQuery = MotorDistributionItem::query()
            ->where('motor_distribution_id', $distribution->id)
            ->where('status', MotorDistributionItem::STATUS_PENDING_RETURN);

        if (! empty($unitIds)) {
            $itemQuery->whereIn('motor_unit_id', array_values(array_unique(array_map('intval', $unitIds))));
        }

        $targetUnitIds = $itemQuery->pluck('motor_unit_id')->all();
        if (empty($targetUnitIds)) {
            throw new RuntimeException("Tidak ada unit berstatus menunggu konfirmasi retur pada batch {$batchCode}.");
        }

        $result = $this->rejectReturnUnits($targetUnitIds, $userId, $reason);
        $result['batch_code'] = $batchCode;

        return $result;
    }

    private function recalculateDistributionStatus(MotorDistribution $distribution): string
    {
        $allStatuses      = MotorDistributionItem::query()->where('motor_distribution_id', $distribution->id)->pluck('status');
        $hasInTransit     = $allStatuses->contains(MotorDistributionItem::STATUS_IN_TRANSIT);
        $hasPendingReturn = $allStatuses->contains(MotorDistributionItem::STATUS_PENDING_RETURN);
        $hasConfirmed     = $allStatuses->contains(MotorDistributionItem::STATUS_CONFIRMED);
        $hasReturned      = $allStatuses->contains(MotorDistributionItem::STATUS_RETURNED);

        return match (true) {
            $hasInTransit => MotorDistribution::STATUS_PARTIAL,
            $hasPendingReturn => MotorDistribution::STATUS_PENDING_RETURN,
            $hasReturned && ! $hasConfirmed => MotorDistribution::STATUS_RETURNED,
            $hasReturned && $hasConfirmed => MotorDistribution::STATUS_PARTIAL,
            default => MotorDistribution::STATUS_DELIVERED,
        };
    }

    /**
     * Buat header dan item pengiriman pada tabel motor_distributions & motor_distribution_items.
     *
     * @param  array<int, int>  $unitIds
     */
    private function createDistributionRecord(
        string $batchCode,
        int $dealerId,
        ?int $userId,
        ?string $catatan,
        array $unitIds
    ): MotorDistribution {
        $now          = now();
        $distribution = MotorDistribution::query()->create([
            'batch_code'     => $batchCode,
            'dealer_id'      => $dealerId,
            'distributed_by' => $userId,
            'distributed_at' => $now,
            'status'         => MotorDistribution::STATUS_IN_TRANSIT,
            'catatan'        => $catatan,
        ]);

        $itemRows = array_map(fn (int $unitId) => [
            'motor_distribution_id' => $distribution->id,
            'motor_unit_id'         => $unitId,
            'status'                => MotorDistributionItem::STATUS_IN_TRANSIT,
            'created_at'            => $now,
            'updated_at'            => $now,
        ], $unitIds);

        if (! empty($itemRows)) {
            MotorDistributionItem::query()->insert($itemRows);
        }

        return $distribution;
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

            $actingUser = $userId ? User::with('role')->find($userId) : null;
            if ($actingUser && $actingUser->role?->role_name !== RoleEnum::SuperAdmin->value && $actingUser->fk_dealer) {
                if ((int) $unit->dealer_id !== (int) $actingUser->fk_dealer) {
                    throw new RuntimeException('Anda tidak dapat mengunci unit milik dealer lain.');
                }
            }

            if ($unit->status === MotorUnit::STATUS_RESERVED) {
                $hasActiveSale = Penjualan::query()
                    ->where('fk_motor_unit', $unit->id)
                    ->whereNotIn('status', [Penjualan::STATUS_DIBATALKAN, Penjualan::STATUS_DITOLAK])
                    ->exists();
                if ($hasActiveSale) {
                    throw new RuntimeException("Unit dengan nomor mesin {$unit->nomor_mesin} sudah terdaftar pada transaksi penjualan yang masih aktif.");
                }

                $existingLock = TempMotor::with('dikunciOleh:id,name')->where('master_unit_id', $unit->id)->first();
                if ($existingLock && $existingLock->dikunci_sampai && $existingLock->dikunci_sampai->isPast()) {
                    $unit->update(['status' => MotorUnit::STATUS_AVAILABLE]);
                    $existingLock->delete();
                    $this->recordMovement(
                        unit: $unit,
                        jenisPergerakan: MotorUnitMovement::TYPE_RELEASE,
                        statusAwal: MotorUnit::STATUS_RESERVED,
                        statusAkhir: MotorUnit::STATUS_AVAILABLE,
                        userId: $userId,
                        catatan: 'Kunci unit kedaluwarsa otomatis dilepas',
                    );
                } else {
                    $lockerName = $existingLock?->dikunciOleh?->name ?? 'pengguna lain';
                    if ($existingLock && $userId && (int) $existingLock->dikunci_oleh === (int) $userId) {
                        throw new RuntimeException("Unit dengan nomor mesin {$unit->nomor_mesin} sudah Anda kunci untuk proses penjualan.");
                    }
                    throw new RuntimeException("Unit dengan nomor mesin {$unit->nomor_mesin} sedang dikunci oleh {$lockerName}.");
                }
            }

            if ($unit->status !== MotorUnit::STATUS_AVAILABLE) {
                throw new RuntimeException("Unit dengan nomor mesin {$unit->nomor_mesin} tidak dapat dikunci karena sedang berstatus {$unit->status}.");
            }

            $statusAwal    = $unit->status;
            $dikunciSampai = $dikunciSampai ?? now()->addMinutes(30);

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

            return $unit->fresh(['motor', 'motorPrices', 'dealer', 'tempMotor.dikunciOleh']);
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

            $actingUser = $userId ? User::with('role')->find($userId) : null;
            $roleName   = $actingUser?->role?->role_name;
            if ($actingUser && $roleName !== RoleEnum::SuperAdmin->value && $actingUser->fk_dealer) {
                if ((int) $unit->dealer_id !== (int) $actingUser->fk_dealer) {
                    throw new RuntimeException('Anda tidak dapat melepas kunci unit milik dealer lain.');
                }
            }

            if ($unit->status !== MotorUnit::STATUS_RESERVED) {
                throw new RuntimeException("Kunci unit tidak dapat dilepas dari status {$unit->status}.");
            }

            $hasActiveSale = Penjualan::query()
                ->where('fk_motor_unit', $unit->id)
                ->where('status', '!=', Penjualan::STATUS_DIBATALKAN)
                ->exists();
            if ($hasActiveSale) {
                throw new RuntimeException("Kunci unit dengan nomor mesin {$unit->nomor_mesin} tidak dapat dilepas karena sudah terdaftar pada transaksi penjualan yang masih aktif.");
            }

            $existingLock = TempMotor::with('dikunciOleh:id,name')->where('master_unit_id', $unit->id)->first();
            $isPrivileged = in_array($roleName, [RoleEnum::SuperAdmin->value, RoleEnum::Kacab->value], true);
            $isExpired    = $existingLock?->dikunci_sampai?->isPast() ?? false;

            if ($existingLock && $existingLock->dikunci_oleh && $userId && (int) $existingLock->dikunci_oleh !== (int) $userId && ! $isPrivileged && ! $isExpired) {
                $lockerName = $existingLock->dikunciOleh?->name ?? 'pengguna lain';
                throw new RuntimeException("Anda tidak dapat melepas kunci unit yang sedang dikunci oleh {$lockerName}.");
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

            return $unit->fresh(['motor', 'motorPrices', 'dealer', 'tempMotor']);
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

            return $unit->fresh(['motor', 'motorPrices', 'dealer']);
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
        ?string $batchCode = null,
    ): void {
        $stockId = $motorStockId ?? $this->stockRepo->findOrCreate($unit->dealer_id, $unit->item_code)->id;

        MotorUnitMovement::query()->create([
            'motor_unit_id'    => $unit->id,
            'motor_stock_id'   => $stockId,
            'dealer_id'        => $unit->dealer_id,
            'item_code'        => $unit->item_code,
            'jenis_pergerakan' => $jenisPergerakan,
            'batch_code'       => $batchCode,
            'status_awal'      => $statusAwal,
            'status_akhir'     => $statusAkhir,
            'user_id'          => $userId,
            'catatan'          => $catatan,
            'created_at'       => now(),
        ]);
    }

    /**
     * Simpan seluruh baris valid secara atomik (all-or-nothing): jika ada 1 saja error, tidak ada unit yang masuk.
     *
     * @param  array<int, array<string, mixed>>  $validRows
     * @param  array<int, string>  $errors
     */
    private function commitValidatedImportRows(array $validRows, array $errors, int $failedCount, ?int $userId): array
    {
        $totalRows = count($validRows) + $failedCount;

        if (! empty($errors)) {
            return [
                'success'  => 0,
                'failed'   => $failedCount,
                'total'    => $totalRows,
                'errors'   => $errors,
                'imported' => [],
            ];
        }

        if (empty($validRows)) {
            return [
                'success'  => 0,
                'failed'   => 1,
                'total'    => 0,
                'errors'   => ['Tidak ada baris data valid yang dapat diproses.'],
                'imported' => [],
            ];
        }

        try {
            $imported = DB::transaction(function () use ($validRows, $userId): array {
                $units = [];
                foreach ($validRows as $rowNumber => $rowData) {
                    try {
                        $units[] = $this->addUnit($rowData, $userId);
                    } catch (RuntimeException $e) {
                        throw new RuntimeException("Baris {$rowNumber}: " . $e->getMessage(), 0, $e);
                    }
                }

                return $units;
            });

            return [
                'success'  => count($imported),
                'failed'   => 0,
                'total'    => count($imported),
                'errors'   => [],
                'imported' => $imported,
            ];
        } catch (RuntimeException $e) {
            return [
                'success'  => 0,
                'failed'   => count($validRows),
                'total'    => count($validRows),
                'errors'   => [$e->getMessage()],
                'imported' => [],
            ];
        }
    }

    /**
     * Kumpulkan seluruh error validasi per baris (aturan input, duplikat rangka/mesin DB & internal file, serta akses dealer).
     *
     * @param  array<string, int>  $seenRangka
     * @param  array<string, int>  $seenMesin
     * @return array<int, string>
     */
    private function collectRowValidationErrors(
        array $rowData,
        array $rules,
        array $messages,
        ?int $restrictedDealerId = null,
        ?int $lineNumber = null,
        array &$seenRangka = [],
        array &$seenMesin = []
    ): array {
        $errors = [];

        $validator = Validator::make($rowData, $rules, $messages);
        if ($validator->fails()) {
            $errors = array_merge($errors, $validator->errors()->all());
        }

        $nomorRangka = strtoupper(trim((string) ($rowData['nomor_rangka'] ?? '')));
        if ($nomorRangka !== '') {
            if (MotorUnit::query()->where('nomor_rangka', $nomorRangka)->exists()) {
                $errors[] = "Unit dengan nomor rangka {$nomorRangka} sudah terdaftar.";
            } elseif (isset($seenRangka[$nomorRangka])) {
                $errors[] = "Nomor rangka {$nomorRangka} duplikat di dalam file (sama dengan baris {$seenRangka[$nomorRangka]}).";
            } elseif ($lineNumber !== null) {
                $seenRangka[$nomorRangka] = $lineNumber;
            }
        }

        $nomorMesin = strtoupper(trim((string) ($rowData['nomor_mesin'] ?? '')));
        if ($nomorMesin !== '') {
            if (MotorUnit::query()->where('nomor_mesin', $nomorMesin)->exists()) {
                $errors[] = "Unit dengan nomor mesin {$nomorMesin} sudah terdaftar.";
            } elseif (isset($seenMesin[$nomorMesin])) {
                $errors[] = "Nomor mesin {$nomorMesin} duplikat di dalam file (sama dengan baris {$seenMesin[$nomorMesin]}).";
            } elseif ($lineNumber !== null) {
                $seenMesin[$nomorMesin] = $lineNumber;
            }
        }

        if ($restrictedDealerId !== null && isset($rowData['dealer_id']) && $rowData['dealer_id'] !== null && (int) $rowData['dealer_id'] !== $restrictedDealerId) {
            $errors[] = "Anda tidak memiliki akses menginput unit untuk dealer ID {$rowData['dealer_id']}.";
        }

        return $errors;
    }

    /**
     * Parse tanggal surat jalan dari format .sl (ddmmyyyy) ke Y-m-d.
     */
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

        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $raw) === 1) {
            return $raw;
        }

        return $raw;
    }

    /**
     * Pastikan distribusi mematuhi aturan FIFO berdasarkan tgl_surat_jalan (unit paling lama didistribusikan lebih dulu).
     *
     * @param  array<int, int>  $unitIds
     */
    private function ensureFifoDistributionOrder(array $unitIds): void
    {
        if (empty($unitIds)) {
            return;
        }

        $mainDealerId = Dealer::withoutGlobalScopes()
            ->where('dealer_name', 'Main Dealer')
            ->value('id');

        $selectedUnits = MotorUnit::query()
            ->whereIn('id', $unitIds)
            ->whereNotNull('tgl_surat_jalan')
            ->get(['id', 'item_code', 'nomor_rangka', 'tgl_surat_jalan']);

        foreach ($selectedUnits as $unit) {
            $unitDate = $unit->tgl_surat_jalan?->format('Y-m-d');
            if ($unitDate === null) {
                continue;
            }

            $olderQuery = MotorUnit::query()
                ->where('item_code', $unit->item_code)
                ->where('status', MotorUnit::STATUS_AVAILABLE)
                ->whereNotNull('tgl_surat_jalan')
                ->whereDate('tgl_surat_jalan', '<', $unitDate)
                ->whereNotIn('id', $unitIds)
                ->where(function ($q) use ($mainDealerId) {
                    $q->whereNull('dealer_id');
                    if ($mainDealerId) {
                        $q->orWhere('dealer_id', $mainDealerId);
                    }
                });

            $olderCount = (clone $olderQuery)->count();
            if ($olderCount > 0) {
                $oldest     = $olderQuery->orderBy('tgl_surat_jalan')->orderBy('id')->first();
                $oldestDate = $oldest?->tgl_surat_jalan?->format('d/m/Y') ?? '-';
                $unitLabel  = $unit->tgl_surat_jalan?->format('d/m/Y') ?? $unitDate;

                throw new RuntimeException(
                    "Aturan FIFO: Unit {$unit->nomor_rangka} ({$unit->item_code}, tgl surat jalan {$unitLabel}) "
                    . "tidak dapat didistribusikan karena masih ada {$olderCount} unit lebih lama yang belum didistribusikan "
                    . "(paling lama tgl {$oldestDate}, no. rangka {$oldest?->nomor_rangka})."
                );
            }
        }
    }
}
