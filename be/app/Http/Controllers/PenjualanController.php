<?php

namespace App\Http\Controllers;

use App\Enums\RoleEnum;
use App\Enums\StatusKonsumen;
use App\Http\Requests\CheckNikRequest;
use App\Http\Requests\StorePenjualanRequest;
use App\Http\Responses\KonsumenResponse;
use App\Http\Responses\MotorUnitResponse;
use App\Models\TempKonsumen;
use App\Repositories\KonsumenRepository;
use App\Services\PenjualanService;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Throwable;

class PenjualanController extends Controller
{
    public function __construct(
        protected PenjualanService $service,
        protected MotorUnitResponse $response,
        protected PaginateController $paginateController,
        protected KonsumenRepository $konsumenRepository,
        protected KonsumenResponse $konsumenResponse
    ) {}

    public function konsumens(Request $request): JsonResponse
    {
        try {
            $request->integer('page', 1);
            $request->integer('per_page', PaginateController::DEFAULT_PER_PAGE);
            $perPage  = $this->paginateController->getPerPage($request);
            $search   = $request->query('search');
            $user     = $request->user();
            $roleName = $user->relationLoaded('role')
                ? $user->role?->role_name
                : $user->role()->value('role_name');

            $userId   = $roleName === RoleEnum::Me->value ? $user->id : null;
            $dealerId = $roleName !== RoleEnum::SuperAdmin->value ? $user->fk_dealer : null;

            $items = $this->konsumenRepository->paginateApproved($perPage, $search, $userId, $dealerId);

            return $this->response->list($items, 'Daftar konsumen terverifikasi berhasil diambil.');
        } catch (Throwable $e) {
            Log::error('Gagal mengambil daftar konsumen penjualan: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function checkNik(CheckNikRequest $request): JsonResponse
    {
        try {
            $keyword   = $request->validated('nik');
            $konsumens = $this->konsumenRepository->searchByNik($keyword);

            if ($konsumens->isEmpty()) {
                $pendingTemp = TempKonsumen::query()
                    ->where(function ($q) use ($keyword) {
                        $q->where('nik', 'ILIKE', "%{$keyword}%")
                            ->orWhere('konsumen_name', 'ILIKE', "%{$keyword}%");
                    })
                    ->whereIn('status', [
                        StatusKonsumen::Pending->value,
                        StatusKonsumen::Revisi->value,
                        StatusKonsumen::Ditolak->value,
                    ])
                    ->latest('id')
                    ->first();

                if ($pendingTemp) {
                    $statusLabel = $pendingTemp->status?->value ?? (string) $pendingTemp->status;
                    return $this->response->error(
                        "Data konsumen belum di-ACC (status: {$statusLabel}), sehingga belum dapat diambil untuk penjualan.",
                        422
                    );
                }
            }

            return $this->konsumenResponse->searchResult($konsumens, $keyword);
        } catch (Throwable $e) {
            Log::error('Gagal cek NIK konsumen penjualan: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function showKonsumen(int $id): JsonResponse
    {
        try {
            $konsumen = $this->konsumenRepository->findById($id);

            if (! $konsumen) {
                $pendingTemp = TempKonsumen::find($id);
                if ($pendingTemp && $pendingTemp->status !== StatusKonsumen::Diterima) {
                    $statusLabel = $pendingTemp->status?->value ?? (string) $pendingTemp->status;
                    return $this->response->error(
                        "Data konsumen belum di-ACC (status: {$statusLabel}), sehingga belum dapat diambil untuk penjualan.",
                        422
                    );
                }

                return $this->response->notFound('Data konsumen tidak ditemukan.');
            }

            return $this->response->success($konsumen, 'Detail konsumen berhasil ditemukan.');
        } catch (Throwable $e) {
            Log::error("Gagal mengambil detail konsumen penjualan ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function index(Request $request): JsonResponse
    {
        try {
            $request->integer('page', 1);
            $request->integer('per_page', PaginateController::DEFAULT_PER_PAGE);
            $perPage = $this->paginateController->getPerPage($request);
            $search  = $request->query('search');
            $status  = $request->query('status');

            $items = $this->service->paginate($perPage, $request->user(), $search, $status);

            return $this->response->list($items, 'Daftar transaksi penjualan berhasil diambil.');
        } catch (Throwable $e) {
            Log::error('Gagal mengambil daftar penjualan: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function show(Request $request, int $id): JsonResponse
    {
        try {
            $penjualan = $this->service->findById($id, $request->user());
            if (! $penjualan) {
                return $this->response->notFound('Data transaksi penjualan tidak ditemukan.');
            }

            return $this->response->success($penjualan, 'Detail transaksi penjualan berhasil ditemukan.');
        } catch (Throwable $e) {
            Log::error("Gagal mengambil detail penjualan ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function store(StorePenjualanRequest $request): JsonResponse
    {
        try {
            $penjualan = $this->service->create($request->validated(), $request->user());

            return $this->response->success($penjualan, 'Transaksi penjualan berhasil dibuat.');
        } catch (QueryException $e) {
            Log::error('Database error saat membuat transaksi penjualan: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error('Gagal membuat transaksi penjualan: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }
}
