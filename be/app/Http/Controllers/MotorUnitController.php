<?php

namespace App\Http\Controllers;

use App\Http\Requests\ImportMotorUnitRequest;
use App\Http\Requests\MotorUnitActionRequest;
use App\Http\Requests\MotorUnitRequest;
use App\Http\Responses\MotorUnitResponse;
use App\Repositories\MotorUnitRepository;
use App\Services\MotorUnitService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Throwable;

class MotorUnitController extends Controller
{
    public function __construct(
        protected MotorUnitRepository $repository,
        protected MotorUnitService $service,
        protected MotorUnitResponse $response,
        protected PaginateController $paginateController
    ) {}

    public function index(Request $request): JsonResponse
    {
        try {
            $request->integer('page', 1);
            $request->integer('per_page', PaginateController::DEFAULT_PER_PAGE);
            $perPage  = $this->paginateController->getPerPage($request);
            $search   = $request->query('search');
            $dealerId = $request->query('dealer_id') ? (int) $request->query('dealer_id') : null;
            $itemCode = $request->query('item_code');
            $stockId          = $request->query('stock_id') ? (int) $request->query('stock_id') : null;
            $status           = $request->query('status');
            $unassignedDealer = filter_var($request->query('unassigned_dealer', false), FILTER_VALIDATE_BOOLEAN);

            $units = $this->repository->index($perPage, $search, $dealerId, $itemCode, $stockId, $status, $unassignedDealer);

            return $this->response->list($units, 'Daftar unit fisik motor berhasil diambil.');
        } catch (Throwable $e) {
            Log::error('Gagal mengambil daftar unit motor: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function show(int $id): JsonResponse
    {
        try {
            $unit = $this->repository->findById($id, withMovements: true);

            if (!$unit) {
                return $this->response->notFound('Unit fisik motor tidak ditemukan.');
            }

            return $this->response->success($unit, 'Detail unit fisik motor berhasil ditemukan.');
        } catch (Throwable $e) {
            Log::error("Gagal mengambil detail unit fisik motor ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function store(MotorUnitRequest $request): JsonResponse
    {
        try {
            $userId = $request->user()?->id;
            $unit   = $this->service->addUnit($request->validated(), $userId);

            return $this->response->success($unit, 'Unit fisik motor baru berhasil diinput ke sistem.');
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error('Gagal menambahkan unit fisik motor: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function update(MotorUnitRequest $request, int $id): JsonResponse
    {
        try {
            $userId = $request->user()?->id;
            $unit   = $this->service->updateUnit($id, $request->validated(), $userId);

            return $this->response->success($unit, 'Data unit fisik motor berhasil diperbarui.');
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error("Gagal memperbarui unit motor ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function lock(MotorUnitActionRequest $request, int $id): JsonResponse
    {
        try {
            $validated     = $request->validated();
            $userId        = $request->user()?->id;
            $dikunciSampai = !empty($validated['dikunci_sampai']) ? Carbon::parse($validated['dikunci_sampai']) : null;

            $unit = $this->service->reserveUnit(
                unitId: $id,
                userId: $userId,
                dikunciSampai: $dikunciSampai,
                catatan: $validated['catatan'] ?? null,
            );

            return $this->response->success($unit, 'Unit fisik motor berhasil dikunci untuk proses penjualan.');
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error("Gagal mengunci unit fisik motor ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function unlock(MotorUnitActionRequest $request, int $id): JsonResponse
    {
        try {
            $validated = $request->validated();
            $userId    = $request->user()?->id;

            $unit = $this->service->releaseUnit(
                unitId: $id,
                userId: $userId,
                catatan: $validated['catatan'] ?? null,
            );

            return $this->response->success($unit, 'Kunci unit fisik motor berhasil dilepas dan kembali AVAILABLE.');
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error("Gagal melepas kunci unit motor ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function movements(int $id, Request $request): JsonResponse
    {
        try {
            $unit = $this->repository->findById($id);
            if (!$unit) {
                return $this->response->notFound('Unit fisik motor tidak ditemukan.');
            }

            $request->integer('page', 1);
            $request->integer('per_page', 15);
            $perPage   = $this->paginateController->getPerPage($request);
            $movements = $this->repository->getMovements($id, $perPage);

            return $this->response->list($movements, 'Riwayat mutasi unit fisik motor berhasil diambil.');
        } catch (Throwable $e) {
            Log::error("Gagal mengambil riwayat mutasi unit motor ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function logs(Request $request): JsonResponse
    {
        try {
            $request->integer('page', 1);
            $request->integer('per_page', PaginateController::DEFAULT_PER_PAGE);
            $perPage         = $this->paginateController->getPerPage($request);
            $search          = $request->query('search');
            $dealerId        = $request->query('dealer_id') ? (int) $request->query('dealer_id') : null;
            $itemCode        = $request->query('item_code');
            $jenisPergerakan = $request->query('jenis_pergerakan');
            $motorUnitId     = $request->query('motor_unit_id') ? (int) $request->query('motor_unit_id') : null;

            $logs = $this->repository->getAllMovements(
                $perPage,
                $search,
                $dealerId,
                $itemCode,
                $jenisPergerakan,
                $motorUnitId
            );

            return $this->response->list($logs, 'Daftar log pergerakan unit motor berhasil diambil.');
        } catch (Throwable $e) {
            Log::error('Gagal mengambil log pergerakan unit motor: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    /**
     * Upload file .sl / .xlsx / .xls ke folder inbox untuk diproses otomatis oleh scheduler.
     */
    public function import(ImportMotorUnitRequest $request): JsonResponse
    {
        try {
            $file         = $request->file('file');
            $originalName = $file->getClientOriginalName();
            $extension    = strtolower($file->getClientOriginalExtension());
            $fileSize     = $file->getSize();
            $fileHash     = hash_file('sha256', $file->getRealPath()) ?: null;

            if ($fileHash !== null) {
                $existing = \App\Models\ShippingList::query()
                    ->where('file_hash', $fileHash)
                    ->whereIn('status', [
                        \App\Models\ShippingList::STATUS_PROCESSED,
                        \App\Models\ShippingList::STATUS_PENDING,
                    ])
                    ->latest('id')
                    ->first();

                if ($existing) {
                    $msg = $existing->status === \App\Models\ShippingList::STATUS_PENDING
                        ? 'File yang sama sedang dalam antrean pemrosesan.'
                        : 'File ini sudah pernah berhasil diunggah dan diproses sebelumnya.';

                    return $this->response->error($msg, 422);
                }
            }

            $inboxDir = storage_path('app/private/motor-units/inbox');
            \Illuminate\Support\Facades\File::ensureDirectoryExists($inboxDir);

            $safeName = now()->format('Ymd_His') . '_' . preg_replace('/[^A-Za-z0-9._-]/', '_', $originalName);
            $file->move($inboxDir, $safeName);

            $shippingList = \App\Models\ShippingList::create([
                'file_name'      => $safeName,
                'original_name'  => $originalName,
                'file_extension' => $extension,
                'file_size'      => $fileSize,
                'file_hash'      => $fileHash,
                'status'         => \App\Models\ShippingList::STATUS_PENDING,
                'uploaded_by'    => $request->user()?->id,
            ]);

            return $this->response->success([
                'id'        => $shippingList->id,
                'file_name' => $safeName,
                'inbox_dir' => 'storage/app/private/motor-units/inbox',
                'status'    => $shippingList->status,
            ], 'File berhasil diunggah ke folder inbox & disimpan ke database, menunggu diproses oleh scheduler.');
        } catch (Throwable $e) {
            Log::error('Gagal upload file ke inbox motor-units: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError('Gagal mengunggah file ke folder inbox.');
        }
    }

    public function shippingLists(Request $request): JsonResponse
    {
        try {
            $request->integer('page', 1);
            $request->integer('per_page', PaginateController::DEFAULT_PER_PAGE);
            $perPage = $this->paginateController->getPerPage($request);
            $status  = $request->query('status');
            $search  = $request->query('search');

            $query = \App\Models\ShippingList::query()
                ->with('uploadedBy:id,name,email');

            if ($status !== null && trim((string) $status) !== '') {
                $query->where('status', strtoupper(trim((string) $status)));
            }

            if ($search !== null && trim((string) $search) !== '') {
                $term = trim((string) $search);
                $query->where(function ($q) use ($term) {
                    $q->where('file_name', 'ILIKE', "%{$term}%")
                        ->orWhere('original_name', 'ILIKE', "%{$term}%");
                });
            }

            $items = $query->latest('id')->paginate($perPage)->withQueryString();

            return $this->response->list($items, 'Daftar file shipping list berhasil diambil.');
        } catch (Throwable $e) {
            Log::error('Gagal mengambil daftar shipping list: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    /**
     * Distribusikan unit motor ke satu atau banyak dealer tujuan (otomatis FIFO berdasarkan item_code dan qty).
     */
    public function distribute(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'distributions'                     => ['required', 'array', 'min:1'],
            'distributions.*.dealer_id'         => ['required', 'integer', \Illuminate\Validation\Rule::exists(\App\Models\Dealer::class, 'id')],
            'distributions.*.items'             => ['required', 'array', 'min:1'],
            'distributions.*.items.*.item_code' => ['required', 'string', 'max:6', \Illuminate\Validation\Rule::exists(\App\Models\Motor::class, 'item_code')],
            'distributions.*.items.*.qty'       => ['required', 'integer', 'min:1'],
            'distributions.*.catatan'           => ['nullable', 'string', 'max:255'],
        ], [
            'distributions.required'                     => 'Daftar distribusi ke dealer wajib diisi minimal 1 tujuan.',
            'distributions.array'                        => 'Format daftar distribusi harus berupa array.',
            'distributions.min'                          => 'Minimal harus ada 1 tujuan distribusi dealer.',
            'distributions.*.dealer_id.required'         => 'Dealer tujuan wajib dipilih pada setiap distribusi.',
            'distributions.*.dealer_id.integer'          => 'ID dealer tujuan harus berupa angka.',
            'distributions.*.dealer_id.exists'           => 'Dealer tujuan tidak ditemukan.',
            'distributions.*.items.required'             => 'Daftar unit motor yang akan didistribusikan wajib diisi.',
            'distributions.*.items.array'                => 'Format daftar item motor harus berupa array.',
            'distributions.*.items.min'                  => 'Minimal harus ada 1 tipe/warna motor yang didistribusikan.',
            'distributions.*.items.*.item_code.required' => 'Kode item motor wajib diisi.',
            'distributions.*.items.*.item_code.max'      => 'Kode item motor maksimal 6 karakter.',
            'distributions.*.items.*.item_code.exists'   => 'Kode item motor tidak ditemukan di master motor.',
            'distributions.*.items.*.qty.required'       => 'Jumlah (qty) unit motor wajib diisi.',
            'distributions.*.items.*.qty.integer'        => 'Jumlah (qty) unit motor harus berupa angka.',
            'distributions.*.items.*.qty.min'            => 'Jumlah (qty) unit motor minimal 1.',
            'distributions.*.catatan.max'                => 'Catatan distribusi maksimal 255 karakter.',
        ]);

        try {
            $userId      = $request->user()?->id;
            $multiResult = $this->service->distributeMultipleDealers(
                distributions: $validated['distributions'],
                userId: $userId,
            );

            $batchResults = [];
            foreach ($multiResult['distributions'] as $entry) {
                $mailStatus           = $this->sendDistributionReportEmail($entry, (int) $entry['dealer_id'], $entry['catatan'] ?? null);
                $entry['email_sent']  = $mailStatus['email_sent'];
                $entry['email_error'] = $mailStatus['email_error'];
                $batchResults[]       = $entry;
            }

            return $this->response->success([
                'count'         => $multiResult['count'],
                'distributions' => $batchResults,
            ], "{$multiResult['count']} unit motor berhasil didistribusikan ke " . count($batchResults) . ' dealer tujuan.');
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error('Gagal mendistribusikan unit motor: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError('Gagal mendistribusikan unit motor.');
        }
    }

    /**
     * @return array{email_sent: bool, email_error: ?string}
     */
    private function sendDistributionReportEmail(array $result, int $dealerId, ?string $catatan): array
    {
        $units       = $result['units'] ?? [];
        $firstUnit   = $units[0] ?? null;
        $dealerName  = $firstUnit?->dealer?->dealer_name ?? "Dealer #{$dealerId}";
        $processedAt = now()->format('d/m/Y H:i:s');
        $stamp       = now()->format('Ymd_His');

        $groupedSummary = $this->buildGroupedSummary($units);
        $safeDealer     = \Illuminate\Support\Str::slug($dealerName, '_') ?: "dealer_{$dealerId}";
        $batchSuffix    = !empty($result['batch_code']) ? preg_replace('/[^A-Za-z0-9._-]/', '_', $result['batch_code']) : $stamp;
        $pdfFileName    = "Laporan_Distribusi_{$safeDealer}_{$batchSuffix}.pdf";

        $emailSent  = false;
        $emailError = null;

        try {
            $pdfContent = $this->generateDistributionPdf(
                batchCode: $result['batch_code'] ?? null,
                dealerName: $dealerName,
                processedAt: $processedAt,
                totalUnits: (int) ($result['count'] ?? count($units)),
                catatan: $catatan,
                units: $units,
                groupedSummary: $groupedSummary,
            );

            $recipients = \App\Models\MotorImportEmailSetting::query()
                ->active()
                ->pluck('email')
                ->filter()
                ->values()
                ->all();

            if (!empty($recipients) && $pdfContent !== '') {
                \Illuminate\Support\Facades\Mail::to($recipients)->send(new \App\Mail\MotorUnitImportReportMail(
                    dealerName: $dealerName,
                    processedAt: $processedAt,
                    totalUnits: (int) ($result['count'] ?? count($units)),
                    catatan: $catatan,
                    pdfContent: $pdfContent,
                    pdfFileName: $pdfFileName,
                ));
                $emailSent = true;
            }
        } catch (Throwable $mailException) {
            $emailError = $mailException->getMessage();
            Log::error('Gagal membuat PDF / mengirim email laporan distribusi unit motor: ' . $emailError);
        }

        return [
            'email_sent'  => $emailSent,
            'email_error' => $emailError,
        ];
    }

    public function export(Request $request)
    {
        try {
            $search   = $request->query('search');
            $dealerId = $request->query('dealer_id') ? (int) $request->query('dealer_id') : null;
            $itemCode = $request->query('item_code');
            $stockId  = $request->query('stock_id') ? (int) $request->query('stock_id') : null;
            $status   = $request->query('status');

            $fileContent = $this->repository->exportToExcel($search, $dealerId, $itemCode, $stockId, $status);
            $fileName    = 'data_unit_motor_' . date('Ymd_His') . '.xlsx';

            return response($fileContent, 200, [
                'Content-Type'        => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'Content-Disposition' => "attachment; filename=\"{$fileName}\"",
                'Cache-Control'       => 'max-age=0',
            ]);
        } catch (Throwable $e) {
            Log::error('Gagal export unit fisik motor ke Excel: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError('Gagal export data unit fisik motor.');
        }
    }

    /**
     * Download laporan PDF final unit motor yang sudah memiliki dealer tujuan.
     */
    public function exportPdf(Request $request)
    {
        try {
            $search   = $request->query('search');
            $dealerId = $request->query('dealer_id') ? (int) $request->query('dealer_id') : null;
            $itemCode = $request->query('item_code');
            $stockId  = $request->query('stock_id') ? (int) $request->query('stock_id') : null;
            $status   = $request->query('status');
            $catatan  = $request->query('catatan');

            $units       = $this->repository->getDistributedUnits($search, $dealerId, $itemCode, $stockId, $status);
            $processedAt = now()->format('d/m/Y H:i:s');

            $dealerName = 'Semua Dealer';
            if ($dealerId !== null && $dealerId > 0) {
                $dealerName = $units->first()?->dealer?->dealer_name
                    ?? \App\Models\Dealer::query()->where('id', $dealerId)->value('dealer_name')
                    ?? "Dealer #{$dealerId}";
            } elseif ($units->isNotEmpty() && $units->pluck('dealer_id')->unique()->count() === 1) {
                $dealerName = $units->first()?->dealer?->dealer_name ?? $dealerName;
            }

            $groupedSummary = $this->buildGroupedSummary($units);

            $pdfContent = \Barryvdh\DomPDF\Facade\Pdf::loadView('pdf.motor_unit_import_report', [
                'dealerName'     => $dealerName,
                'processedAt'    => $processedAt,
                'totalUnits'     => $units->count(),
                'catatan'        => $catatan,
                'units'          => $units->all(),
                'groupedSummary' => $groupedSummary,
            ])->setPaper('a4', 'landscape')->output();

            $fileName = 'Laporan_Unit_Motor_' . date('Ymd_His') . '.pdf';

            return response($pdfContent, 200, [
                'Content-Type'        => 'application/pdf',
                'Content-Disposition' => "attachment; filename=\"{$fileName}\"",
                'Cache-Control'       => 'max-age=0',
            ]);
        } catch (Throwable $e) {
            Log::error('Gagal export laporan PDF unit motor: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError('Gagal membuat laporan PDF unit motor.');
        }
    }

    /**
     * Daftar riwayat transaksi distribusi unit motor per batch_code.
     */
    public function distributions(Request $request): JsonResponse
    {
        try {
            $request->integer('page', 1);
            $request->integer('per_page', PaginateController::DEFAULT_PER_PAGE);
            $perPage  = $this->paginateController->getPerPage($request);
            $dealerId = $request->query('dealer_id') ? (int) $request->query('dealer_id') : null;
            $search   = $request->query('search');
            $status   = $request->query('status');

            $batches = $this->repository->getDistributionBatches($perPage, $dealerId, $search, $status);

            return $this->response->list($batches, 'Daftar riwayat transaksi distribusi unit motor berhasil diambil.');
        } catch (Throwable $e) {
            Log::error('Gagal mengambil riwayat transaksi distribusi unit motor: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    /**
     * Detail transaksi distribusi per batch_code beserta daftar unitnya (JSON) untuk dilihat/dipilih Kacab saat konfirmasi/retur.
     */
    public function distributionDetail(string $batchCode): JsonResponse
    {
        try {
            $distribution = $this->repository->getDistributionDetail($batchCode);
            if (! $distribution) {
                return $this->response->notFound("Data distribusi dengan nomor batch {$batchCode} tidak ditemukan.");
            }

            return $this->response->success($distribution, 'Detail transaksi distribusi berhasil diambil.');
        } catch (Throwable $e) {
            Log::error("Gagal mengambil detail distribusi {$batchCode}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError('Gagal mengambil detail transaksi distribusi.');
        }
    }

    /**
     * Download laporan PDF untuk satu transaksi distribusi tertentu (berdasarkan batch_code).
     */
    public function distributionPdf(string $batchCode)
    {
        try {
            $movements = $this->repository->getDistributionBatchMovements($batchCode);
            if ($movements->isEmpty()) {
                return $this->response->notFound('Data transaksi distribusi tidak ditemukan.');
            }

            $firstMovement = $movements->first();
            $units         = $movements->pluck('unit')->filter()->unique('id')->values();
            $dealerName    = $firstMovement->dealer?->dealer_name ?? "Dealer #{$firstMovement->dealer_id}";
            $processedAt   = $firstMovement->created_at?->format('d/m/Y H:i:s') ?? now()->format('d/m/Y H:i:s');
            $catatan       = $firstMovement->catatan;

            $pdfContent = $this->generateDistributionPdf(
                batchCode: $batchCode,
                dealerName: $dealerName,
                processedAt: $processedAt,
                totalUnits: $units->count(),
                catatan: $catatan,
                units: $units->all(),
                groupedSummary: $this->buildGroupedSummary($units),
            );

            $safeBatch = preg_replace('/[^A-Za-z0-9._-]/', '_', $batchCode);
            $fileName  = "Laporan_Distribusi_{$safeBatch}.pdf";

            return response($pdfContent, 200, [
                'Content-Type'        => 'application/pdf',
                'Content-Disposition' => "attachment; filename=\"{$fileName}\"",
                'Cache-Control'       => 'max-age=0',
            ]);
        } catch (Throwable $e) {
            Log::error("Gagal membuat PDF transaksi distribusi {$batchCode}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError('Gagal membuat laporan PDF transaksi distribusi.');
        }
    }

    /**
     * Daftar kiriman unit masuk ke dealer milik user (khusus Kacab / Super Admin untuk konfirmasi penerimaan).
     */
    public function incomingDistributions(Request $request): JsonResponse
    {
        try {
            $request->integer('page', 1);
            $request->integer('per_page', PaginateController::DEFAULT_PER_PAGE);
            $perPage  = $this->paginateController->getPerPage($request);
            $dealerId = $request->query('dealer_id') ? (int) $request->query('dealer_id') : null;
            $search   = $request->query('search');
            $status   = $request->query('status');

            $batches = $this->repository->getDistributionBatches($perPage, $dealerId, $search, $status);

            return $this->response->list($batches, 'Daftar kiriman unit masuk berhasil diambil.');
        } catch (Throwable $e) {
            Log::error('Gagal mengambil daftar kiriman unit masuk: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    /**
     * Konfirmasi penerimaan unit IN_TRANSIT oleh Kacab (atau Super Admin) menjadi AVAILABLE,
     * serta mencatat retur unit rusak (returned_items) jika ada.
     */
    public function confirmDistribution(Request $request, string $batchCode): JsonResponse
    {
        $validated = $request->validate([
            'catatan'                        => ['nullable', 'string', 'max:255'],
            'returned_items'                 => ['nullable', 'array'],
            'returned_items.*.motor_unit_id' => ['required_with:returned_items', 'integer', 'min:1'],
            'returned_items.*.reason'        => ['required_with:returned_items', 'string', 'max:255'],
        ], [
            'catatan.string'                          => 'Catatan konfirmasi harus berupa teks.',
            'catatan.max'                             => 'Catatan konfirmasi maksimal 255 karakter.',
            'returned_items.*.motor_unit_id.required' => 'ID unit yang diretur wajib diisi.',
            'returned_items.*.reason.required'        => 'Alasan retur wajib diisi.',
            'returned_items.*.reason.max'             => 'Alasan retur maksimal 255 karakter.',
        ]);

        try {
            $user           = $request->user();
            $roleName       = $user?->relationLoaded('role') ? $user->role?->role_name : $user?->role()->value('role_name');
            $scopedDealerId = ($roleName !== \App\Enums\RoleEnum::SuperAdmin->value && $user?->fk_dealer)
                ? (int) $user->fk_dealer
                : null;

            $result = $this->service->confirmDistributionBatch(
                batchCode: $batchCode,
                userId: $user?->id,
                scopedDealerId: $scopedDealerId,
                catatan: $validated['catatan'] ?? null,
                returnedItems: $validated['returned_items'] ?? [],
            );

            return $this->response->success(
                $result,
                "{$result['count']} unit dikonfirmasi diterima dan {$result['returned_count']} unit diretur pada batch {$batchCode}."
            );
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error("Gagal konfirmasi distribusi batch {$batchCode}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError('Gagal mengkonfirmasi penerimaan unit.');
        }
    }

    /**
     * Ajukan retur unit rusak ke Main Dealer (berlaku untuk unit AVAILABLE / IN_TRANSIT di dealer cabang).
     */
    public function returnUnits(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'items'                 => ['required', 'array', 'min:1'],
            'items.*.motor_unit_id' => ['required', 'integer', 'min:1'],
            'items.*.reason'        => ['required', 'string', 'max:255'],
        ], [
            'items.required'                 => 'Daftar unit yang akan diretur wajib diisi.',
            'items.min'                      => 'Minimal harus ada 1 unit yang diretur.',
            'items.*.motor_unit_id.required' => 'ID unit yang diretur wajib diisi.',
            'items.*.reason.required'        => 'Alasan retur wajib diisi.',
            'items.*.reason.max'             => 'Alasan retur maksimal 255 karakter.',
        ]);

        try {
            $user           = $request->user();
            $roleName       = $user?->relationLoaded('role') ? $user->role?->role_name : $user?->role()->value('role_name');
            $scopedDealerId = ($roleName !== \App\Enums\RoleEnum::SuperAdmin->value && $user?->fk_dealer)
                ? (int) $user->fk_dealer
                : null;

            $result = $this->service->returnUnits(
                items: $validated['items'],
                userId: $user?->id,
                scopedDealerId: $scopedDealerId,
            );

            return $this->response->success($result, "{$result['count']} unit berhasil diajukan retur ke Main Dealer.");
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error('Gagal mengajukan retur unit motor: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError('Gagal mengajukan retur unit motor.');
        }
    }

    /**
     * Daftar unit retur yang sedang dalam perjalanan kembali ke Main Dealer (khusus Main Dealer / Super Admin).
     */
    public function incomingReturns(Request $request): JsonResponse
    {
        try {
            $request->integer('page', 1);
            $request->integer('per_page', PaginateController::DEFAULT_PER_PAGE);
            $perPage = $this->paginateController->getPerPage($request);
            $search  = $request->query('search');

            $returns = $this->repository->getIncomingReturns($perPage, $search);

            return $this->response->list($returns, 'Daftar unit retur menuju Main Dealer berhasil diambil.');
        } catch (Throwable $e) {
            Log::error('Gagal mengambil daftar retur unit motor: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    /**
     * Detail daftar unit yang diretur dalam 1 batch distribusi (beserta return_reason masing-masing unit).
     */
    public function returnBatchDetail(string $batchCode): JsonResponse
    {
        try {
            $distribution = $this->repository->getReturnBatchDetail($batchCode);
            if (! $distribution) {
                return $this->response->notFound("Data retur pada batch {$batchCode} tidak ditemukan.");
            }

            return $this->response->success($distribution, 'Detail unit retur pada batch berhasil diambil.');
        } catch (Throwable $e) {
            Log::error("Gagal mengambil detail retur batch {$batchCode}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError('Gagal mengambil detail retur batch.');
        }
    }

    /**
     * Konfirmasi penerimaan fisik unit retur oleh Main Dealer (IN_TRANSIT_RETURN -> DAMAGED).
     */
    public function confirmReturns(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'unit_ids'   => ['required', 'array', 'min:1'],
            'unit_ids.*' => ['required', 'integer', 'min:1', 'distinct'],
            'catatan'    => ['nullable', 'string', 'max:255'],
        ], [
            'unit_ids.required' => 'Daftar ID unit retur wajib diisi.',
            'unit_ids.min'      => 'Minimal pilih 1 unit retur untuk dikonfirmasi.',
            'catatan.max'       => 'Catatan konfirmasi maksimal 255 karakter.',
        ]);

        try {
            $result = $this->service->confirmReturnUnits(
                unitIds: $validated['unit_ids'],
                userId: $request->user()?->id,
                catatan: $validated['catatan'] ?? null,
            );

            return $this->response->success($result, "{$result['count']} unit retur berhasil dikonfirmasi masuk ke stok rusak Main Dealer.");
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error('Gagal konfirmasi penerimaan retur unit motor: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError('Gagal mengkonfirmasi penerimaan unit retur.');
        }
    }

    /**
     * Tolak pengajuan retur oleh Main Dealer (unit dikembalikan ke dealer cabang dengan status AVAILABLE).
     */
    public function rejectReturns(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'unit_ids'   => ['required', 'array', 'min:1'],
            'unit_ids.*' => ['required', 'integer', 'min:1', 'distinct'],
            'reason'     => ['nullable', 'string', 'max:255'],
        ], [
            'unit_ids.required' => 'Daftar ID unit retur wajib diisi.',
            'unit_ids.min'      => 'Minimal pilih 1 unit retur untuk ditolak.',
            'reason.max'        => 'Alasan penolakan maksimal 255 karakter.',
        ]);

        try {
            $result = $this->service->rejectReturnUnits(
                unitIds: $validated['unit_ids'],
                userId: $request->user()?->id,
                reason: $validated['reason'] ?? null,
            );

            return $this->response->success($result, "{$result['count']} unit retur ditolak dan dikembalikan ke dealer asal.");
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error('Gagal menolak retur unit motor: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError('Gagal menolak pengajuan retur unit.');
        }
    }

    /**
     * Konfirmasi penerimaan fisik unit retur per batch_code oleh Main Dealer (IN_TRANSIT_RETURN -> DAMAGED),
     * serta mendukung penolakan sebagian unit retur (rejected_items) seperti pola confirmDistribution.
     */
    public function confirmReturnByBatch(Request $request, string $batchCode): JsonResponse
    {
        $validated = $request->validate([
            'rejected_items'                 => ['nullable', 'array'],
            'rejected_items.*.motor_unit_id' => ['required_with:rejected_items', 'integer', 'min:1'],
            'rejected_items.*.reason'        => ['required_with:rejected_items', 'string', 'max:255'],
        ], [
            'rejected_items.*.motor_unit_id.required' => 'ID unit yang ditolak returnya wajib diisi.',
            'rejected_items.*.reason.required'        => 'Alasan penolakan retur wajib diisi.',
            'rejected_items.*.reason.max'             => 'Alasan penolakan maksimal 255 karakter.',
        ]);

        try {
            $result = $this->service->confirmReturnBatch(
                batchCode: $batchCode,
                userId: $request->user()?->id,
                rejectedItems: $validated['rejected_items'] ?? [],
            );

            return $this->response->success(
                $result,
                "{$result['count']} unit retur diterima masuk stok rusak dan {$result['rejected_count']} unit ditolak kembali ke dealer asal pada batch {$batchCode}."
            );
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error("Gagal konfirmasi retur batch {$batchCode}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError('Gagal mengkonfirmasi retur batch.');
        }
    }

    /**
     * Tolak pengajuan retur per batch_code oleh Main Dealer (unit dikembalikan ke dealer asal sebagai AVAILABLE).
     */
    public function rejectReturnByBatch(Request $request, string $batchCode): JsonResponse
    {
        $validated = $request->validate([
            'unit_ids'   => ['nullable', 'array', 'min:1'],
            'unit_ids.*' => ['required_with:unit_ids', 'integer', 'min:1', 'distinct'],
            'reason'     => ['nullable', 'string', 'max:255'],
        ], [
            'unit_ids.array' => 'Daftar ID unit harus berupa array.',
            'unit_ids.min'   => 'Minimal pilih 1 unit retur jika unit_ids diisi.',
            'reason.max'     => 'Alasan penolakan maksimal 255 karakter.',
        ]);

        try {
            $result = $this->service->rejectReturnBatch(
                batchCode: $batchCode,
                userId: $request->user()?->id,
                reason: $validated['reason'] ?? null,
                unitIds: $validated['unit_ids'] ?? null,
            );

            return $this->response->success($result, "{$result['count']} unit retur pada batch {$batchCode} ditolak dan dikembalikan ke dealer asal.");
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error("Gagal menolak retur batch {$batchCode}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError('Gagal menolak retur batch.');
        }
    }

    /**
     * @param  iterable<int, \App\Models\MotorUnit>  $units
     * @return array<int, array{item_code: string, tahun_produksi: int|string, count: int}>
     */
    private function buildGroupedSummary(iterable $units): array
    {
        return collect($units)
            ->groupBy(fn ($unit) => ($unit->item_code ?? '-') . '|' . ($unit->tahun_produksi ?? '-'))
            ->map(function ($group) {
                $first = $group->first();
                return [
                    'item_code'      => $first->item_code ?? '-',
                    'motor_name'     => $first->motor?->market_name ?? $first->motor?->type_description ?? '-',
                    'tahun_produksi' => $first->tahun_produksi ?? '-',
                    'count'          => $group->count(),
                ];
            })
            ->values()
            ->all();
    }

    /**
     * Cek harga unit fisik motor (otomatis cocokkan tahun dari nomor rangka atau pilih tahun_produksi & jenis_bbn).
     */
    public function price(int $id, Request $request): JsonResponse
    {
        try {
            $unit = $this->repository->findById($id);
            if (!$unit) {
                return $this->response->notFound('Unit fisik motor tidak ditemukan.');
            }

            $tahunProduksi = $request->query('tahun_produksi') ? (int) $request->query('tahun_produksi') : null;
            $jenisBbn      = $request->query('jenis_bbn') ? strtoupper(trim((string) $request->query('jenis_bbn'))) : null;

            if ($jenisBbn !== null && !in_array($jenisBbn, ['HITAM', 'MERAH'], true)) {
                return $this->response->error('Jenis BBN harus HITAM atau MERAH.', 422);
            }

            $prices        = $unit->motorPrices;
            $detectedYear  = $unit->detected_tahun_produksi;
            $selectedPrice = null;
            $matchSource   = 'not_found';

            if ($tahunProduksi !== null) {
                $selectedPrice = $prices->firstWhere('tahun_produksi', $tahunProduksi);
                if (!$selectedPrice) {
                    return $this->response->error(
                        "Harga aktif untuk kode item {$unit->item_code} tahun {$tahunProduksi} tidak ditemukan.",
                        422
                    );
                }
                $matchSource = 'manual';
            } elseif ($unit->motor_price) {
                $selectedPrice = $unit->motor_price;
                $matchSource   = 'tahun_produksi';
            } elseif ($prices->isNotEmpty()) {
                if ($detectedYear !== null) {
                    $selectedPrice = $prices->firstWhere('tahun_produksi', $detectedYear);
                    if ($selectedPrice) {
                        $matchSource = 'vin';
                    }
                }

                if (!$selectedPrice) {
                    $selectedPrice = $prices->first();
                    $matchSource   = 'fallback_latest';
                }
            }

            $hargaOtr = null;
            if ($selectedPrice && $jenisBbn !== null) {
                $hargaOtr = $jenisBbn === 'HITAM'
                    ? $selectedPrice->otr_hitam
                    : $selectedPrice->otr_merah;
            }

            return $this->response->success([
                'unit' => [
                    'id'                      => $unit->id,
                    'item_code'               => $unit->item_code,
                    'nomor_rangka'            => $unit->nomor_rangka,
                    'nomor_mesin'             => $unit->nomor_mesin,
                    'detected_tahun_produksi' => $detectedYear,
                ],
                'match_source'     => $matchSource,
                'selected_bbn'     => $jenisBbn,
                'harga_otr'        => $hargaOtr,
                'selected_price'   => $selectedPrice,
                'available_prices' => $prices->values(),
            ], 'Harga unit fisik motor berhasil diambil.');
        } catch (Throwable $e) {
            Log::error("Gagal mengambil harga unit motor ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    private function generateDistributionPdf(
        ?string $batchCode,
        string $dealerName,
        string $processedAt,
        int $totalUnits,
        ?string $catatan,
        iterable $units,
        array $groupedSummary
    ): string {
        $qrCodeDataUri = $this->generateDistributionQrDataUri($batchCode, $dealerName, $processedAt, $totalUnits);

        $pdf = \Barryvdh\DomPDF\Facade\Pdf::loadView('pdf.motor_unit_import_report', [
            'batchCode'      => $batchCode,
            'dealerName'     => $dealerName,
            'processedAt'    => $processedAt,
            'totalUnits'     => $totalUnits,
            'catatan'        => $catatan,
            'units'          => $units,
            'groupedSummary' => $groupedSummary,
            'qrCodeDataUri'  => $qrCodeDataUri,
        ])->setPaper('a4', 'landscape');

        $password = $this->extractDistributionPdfPassword($batchCode);
        if ($password !== null && $password !== '') {
            $pdf->setEncryption($password, $password, ['print', 'copy']);
        }

        return $pdf->output();
    }

    private function generateDistributionQrDataUri(
        ?string $batchCode,
        string $dealerName,
        string $processedAt,
        int $totalUnits
    ): ?string {
        try {
            if (!empty($batchCode)) {
                $relativeSignedUrl = \Illuminate\Support\Facades\URL::signedRoute(
                    'motor-units.distributions.download',
                    ['batchCode' => $batchCode],
                    null,
                    false
                );
                $baseUrl = rtrim((string) (request()?->getSchemeAndHttpHost() ?: config('app.url')), '/');
                $payload = $baseUrl . $relativeSignedUrl;
            } else {
                $payload = implode("\n", [
                    "DEALER: {$dealerName}",
                    "TOTAL: {$totalUnits} UNIT",
                    "WAKTU: {$processedAt}",
                ]);
            }

            $options = new \chillerlan\QRCode\QROptions([
                'outputInterface' => \chillerlan\QRCode\Output\QRGdImagePNG::class,
                'outputBase64'    => true,
                'eccLevel'        => \chillerlan\QRCode\Common\EccLevel::M,
                'scale'           => 8,
                'addQuietzone'    => true,
                'quietzoneSize'   => 4,
                'bgColor'         => [255, 255, 255],
            ]);

            return (new \chillerlan\QRCode\QRCode($options))->render($payload);
        } catch (Throwable $e) {
            Log::warning('Gagal membuat QR code laporan distribusi: ' . $e->getMessage());
            return null;
        }
    }

    /**
     * Ambil segmen tengah dari batch code (contoh: DIST-20261210104809-UPYS -> 20261210104809).
     */
    private function extractDistributionPdfPassword(?string $batchCode): ?string
    {
        $trimmed = trim((string) $batchCode);
        if ($trimmed === '') {
            return null;
        }

        $parts = explode('-', $trimmed);
        if (count($parts) >= 2 && trim($parts[1]) !== '') {
            return trim($parts[1]);
        }

        return $trimmed;
    }
}
