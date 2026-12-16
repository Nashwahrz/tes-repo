<?php

namespace App\Http\Controllers;

use App\Http\Requests\GenerateKwitansiNumberRequest;
use App\Http\Responses\MotorUnitResponse;
use App\Services\KwitansiNumberService;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Throwable;

class KwitansiNumberController extends Controller
{
    public function __construct(
        protected KwitansiNumberService $service,
        protected MotorUnitResponse $response,
        protected PaginateController $paginateController
    ) {}

    public function index(Request $request): JsonResponse
    {
        try {
            $request->integer('page', 1);
            $request->integer('per_page', PaginateController::DEFAULT_PER_PAGE);
            $perPage  = $this->paginateController->getPerPage($request);
            $dealerId = $request->filled('fk_dealer') ? $request->integer('fk_dealer') : null;
            $status   = $request->query('status');
            $search   = $request->query('search');

            $data = $this->service->paginate($perPage, $request->user(), $dealerId, $status, $search);

            return $this->response->list($data, 'Daftar master nomor kwitansi berhasil diambil.');
        } catch (Throwable $e) {
            Log::error('Gagal mengambil daftar master nomor kwitansi: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function summary(Request $request): JsonResponse
    {
        try {
            $dealerId = $request->filled('fk_dealer') ? $request->integer('fk_dealer') : null;
            $data     = $this->service->summary($request->user(), $dealerId);

            return $this->response->success($data, 'Ringkasan stok nomor kwitansi berhasil diambil.');
        } catch (Throwable $e) {
            Log::error('Gagal mengambil ringkasan nomor kwitansi: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function generate(GenerateKwitansiNumberRequest $request): JsonResponse
    {
        try {
            $result = $this->service->generate($request->validated(), $request->user());

            return $this->response->success($result, 'Nomor kwitansi berhasil di-generate.');
        } catch (QueryException $e) {
            Log::error('Database error saat generate nomor kwitansi: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        } catch (RuntimeException $e) {
            return $this->response->error($e->getMessage(), 422);
        } catch (Throwable $e) {
            Log::error('Gagal generate nomor kwitansi: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }
}
