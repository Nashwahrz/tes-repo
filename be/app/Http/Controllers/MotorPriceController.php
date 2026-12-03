<?php

namespace App\Http\Controllers;

use App\Http\Requests\ImportRequest;
use App\Http\Requests\MotorPriceIncreaseRequest;
use App\Http\Requests\MotorPriceRequest;
use App\Http\Responses\ImportResponse;
use App\Http\Responses\MotorPriceResponse;
use App\Repositories\MotorPriceRepository;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Throwable;

class MotorPriceController extends Controller
{
    public function __construct(
        protected MotorPriceRepository $repository,
        protected MotorPriceResponse $response,
        protected ImportResponse $importResponse,
        protected PaginateController $paginateController
    ) {}

    public function index(Request $request): JsonResponse
    {
        $status = null;
        if ($request->has('status') && $request->query('status') !== '') {
            $rawStatus = strtolower(trim((string) $request->query('status')));
            if (in_array($rawStatus, ['aktif', '1', 'true'], true)) {
                $status = true;
            } elseif (in_array($rawStatus, ['0', 'false'], true)) {
                $status = false;
            }
        }

        return $this->listByStatus($request, $status, 'Data master harga motor berhasil diambil.');
    }

    public function active(Request $request): JsonResponse
    {
        return $this->listByStatus($request, true, 'Data master harga motor aktif berhasil diambil.');
    }

    public function inactive(Request $request): JsonResponse
    {
        return $this->listByStatus($request, false, 'Data master harga motor tidak aktif berhasil diambil.');
    }

    private function listByStatus(Request $request, ?bool $status, string $message): JsonResponse
    {
        try {
            $request->integer('page', 1);
            $request->integer('per_page', PaginateController::DEFAULT_PER_PAGE);
            $perPage       = $this->paginateController->getPerPage($request);
            $search        = $request->query('search');
            $tahunProduksi = $request->query('tahun_produksi') ? (int) $request->query('tahun_produksi') : null;
            $itemCode      = $request->query('item_code');

            $prices = $this->repository->index($perPage, $search, $tahunProduksi, $itemCode, $status);

            return $this->response->list($prices, $message);
        } catch (Throwable $e) {
            Log::error('Gagal mengambil daftar master harga motor: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function store(MotorPriceRequest $request): JsonResponse
    {
        try {
            $price = $this->repository->create($request->validated());

            return $this->response->success($price->load('motor'), 'Master harga motor berhasil ditambahkan.');
        } catch (RuntimeException $e) {
            return $this->response->validationError([
                'tahun_produksi' => [$e->getMessage()],
            ]);
        } catch (Throwable $e) {
            Log::error('Gagal menambahkan master harga motor: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    /**
     * Ajukan kenaikan harga motor (dicatat di temp.temp_motor_prices status PENDING menunggu approval Owner).
     */
    public function kenaikanHarga(MotorPriceIncreaseRequest $request): JsonResponse
    {
        try {
            $validated = $request->validated();

            /* --- APPLY ALL YEARS (DIKOMEN SEMENTARA) ---
            if ($request->boolean('apply_all_years')) {
                $prices = $this->repository->createForAllActiveYears($validated);

                return $this->response->success(
                    $prices,
                    'Kenaikan harga motor untuk ' . count($prices) . ' tahun produksi berhasil disimpan.'
                );
            }
            --- */

            $temp = $this->repository->requestPriceIncrease($validated, $request->user()?->id);

            return $this->response->success(
                $temp,
                'Pengajuan kenaikan harga motor berhasil dicatat ke temp harga dan menunggu approval Owner.'
            );
        } catch (RuntimeException $e) {
            return $this->response->validationError([
                'tahun_produksi' => [$e->getMessage()],
            ]);
        } catch (Throwable $e) {
            Log::error('Gagal memproses pengajuan kenaikan harga motor: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    /**
     * Ambil daftar pengajuan kenaikan harga di temp.temp_motor_prices.
     */
    public function pengajuanKenaikanHarga(Request $request): JsonResponse
    {
        try {
            $request->integer('page', 1);
            $request->integer('per_page', PaginateController::DEFAULT_PER_PAGE);
            $perPage  = $this->paginateController->getPerPage($request);
            $search   = $request->query('search');
            $status   = $request->query('status');
            $itemCode = $request->query('item_code');

            $items = $this->repository->listPriceIncreaseRequests($perPage, $search, $status, $itemCode);

            return $this->response->list($items, 'Daftar pengajuan kenaikan harga motor berhasil diambil.');
        } catch (Throwable $e) {
            Log::error('Gagal mengambil daftar pengajuan kenaikan harga motor: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    /**
     * Approve pengajuan kenaikan harga oleh Owner (baru mengubah harga di tabel master motor_prices).
     */
    public function approveKenaikanHarga(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'catatan' => ['nullable', 'string', 'max:500'],
        ]);

        try {
            $temp = $this->repository->approvePriceIncrease(
                tempId: $id,
                ownerId: $request->user()?->id,
                catatan: $validated['catatan'] ?? null,
            );

            return $this->response->success($temp, 'Pengajuan kenaikan harga motor disetujui dan harga master berhasil diperbarui.');
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error("Gagal approve pengajuan kenaikan harga ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    /**
     * Tolak pengajuan kenaikan harga oleh Owner (harga di tabel master motor_prices tetap).
     */
    public function rejectKenaikanHarga(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'catatan' => ['nullable', 'string', 'max:500'],
        ]);

        try {
            $temp = $this->repository->rejectPriceIncrease(
                tempId: $id,
                ownerId: $request->user()?->id,
                catatan: $validated['catatan'] ?? null,
            );

            return $this->response->success($temp, 'Pengajuan kenaikan harga motor ditolak.');
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error("Gagal menolak pengajuan kenaikan harga ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function show(int $id): JsonResponse
    {
        try {
            $price = $this->repository->findById($id);

            if (!$price) {
                return $this->response->notFound();
            }

            return $this->response->success($price, 'Data master harga motor berhasil ditemukan.');
        } catch (Throwable $e) {
            Log::error("Gagal mengambil detail master harga motor ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function update(MotorPriceRequest $request, int $id): JsonResponse
    {
        try {
            $price = $this->repository->findById($id);

            if (!$price) {
                return $this->response->notFound();
            }

            $updated = $this->repository->update($price, $request->validated());

            return $this->response->success($updated, 'Master harga motor berhasil diperbarui.');
        } catch (Throwable $e) {
            Log::error("Gagal memperbarui master harga motor ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function status(Request $request, int $id): JsonResponse
    {
        try {
            $price = $this->repository->findById($id);

            if (!$price) {
                return $this->response->notFound();
            }

            $raw = strtolower(trim((string) $request->input('status', '')));
            if (in_array($raw, ['aktif', '1', 'true'], true)) {
                $newStatus = true;
            } elseif (in_array($raw, ['non-aktif', 'nonaktif', '0', 'false'], true)) {
                $newStatus = false;
            } else {
                $currentIsActive = $price->getRawOriginal('status');
                $newStatus = !filter_var($currentIsActive, FILTER_VALIDATE_BOOLEAN);
            }

            $updated = $this->repository->update($price, ['status' => $newStatus]);

            return $this->response->success($updated, 'Status master harga motor berhasil diubah.');
        } catch (Throwable $e) {
            Log::error("Gagal mengubah status master harga motor ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function destroy(int $id): JsonResponse
    {
        try {
            $price = $this->repository->findById($id);

            if (!$price) {
                return $this->response->notFound();
            }

            $this->repository->delete($price);

            return $this->response->deleted();
        } catch (Throwable $e) {
            Log::error("Gagal menghapus master harga motor ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function import(ImportRequest $request): JsonResponse
    {
        try {
            $filePath = $request->file('file')->getRealPath();
            $result   = $this->repository->importFromExcel($filePath);

            if ($result['success'] === 0 && !empty($result['errors'])) {
                return $this->importResponse->formatError($result['errors']);
            }

            return $this->importResponse->success($result, 'Master Harga Motor');
        } catch (Throwable $e) {
            Log::error('Gagal import master harga motor dari Excel: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->importResponse->serverError('Gagal import master harga motor. Silakan coba lagi.');
        }
    }
}
