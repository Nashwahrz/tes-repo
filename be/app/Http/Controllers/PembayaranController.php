<?php

namespace App\Http\Controllers;

use App\Http\Requests\StorePembayaranRequest;
use App\Http\Responses\MotorUnitResponse;
use App\Services\PembayaranService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Throwable;

class PembayaranController extends Controller
{
    public function __construct(
        protected PembayaranService $service,
        protected MotorUnitResponse $response,
        protected PaginateController $paginateController
    ) {}

    public function index(Request $request): JsonResponse
    {
        try {
            $request->integer('page', 1);
            $request->integer('per_page', PaginateController::DEFAULT_PER_PAGE);
            $perPage = $this->paginateController->getPerPage($request);
            $search  = $request->query('search');
            $metode  = $request->query('metode_pembayaran');

            $data = $this->service->paginate($perPage, $request->user(), $search, $metode);

            return $this->response->list($data, 'Daftar pembayaran kasir berhasil diambil.');
        } catch (Throwable $e) {
            Log::error('Gagal mengambil daftar pembayaran: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function show(Request $request, int $id): JsonResponse
    {
        try {
            $pembayaran = $this->service->findById($id, $request->user());
            if (! $pembayaran) {
                return $this->response->notFound('Data pembayaran tidak ditemukan.');
            }

            return $this->response->success($pembayaran, 'Detail pembayaran berhasil diambil.');
        } catch (Throwable $e) {
            Log::error("Gagal mengambil detail pembayaran ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function cekFaktur(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'no_faktur' => ['required', 'string', 'max:60'],
        ], [
            'no_faktur.required' => 'Nomor faktur wajib diisi.',
        ]);

        try {
            $data = $this->service->cekFaktur($validated['no_faktur'], $request->user());

            return $this->response->success($data, 'Data tagihan faktur berhasil diambil.');
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error('Gagal cek tagihan faktur: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function storeByFaktur(StorePembayaranRequest $request): JsonResponse
    {
        try {
            $validated = $request->validated();

            if ($request->hasFile('bukti_transfer')) {
                $validated['bukti_transfer'] = $request->file('bukti_transfer')->store('bukti-transfer', 'public');
            }

            $pembayaran = $this->service->payByFaktur($validated, $request->user());

            return $this->response->success($pembayaran, 'Pembayaran berhasil diproses dan penjualan selesai.');
        } catch (QueryException $e) {
            Log::error('Database error saat memproses pembayaran faktur: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error('Gagal memproses pembayaran faktur: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function store(StorePembayaranRequest $request, int $id): JsonResponse
    {
        try {
            $validated = $request->validated();

            if ($request->hasFile('bukti_transfer')) {
                $validated['bukti_transfer'] = $request->file('bukti_transfer')->store('bukti-transfer', 'public');
            }

            $pembayaran = $this->service->pay($id, $validated, $request->user());

            return $this->response->success($pembayaran, 'Pembayaran berhasil diproses dan penjualan selesai.');
        } catch (QueryException $e) {
            Log::error("Database error saat memproses pembayaran penjualan ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error("Gagal memproses pembayaran penjualan ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function kwitansiPdf(Request $request, int $id)
    {
        return $this->renderKwitansiPdf($this->service->findById($id, $request->user()), "ID {$id}");
    }

    public function kwitansiByPenjualanPdf(Request $request, int $id)
    {
        return $this->renderKwitansiPdf($this->service->findByPenjualanId($id, $request->user()), "penjualan ID {$id}");
    }

    private function renderKwitansiPdf(?\App\Models\Pembayaran $pembayaran, string $label)
    {
        try {
            if (! $pembayaran) {
                return $this->response->notFound('Data pembayaran belum tersedia.');
            }

            $pdfContent = Pdf::loadView('pdf.pembayaran_kwitansi', [
                'pembayaran' => $pembayaran,
            ])->setPaper('a4', 'portrait')->output();

            $safeKwitansi = preg_replace('/[^A-Za-z0-9._-]/', '_', $pembayaran->no_kwitansi);
            $fileName     = "Kwitansi_{$safeKwitansi}.pdf";

            return response($pdfContent, 200, [
                'Content-Type'        => 'application/pdf',
                'Content-Disposition' => "attachment; filename=\"{$fileName}\"",
                'Cache-Control'       => 'max-age=0',
            ]);
        } catch (Throwable $e) {
            Log::error("Gagal membuat PDF kwitansi {$label}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError('Gagal membuat PDF kwitansi pembayaran.');
        }
    }
}
