<?php

namespace App\Http\Controllers;

use App\Http\Requests\ImportMotorUnitRequest;
use App\Http\Requests\MotorUnitActionRequest;
use App\Http\Requests\MotorUnitRequest;
use App\Http\Responses\ImportResponse;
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
        protected ImportResponse $importResponse,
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
            $stockId  = $request->query('stock_id') ? (int) $request->query('stock_id') : null;
            $status   = $request->query('status');

            $units = $this->repository->index($perPage, $search, $dealerId, $itemCode, $stockId, $status);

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

    public function import(ImportMotorUnitRequest $request): JsonResponse
    {
        try {
            $file      = $request->file('file');
            $extension = strtolower($file->getClientOriginalExtension());
            $filePath  = $file->getRealPath();
            $userId    = $request->user()?->id;

            if ($extension === 'sl') {
                $dealerId = $request->input('dealer_id') ? (int) $request->input('dealer_id') : null;
                $result   = $this->service->importFromSl($filePath, $userId, $dealerId);
            } else {
                $result = $this->service->importFromExcel($filePath, $userId);
            }

            if ($result['success'] === 0 && !empty($result['errors'])) {
                return $this->importResponse->formatError($result['errors']);
            }

            return $this->importResponse->success($result, 'Unit Fisik Motor');
        } catch (Throwable $e) {
            Log::error('Gagal import unit fisik motor: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->importResponse->serverError('Gagal import unit fisik motor. Silakan coba lagi.');
        }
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
}
