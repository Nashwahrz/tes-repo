<?php

namespace App\Http\Controllers;

use App\Http\Responses\MotorUnitResponse;
use App\Services\DashboardService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Throwable;

class DashboardController extends Controller
{
    public function __construct(
        protected DashboardService $service,
        protected MotorUnitResponse $response,
        protected PaginateController $paginateController
    ) {}

    public function totalTransaksiPenjualan(Request $request): JsonResponse
    {
        return $this->handle(fn () => $this->service->totalTransaksiPenjualan($request->query(), $request->user()), 'Data total transaksi penjualan berhasil diambil.');
    }

    public function totalOmzet(Request $request): JsonResponse
    {
        return $this->handle(fn () => $this->service->totalOmzet($request->query(), $request->user()), 'Data total omzet penjualan berhasil diambil.');
    }

    public function totalDealer(): JsonResponse
    {
        return $this->handle(fn () => $this->service->totalDealer(), 'Data total dealer berhasil diambil.');
    }

    public function totalAkun(Request $request): JsonResponse
    {
        return $this->handle(fn () => $this->service->totalAkun($request->query(), $request->user()), 'Data total akun berhasil diambil.');
    }

    public function totalKonsumen(Request $request): JsonResponse
    {
        return $this->handle(fn () => $this->service->totalKonsumen($request->query(), $request->user()), 'Data total konsumen berhasil diambil.');
    }

    public function diskon(Request $request): JsonResponse
    {
        return $this->handle(fn () => $this->service->diskon($request->query(), $request->user()), 'Data diskon penjualan berhasil diambil.');
    }

    public function totalDistribusiUnit(Request $request): JsonResponse
    {
        return $this->handle(fn () => $this->service->totalDistribusiUnit($request->query(), $request->user()), 'Data total distribusi unit berhasil diambil.');
    }

    public function totalKwitansi(Request $request): JsonResponse
    {
        return $this->handle(fn () => $this->service->totalKwitansi($request->query(), $request->user()), 'Data total nomor kwitansi berhasil diambil.');
    }

    public function totalStatusPenjualan(Request $request): JsonResponse
    {
        return $this->handle(fn () => $this->service->totalStatusPenjualan($request->query(), $request->user()), 'Data total status penjualan berhasil diambil.');
    }

    public function trenPenjualan(Request $request): JsonResponse
    {
        return $this->handle(fn () => $this->service->trenPenjualan($request->query(), $request->user()), 'Data tren penjualan berhasil diambil.');
    }

    public function perbandinganDealer(Request $request): JsonResponse
    {
        return $this->handle(fn () => $this->service->perbandinganDealer($request->query()), 'Data perbandingan penjualan per dealer berhasil diambil.');
    }

    public function topMotor(Request $request): JsonResponse
    {
        return $this->handle(fn () => $this->service->topMotor($request->query(), $request->user()), 'Data top model motor terlaris berhasil diambil.');
    }

    public function breakdownPembayaran(Request $request): JsonResponse
    {
        return $this->handle(fn () => $this->service->breakdownPembayaran($request->query(), $request->user()), 'Data breakdown metode pembayaran berhasil diambil.');
    }

    public function stokMotor(Request $request): JsonResponse
    {
        return $this->handle(fn () => $this->service->stokMotor($request->query(), $request->user()), 'Data stok motor berhasil diambil.');
    }

    public function perubahanHarga(): JsonResponse
    {
        return $this->handle(fn () => $this->service->perubahanHargaPending(), 'Data pengajuan perubahan harga pending berhasil diambil.');
    }

    public function stokMenipis(Request $request): JsonResponse
    {
        return $this->handle(fn () => $this->service->stokMenipis($request->query(), $request->user()), 'Data peringatan stok menipis berhasil diambil.');
    }

    public function fakturMenungguPembayaran(Request $request): JsonResponse
    {
        try {
            $request->integer('page', 1);
            $request->integer('per_page', PaginateController::DEFAULT_PER_PAGE);
            $perPage = $this->paginateController->getPerPage($request);
            $data    = $this->service->fakturMenungguPembayaran($perPage, $request->query(), $request->user());

            return $this->response->list($data, 'Daftar faktur menunggu pembayaran berhasil diambil.');
        } catch (Throwable $e) {
            Log::error('Gagal mengambil daftar faktur menunggu pembayaran dashboard: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    private function handle(callable $callback, string $message): JsonResponse
    {
        try {
            return $this->response->success($callback(), $message);
        } catch (Throwable $e) {
            Log::error('Gagal mengambil data dashboard: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }
}
