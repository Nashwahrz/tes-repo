<?php

namespace App\Repositories;

use App\Models\Motor;
use App\Models\MotorPrice;
use App\Models\TempMotorPrice;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use RuntimeException;

class MotorPriceRepository
{
    public function index(
        int $perPage = 10,
        ?string $search = null,
        ?int $tahunProduksi = null,
        ?string $itemCode = null,
        ?bool $status = null
    ): LengthAwarePaginator {
        return $this->buildFilteredQuery($search, $tahunProduksi, $itemCode, $status)
            ->latest('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * Export daftar master harga motor ke format Excel (.xlsx) sesuai filter aktif.
     */
    public function exportToExcel(
        ?string $search = null,
        ?int $tahunProduksi = null,
        ?string $itemCode = null,
        ?bool $status = null
    ): string {
        $prices = $this->buildFilteredQuery($search, $tahunProduksi, $itemCode, $status)
            ->latest('id')
            ->get();

        $spreadsheet = new Spreadsheet();
        $sheet       = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Master Harga Motor');

        $headers = [
            'No',
            'item_code',
            'market_name',
            'type_code',
            'color_description',
            'tahun_produksi',
            'harga_kosong',
            'bbn_tnkb_hitam',
            'bbn_tnkb_merah',
            'otr_hitam',
            'otr_merah',
            'status',
        ];
        $columns = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];

        foreach ($headers as $index => $headerTitle) {
            $col = $columns[$index];
            $sheet->setCellValue("{$col}1", $headerTitle);
            $sheet->getStyle("{$col}1")->getFont()->setBold(true);
        }

        $rowNumber = 2;
        foreach ($prices as $i => $price) {
            $sheet->setCellValue("A{$rowNumber}", $i + 1);
            $sheet->setCellValueExplicit("B{$rowNumber}", (string) $price->item_code, DataType::TYPE_STRING);
            $sheet->setCellValue("C{$rowNumber}", $price->motor?->market_name ?? '-');
            $sheet->setCellValueExplicit("D{$rowNumber}", (string) ($price->motor?->type_code ?? '-'), DataType::TYPE_STRING);
            $sheet->setCellValue("E{$rowNumber}", $price->motor?->color_description ?? '-');
            $sheet->setCellValue("F{$rowNumber}", $price->tahun_produksi);
            $sheet->setCellValue("G{$rowNumber}", $price->harga_kosong);
            $sheet->setCellValue("H{$rowNumber}", $price->bbn_tnkb_hitam);
            $sheet->setCellValue("I{$rowNumber}", $price->bbn_tnkb_merah);
            $sheet->setCellValue("J{$rowNumber}", $price->otr_hitam);
            $sheet->setCellValue("K{$rowNumber}", $price->otr_merah);
            $sheet->setCellValueExplicit("L{$rowNumber}", (string) $price->status, DataType::TYPE_STRING);
            $rowNumber++;
        }

        foreach ($columns as $col) {
            $sheet->getColumnDimension($col)->setAutoSize(true);
        }

        $writer = new Xlsx($spreadsheet);
        ob_start();
        $writer->save('php://output');

        return (string) ob_get_clean();
    }

    private function buildFilteredQuery(
        ?string $search = null,
        ?int $tahunProduksi = null,
        ?string $itemCode = null,
        ?bool $status = null
    ): Builder {
        $query = MotorPrice::query()
            ->with('motor:item_code,type_code,type_description,color_code,color_description,market_name,class');

        if ($tahunProduksi !== null && $tahunProduksi > 0) {
            $query->where('tahun_produksi', $tahunProduksi);
        }

        if ($itemCode !== null && trim($itemCode) !== '') {
            $query->where('item_code', strtoupper(trim($itemCode)));
        }

        if ($status !== null) {
            $query->where('status', $status);
        }

        if ($search !== null && trim($search) !== '') {
            $term = trim($search);
            $query->where(function ($q) use ($term) {
                $q->where('item_code', 'ILIKE', "%{$term}%")
                    ->orWhereHas('motor', function ($mq) use ($term) {
                        $mq->where('market_name', 'ILIKE', "%{$term}%")
                            ->orWhere('type_code', 'ILIKE', "%{$term}%")
                            ->orWhere('color_description', 'ILIKE', "%{$term}%");
                    });
            });
        }

        return $query;
    }

    public function findById(int|string $id): ?MotorPrice
    {
        return MotorPrice::query()->with('motor')->find($id);
    }

    public function findByItemAndYear(string $itemCode, int $tahunProduksi): ?MotorPrice
    {
        return MotorPrice::query()
            ->where('item_code', strtoupper(trim($itemCode)))
            ->where('tahun_produksi', $tahunProduksi)
            ->where('status', true)
            ->first();
    }

    /**
     * Tambah master harga baru (tidak menimpa/menaikkan harga aktif yang sudah ada).
     */
    public function create(array $data): MotorPrice
    {
        return DB::transaction(function () use ($data): MotorPrice {
            $itemCode      = strtoupper(trim((string) $data['item_code']));
            $tahunProduksi = (int) $data['tahun_produksi'];
            $isActive      = array_key_exists('status', $data) ? (bool) $data['status'] : true;

            if ($isActive) {
                $alreadyExists = MotorPrice::query()
                    ->where('item_code', $itemCode)
                    ->where('tahun_produksi', $tahunProduksi)
                    ->where('status', true)
                    ->lockForUpdate()
                    ->exists();

                if ($alreadyExists) {
                    throw new RuntimeException('Master harga untuk kode item dan tahun produksi ini sudah terdaftar.');
                }
            }

            return MotorPrice::create([
                ...$data,
                'item_code'      => $itemCode,
                'tahun_produksi' => $tahunProduksi,
                'status'         => $isActive,
            ]);
        });
    }

    /**
     * Kenaikan / revisi harga untuk 1 item_code + tahun_produksi yang sudah memiliki harga aktif:
     * menonaktifkan versi lama (status = false) dan membuat versi baru (status = true).
     */
    public function increasePrice(array $data): MotorPrice
    {
        return DB::transaction(function () use ($data): MotorPrice {
            $itemCode      = strtoupper(trim((string) $data['item_code']));
            $tahunProduksi = (int) $data['tahun_produksi'];
            $hargaKosong   = (float) $data['harga_kosong'];
            $bbnHitam      = (float) $data['bbn_tnkb_hitam'];
            $bbnMerah      = (float) $data['bbn_tnkb_merah'];

            $existingActive = MotorPrice::query()
                ->where('item_code', $itemCode)
                ->where('tahun_produksi', $tahunProduksi)
                ->where('status', true)
                ->lockForUpdate()
                ->first();

            if (! $existingActive) {
                throw new RuntimeException("Belum ada master harga aktif untuk kode item {$itemCode} tahun {$tahunProduksi}. Gunakan tambah harga baru terlebih dahulu.");
            }

            if ($this->isSamePriceValues($existingActive, $hargaKosong, $bbnHitam, $bbnMerah)) {
                throw new RuntimeException('Master harga untuk kode item dan tahun produksi ini sudah terdaftar dengan nominal yang sama.');
            }

            $existingActive->update(['status' => false]);

            return MotorPrice::create([
                'item_code'      => $itemCode,
                'tahun_produksi' => $tahunProduksi,
                'harga_kosong'   => $hargaKosong,
                'bbn_tnkb_hitam' => $bbnHitam,
                'bbn_tnkb_merah' => $bbnMerah,
                'status'         => true,
            ]);
        });
    }

    /**
     * Catat pengajuan kenaikan harga ke tabel temp.temp_motor_prices (status PENDING menunggu approval Owner).
     */
    public function requestPriceIncrease(array $data, ?int $userId = null): TempMotorPrice
    {
        return DB::transaction(function () use ($data, $userId): TempMotorPrice {
            $itemCode      = strtoupper(trim((string) $data['item_code']));
            $tahunProduksi = (int) $data['tahun_produksi'];
            $hargaKosong   = (float) $data['harga_kosong'];
            $bbnHitam      = (float) $data['bbn_tnkb_hitam'];
            $bbnMerah      = (float) $data['bbn_tnkb_merah'];

            $existingActive = MotorPrice::query()
                ->where('item_code', $itemCode)
                ->where('tahun_produksi', $tahunProduksi)
                ->where('status', true)
                ->lockForUpdate()
                ->first();

            if (! $existingActive) {
                throw new RuntimeException("Belum ada master harga aktif untuk kode item {$itemCode} tahun {$tahunProduksi}. Gunakan tambah harga baru terlebih dahulu.");
            }

            if ($this->isSamePriceValues($existingActive, $hargaKosong, $bbnHitam, $bbnMerah)) {
                throw new RuntimeException('Master harga untuk kode item dan tahun produksi ini sudah terdaftar dengan nominal yang sama.');
            }

            $hasPending = TempMotorPrice::query()
                ->where('item_code', $itemCode)
                ->where('tahun_produksi', $tahunProduksi)
                ->where('status', TempMotorPrice::STATUS_PENDING)
                ->lockForUpdate()
                ->exists();

            if ($hasPending) {
                throw new RuntimeException("Pengajuan perubahan harga untuk kode item {$itemCode} tahun {$tahunProduksi} masih menunggu approval Owner.");
            }

            $temp = TempMotorPrice::create([
                'motor_price_id'      => $existingActive->id,
                'item_code'           => $itemCode,
                'tahun_produksi'      => $tahunProduksi,
                'harga_kosong_lama'   => $existingActive->harga_kosong,
                'bbn_tnkb_hitam_lama' => $existingActive->bbn_tnkb_hitam,
                'bbn_tnkb_merah_lama' => $existingActive->bbn_tnkb_merah,
                'harga_kosong_baru'   => $hargaKosong,
                'bbn_tnkb_hitam_baru' => $bbnHitam,
                'bbn_tnkb_merah_baru' => $bbnMerah,
                'status'              => TempMotorPrice::STATUS_PENDING,
                'requested_by'        => $userId,
                'catatan'             => isset($data['catatan']) ? trim((string) $data['catatan']) : null,
            ]);

            return $temp->load(['motor:item_code,type_code,market_name,color_description', 'motorPrice', 'requestedBy:id,name,email']);
        });
    }

    /**
     * Ambil daftar pengajuan kenaikan harga di temp.temp_motor_prices.
     */
    public function listPriceIncreaseRequests(
        int $perPage = 10,
        ?string $search = null,
        ?string $status = null,
        ?string $itemCode = null
    ): LengthAwarePaginator {
        $query = TempMotorPrice::query()
            ->with([
                'motor:item_code,type_code,market_name,color_description',
                'motorPrice',
                'requestedBy:id,name,email',
                'approvedBy:id,name,email',
            ]);

        if ($status !== null && trim($status) !== '') {
            $query->where('status', strtoupper(trim($status)));
        }

        if ($itemCode !== null && trim($itemCode) !== '') {
            $query->where('item_code', strtoupper(trim($itemCode)));
        }

        if ($search !== null && trim($search) !== '') {
            $term = trim($search);
            $query->where(function ($q) use ($term) {
                $q->where('item_code', 'ILIKE', "%{$term}%")
                    ->orWhereHas('motor', function ($mq) use ($term) {
                        $mq->where('market_name', 'ILIKE', "%{$term}%")
                            ->orWhere('type_code', 'ILIKE', "%{$term}%");
                    });
            });
        }

        return $query->latest('id')->paginate($perPage)->withQueryString();
    }

    /**
     * Approve pengajuan kenaikan harga oleh Owner: baru mengubah tabel master motor_prices.
     */
    public function approvePriceIncrease(int $tempId, ?int $ownerId = null, ?string $catatan = null): TempMotorPrice
    {
        return DB::transaction(function () use ($tempId, $ownerId, $catatan): TempMotorPrice {
            $temp = TempMotorPrice::query()->where('id', $tempId)->lockForUpdate()->first();

            if (! $temp) {
                throw new RuntimeException('Data pengajuan perubahan harga tidak ditemukan.');
            }

            if ($temp->status !== TempMotorPrice::STATUS_PENDING) {
                throw new RuntimeException("Pengajuan ini sudah berstatus {$temp->status}.");
            }

            $this->increasePrice([
                'item_code'      => $temp->item_code,
                'tahun_produksi' => (int) $temp->tahun_produksi,
                'harga_kosong'   => (float) $temp->harga_kosong_baru,
                'bbn_tnkb_hitam' => (float) $temp->bbn_tnkb_hitam_baru,
                'bbn_tnkb_merah' => (float) $temp->bbn_tnkb_merah_baru,
            ]);

            $temp->update([
                'status'      => TempMotorPrice::STATUS_APPROVED,
                'approved_by' => $ownerId,
                'approved_at' => now(),
                'catatan'     => $catatan !== null && trim($catatan) !== '' ? trim($catatan) : $temp->catatan,
            ]);

            return $temp->fresh([
                'motor:item_code,type_code,market_name,color_description',
                'motorPrice',
                'requestedBy:id,name,email',
                'approvedBy:id,name,email',
            ]);
        });
    }

    /**
     * Tolak pengajuan kenaikan harga oleh Owner (tabel master motor_prices tidak berubah).
     */
    public function rejectPriceIncrease(int $tempId, ?int $ownerId = null, ?string $catatan = null): TempMotorPrice
    {
        return DB::transaction(function () use ($tempId, $ownerId, $catatan): TempMotorPrice {
            $temp = TempMotorPrice::query()->where('id', $tempId)->lockForUpdate()->first();

            if (! $temp) {
                throw new RuntimeException('Data pengajuan perubahan harga tidak ditemukan.');
            }

            if ($temp->status !== TempMotorPrice::STATUS_PENDING) {
                throw new RuntimeException("Pengajuan ini sudah berstatus {$temp->status}.");
            }

            $temp->update([
                'status'      => TempMotorPrice::STATUS_REJECTED,
                'approved_by' => $ownerId,
                'approved_at' => now(),
                'catatan'     => $catatan !== null && trim($catatan) !== '' ? trim($catatan) : $temp->catatan,
            ]);

            return $temp->fresh([
                'motor:item_code,type_code,market_name,color_description',
                'motorPrice',
                'requestedBy:id,name,email',
                'approvedBy:id,name,email',
            ]);
        });
    }

    /* --- APPLY ALL YEARS (DIKOMEN SEMENTARA) ---
    public function createForAllActiveYears(array $data): array
    {
        return DB::transaction(function () use ($data): array {
            $itemCode     = strtoupper(trim((string) $data['item_code']));
            $hargaKosong  = (float) $data['harga_kosong'];
            $bbnHitam     = (float) $data['bbn_tnkb_hitam'];
            $bbnMerah     = (float) $data['bbn_tnkb_merah'];

            $activePrices = MotorPrice::query()
                ->where('item_code', $itemCode)
                ->where('status', true)
                ->orderByDesc('tahun_produksi')
                ->lockForUpdate()
                ->get();

            if ($activePrices->isEmpty()) {
                throw new RuntimeException("Belum ada master harga aktif untuk kode item {$itemCode}. Silakan isi tahun produksi terlebih dahulu.");
            }

            $created = [];
            foreach ($activePrices as $existingActive) {
                if ($this->isSamePriceValues($existingActive, $hargaKosong, $bbnHitam, $bbnMerah)) {
                    continue;
                }

                $existingActive->update(['status' => false]);

                $newPrice = MotorPrice::create([
                    'item_code'      => $itemCode,
                    'tahun_produksi' => (int) $existingActive->tahun_produksi,
                    'harga_kosong'   => $hargaKosong,
                    'bbn_tnkb_hitam' => $bbnHitam,
                    'bbn_tnkb_merah' => $bbnMerah,
                    'status'         => true,
                ]);

                $created[] = $newPrice->load('motor');
            }

            if (empty($created)) {
                throw new RuntimeException('Master harga untuk semua tahun produksi aktif kode item ini sudah memiliki nominal yang sama.');
            }

            return $created;
        });
    }
    --- */

    public function update(MotorPrice $motorPrice, array $data): MotorPrice
    {
        return DB::transaction(function () use ($motorPrice, $data): MotorPrice {
            $itemCode      = strtoupper(trim((string) ($data['item_code'] ?? $motorPrice->item_code)));
            $tahunProduksi = (int) ($data['tahun_produksi'] ?? $motorPrice->tahun_produksi);
            $activating    = array_key_exists('status', $data) && (bool) $data['status'] === true;

            if ($activating) {
                MotorPrice::query()
                    ->where('item_code', $itemCode)
                    ->where('tahun_produksi', $tahunProduksi)
                    ->where('status', true)
                    ->where('id', '!=', $motorPrice->id)
                    ->update(['status' => false]);
            }

            $motorPrice->update($data);

            return $motorPrice->fresh('motor');
        });
    }

    public function delete(MotorPrice $motorPrice): bool
    {
        return (bool) $motorPrice->delete();
    }

    /**
     * Import data master harga motor dari file Excel (.xlsx/.xls) dengan validasi header dan isi field.
     */
    public function importFromExcel(string $filePath): array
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
        $expectedHeader   = ['item_code', 'tahun_produksi', 'harga_kosong', 'bbn_tnkb_hitam', 'bbn_tnkb_merah'];
        $actualHeader     = array_values(array_filter($normalizedHeader, fn ($h) => $h !== ''));

        if (array_slice($actualHeader, 0, count($expectedHeader)) !== $expectedHeader) {
            return [
                'success'  => 0,
                'failed'   => 0,
                'errors'   => ['Header Excel tidak sesuai format. Harus: ' . implode(', ', $expectedHeader) . ' (opsional: status)'],
                'imported' => [],
            ];
        }

        $columnMap = array_flip($normalizedHeader);

        $rules = [
            'item_code'      => ['required', 'string', 'max:6', Rule::exists(Motor::class, 'item_code')],
            'tahun_produksi' => ['required', 'integer', 'min:2000', 'max:2100'],
            'harga_kosong'   => ['required', 'numeric', 'min:0'],
            'bbn_tnkb_hitam' => ['required', 'numeric', 'min:0'],
            'bbn_tnkb_merah' => ['required', 'numeric', 'min:0'],
            'status'         => ['required', 'boolean'],
        ];

        $messages = [
            'item_code.required'      => 'Kode item motor wajib diisi.',
            'item_code.max'           => 'Kode item motor maksimal 6 karakter.',
            'item_code.exists'        => 'Kode item motor tidak ditemukan di master motor.',
            'tahun_produksi.required' => 'Tahun produksi wajib diisi.',
            'tahun_produksi.integer'  => 'Tahun produksi harus berupa angka tahun.',
            'tahun_produksi.min'      => 'Tahun produksi minimal tahun 2000.',
            'tahun_produksi.max'      => 'Tahun produksi maksimal tahun 2100.',
            'harga_kosong.required'   => 'Harga kosong wajib diisi.',
            'harga_kosong.numeric'    => 'Harga kosong harus berupa angka.',
            'harga_kosong.min'        => 'Harga kosong tidak boleh negatif.',
            'bbn_tnkb_hitam.required' => 'BBN TNKB Hitam wajib diisi.',
            'bbn_tnkb_hitam.numeric'  => 'BBN TNKB Hitam harus berupa angka.',
            'bbn_tnkb_hitam.min'      => 'BBN TNKB Hitam tidak boleh negatif.',
            'bbn_tnkb_merah.required' => 'BBN TNKB Merah wajib diisi.',
            'bbn_tnkb_merah.numeric'  => 'BBN TNKB Merah harus berupa angka.',
            'bbn_tnkb_merah.min'      => 'BBN TNKB Merah tidak boleh negatif.',
        ];

        $success  = 0;
        $failed   = 0;
        $errors   = [];
        $imported = [];

        return DB::transaction(function () use ($rows, $columnMap, $rules, $messages, &$success, &$failed, &$errors, &$imported) {
            foreach ($rows as $rowIndex => $row) {
                $rowNumber = $rowIndex + 1;

                $itemCode       = strtoupper(trim((string) ($row[$columnMap['item_code']] ?? '')));
                $tahunProduksi  = trim((string) ($row[$columnMap['tahun_produksi']] ?? ''));
                $hargaKosong    = $this->cleanNumber($row[$columnMap['harga_kosong']] ?? '');
                $bbnTnkbHitam   = $this->cleanNumber($row[$columnMap['bbn_tnkb_hitam']] ?? '');
                $bbnTnkbMerah   = $this->cleanNumber($row[$columnMap['bbn_tnkb_merah']] ?? '');
                $statusRaw      = isset($columnMap['status']) ? trim((string) ($row[$columnMap['status']] ?? '')) : '';

                if ($itemCode === '' && $tahunProduksi === '' && $hargaKosong === '' && $bbnTnkbHitam === '' && $bbnTnkbMerah === '') {
                    continue;
                }

                $statusBool = true;
                if ($statusRaw !== '') {
                    $lower = strtolower($statusRaw);
                    if (in_array($lower, ['aktif', '1', 'true'], true)) {
                        $statusBool = true;
                    } elseif (in_array($lower, ['non-aktif', 'nonaktif', '0', 'false'], true)) {
                        $statusBool = false;
                    } else {
                        $failed++;
                        $errors[] = "Baris {$rowNumber}: Status ('{$statusRaw}') tidak valid, harus Aktif atau Non-Aktif.";
                        continue;
                    }
                }

                $rowData = [
                    'item_code'      => $itemCode,
                    'tahun_produksi' => is_numeric($tahunProduksi) ? (int) $tahunProduksi : $tahunProduksi,
                    'harga_kosong'   => $hargaKosong,
                    'bbn_tnkb_hitam' => $bbnTnkbHitam,
                    'bbn_tnkb_merah' => $bbnTnkbMerah,
                    'status'         => $statusBool,
                ];

                $validator = Validator::make($rowData, $rules, $messages);

                if ($validator->fails()) {
                    $failed++;
                    $errors[] = "Baris {$rowNumber}: " . implode(', ', $validator->errors()->all());
                    continue;
                }

                if ($statusBool) {
                    $existingActive = $this->findByItemAndYear($itemCode, (int) $tahunProduksi);
                    if (
                        $existingActive
                        && $this->isSamePriceValues(
                            $existingActive,
                            (float) $hargaKosong,
                            (float) $bbnTnkbHitam,
                            (float) $bbnTnkbMerah
                        )
                    ) {
                        continue;
                    }
                }

                $price = $this->findByItemAndYear($itemCode, (int) $tahunProduksi)
                    ? $this->increasePrice([
                        'item_code'      => $itemCode,
                        'tahun_produksi' => (int) $tahunProduksi,
                        'harga_kosong'   => (float) $hargaKosong,
                        'bbn_tnkb_hitam' => (float) $bbnTnkbHitam,
                        'bbn_tnkb_merah' => (float) $bbnTnkbMerah,
                    ])
                    : $this->create([
                        'item_code'      => $itemCode,
                        'tahun_produksi' => (int) $tahunProduksi,
                        'harga_kosong'   => (float) $hargaKosong,
                        'bbn_tnkb_hitam' => (float) $bbnTnkbHitam,
                        'bbn_tnkb_merah' => (float) $bbnTnkbMerah,
                        'status'         => $statusBool,
                    ]);

                $imported[] = $price->load('motor:item_code,market_name');
                $success++;
            }

            return [
                'success'  => $success,
                'failed'   => $failed,
                'errors'   => $errors,
                'imported' => $imported,
            ];
        });
    }

    private function isSamePriceValues(
        MotorPrice $existing,
        float $hargaKosong,
        float $bbnHitam,
        float $bbnMerah
    ): bool {
        return round((float) $existing->harga_kosong, 2) === round($hargaKosong, 2)
            && round((float) $existing->bbn_tnkb_hitam, 2) === round($bbnHitam, 2)
            && round((float) $existing->bbn_tnkb_merah, 2) === round($bbnMerah, 2);
    }

    private function cleanNumber(mixed $val): string|float|int
    {
        if (is_int($val) || is_float($val)) {
            return $val;
        }

        $str = trim((string) $val);
        if ($str === '') {
            return '';
        }

        // Hapus karakter non-angka kecuali titik/koma desimal jika ada format Rp
        $cleaned = preg_replace('/[^0-9.-]/', '', str_replace(',', '', $str));
        return $cleaned ?? '';
    }
}
