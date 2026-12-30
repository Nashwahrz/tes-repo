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
            $search    = $request->query('search');
            $status    = $request->query('status');
            $statusAdh = $request->query('status_adh');

            $items = $this->service->paginate($perPage, $request->user(), $search, $status, $statusAdh);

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

    public function approve(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'catatan' => ['nullable', 'string', 'max:1000'],
        ]);

        try {
            $penjualan = $this->service->approve($id, $request->user(), $validated['catatan'] ?? null);

            return $this->response->success($penjualan, 'Transaksi penjualan berhasil disetujui oleh Kacab.');
        } catch (QueryException $e) {
            Log::error("Database error saat menyetujui penjualan ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error("Gagal menyetujui penjualan ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function revise(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'catatan' => ['required', 'string', 'max:1000'],
        ], [
            'catatan.required' => 'Catatan revisi wajib diisi.',
        ]);

        try {
            $penjualan = $this->service->revise($id, $request->user(), $validated['catatan']);

            return $this->response->success($penjualan, 'Transaksi penjualan dikembalikan ke ME untuk direvisi.');
        } catch (QueryException $e) {
            Log::error("Database error saat merevisi penjualan ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error("Gagal merevisi penjualan ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function update(StorePenjualanRequest $request, int $id): JsonResponse
    {
        try {
            $penjualan = $this->service->resubmit($id, $request->validated(), $request->user());

            return $this->response->success($penjualan, 'Data penjualan berhasil diperbaiki dan diajukan ulang ke Kacab.');
        } catch (QueryException $e) {
            Log::error("Database error saat memperbarui penjualan ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error("Gagal memperbarui penjualan ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function verifikasiAdh(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'catatan_adh' => ['nullable', 'string', 'max:1000'],
        ]);

        try {
            $penjualan = $this->service->verifikasiAdh($id, $request->user(), $validated['catatan_adh'] ?? null);

            return $this->response->success($penjualan, 'Penjualan berhasil diverifikasi oleh ADH.');
        } catch (QueryException $e) {
            Log::error("Database error saat verifikasi ADH penjualan ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error("Gagal verifikasi ADH penjualan ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function complete(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'catatan' => ['nullable', 'string', 'max:1000'],
        ]);

        try {
            $penjualan = $this->service->complete($id, $request->user(), $validated['catatan'] ?? null);

            return $this->response->success($penjualan, 'Transaksi penjualan berhasil diselesaikan dan unit berstatus SOLD.');
        } catch (QueryException $e) {
            Log::error("Database error saat menyelesaikan penjualan ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error("Gagal menyelesaikan penjualan ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function cancel(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'alasan_batal' => ['required', 'string', 'max:1000'],
        ], [
            'alasan_batal.required' => 'Alasan pembatalan wajib diisi.',
        ]);

        try {
            $penjualan = $this->service->cancel($id, $request->user(), $validated['alasan_batal']);

            return $this->response->success($penjualan, 'Transaksi penjualan berhasil dibatalkan dan unit kembali AVAILABLE.');
        } catch (QueryException $e) {
            Log::error("Database error saat membatalkan penjualan ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error("Gagal membatalkan penjualan ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function takeUnit(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'catatan' => ['nullable', 'string', 'max:1000'],
        ]);

        try {
            $penjualan = $this->service->takeUnit($id, $request->user(), $validated['catatan'] ?? null);

            return $this->response->success($penjualan, 'Unit berhasil diambil (SOLD) dan nomor faktur telah diterbitkan.');
        } catch (QueryException $e) {
            Log::error("Database error saat take unit penjualan ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error("Gagal take unit penjualan ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function fakturPdf(Request $request, int $id)
    {
        try {
            $penjualan = $this->service->findById($id, $request->user());
            if (! $penjualan) {
                return $this->response->notFound('Data transaksi penjualan tidak ditemukan.');
            }

            if (empty($penjualan->no_faktur)) {
                return $this->response->error('Faktur belum terbit. Silakan lakukan take unit terlebih dahulu.', 422);
            }

            $pdfContent = \Barryvdh\DomPDF\Facade\Pdf::loadView('pdf.penjualan_faktur', [
                'penjualan' => $penjualan,
            ])->setPaper('a4', 'portrait')->output();

            $safeFaktur = preg_replace('/[^A-Za-z0-9._-]/', '_', $penjualan->no_faktur);
            $fileName   = "Faktur_Penjualan_{$safeFaktur}.pdf";

            return response($pdfContent, 200, [
                'Content-Type'        => 'application/pdf',
                'Content-Disposition' => "attachment; filename=\"{$fileName}\"",
                'Cache-Control'       => 'max-age=0',
            ]);
        } catch (Throwable $e) {
            Log::error("Gagal membuat PDF faktur penjualan ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError('Gagal membuat PDF faktur penjualan.');
        }
    }

    public function laporanAdhPdf(Request $request, int $id)
    {
        try {
            $penjualan = $this->service->findById($id, $request->user());
            if (! $penjualan) {
                return $this->response->notFound('Data transaksi penjualan tidak ditemukan.');
            }

            if ($penjualan->status_adh !== \App\Models\Penjualan::STATUS_ADH_TERVERIFIKASI) {
                return $this->response->error(
                    'Laporan penyelesaian penjualan belum tersedia. Transaksi harus diverifikasi oleh ADH terlebih dahulu.',
                    422
                );
            }

            $pdfContent = \Barryvdh\DomPDF\Facade\Pdf::loadView('pdf.penjualan_laporan_adh', [
                'penjualan' => $penjualan,
            ])->setPaper('a4', 'portrait')->output();

            $safeSpk  = preg_replace('/[^A-Za-z0-9._-]/', '_', $penjualan->no_spk);
            $fileName = "Laporan_Penyelesaian_Penjualan_{$safeSpk}.pdf";

            return response($pdfContent, 200, [
                'Content-Type'        => 'application/pdf',
                'Content-Disposition' => "attachment; filename=\"{$fileName}\"",
                'Cache-Control'       => 'max-age=0',
            ]);
        } catch (Throwable $e) {
            Log::error("Gagal membuat PDF laporan verifikasi ADH penjualan ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError('Gagal membuat PDF laporan verifikasi ADH.');
        }
    }

    public function logs(Request $request): JsonResponse
    {
        try {
            $request->integer('page', 1);
            $request->integer('per_page', PaginateController::DEFAULT_PER_PAGE);
            $perPage = $this->paginateController->getPerPage($request);
            $search  = $request->query('search');
            $aksi    = $request->query('aksi');

            $logs = $this->service->paginateLogs($perPage, $request->user(), null, $search, $aksi);

            return $this->response->list($logs, 'Log aktivitas penjualan berhasil diambil.');
        } catch (Throwable $e) {
            Log::error('Gagal mengambil log aktivitas penjualan: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function penjualanLogs(Request $request, int $id): JsonResponse
    {
        try {
            $penjualan = $this->service->findById($id, $request->user());
            if (! $penjualan) {
                return $this->response->notFound('Data transaksi penjualan tidak ditemukan.');
            }

            $request->integer('page', 1);
            $request->integer('per_page', PaginateController::DEFAULT_PER_PAGE);
            $perPage = $this->paginateController->getPerPage($request);
            $search  = $request->query('search');
            $aksi    = $request->query('aksi');

            $logs = $this->service->paginateLogs($perPage, $request->user(), $id, $search, $aksi);

            return $this->response->list($logs, 'Log aktivitas transaksi penjualan berhasil diambil.');
        } catch (Throwable $e) {
            Log::error("Gagal mengambil log penjualan ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }
}
