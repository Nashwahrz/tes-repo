<?php

namespace App\Http\Controllers;

use App\Http\Responses\MotorUnitResponse;
use App\Repositories\MotorStockRepository;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Throwable;

class MotorStockController extends Controller
{
    public function __construct(
        protected MotorStockRepository $repository,
        protected MotorUnitResponse $response,
        protected PaginateController $paginateController
    ) {}

    public function index(Request $request): JsonResponse
    {
        try {
            $request->integer('page', 1);
            $request->integer('per_page', PaginateController::DEFAULT_PER_PAGE);
            $perPage    = $this->paginateController->getPerPage($request);
            $search     = $request->query('search');
            $dealerId   = $request->query('dealer_id') ? (int) $request->query('dealer_id') : null;
            $itemCode   = $request->query('item_code');
            $month      = $request->query('month') ?: $request->query('bulan');
            $statusStok = $request->query('status_stok');

            $result = $this->repository->indexWithSummary($perPage, $search, $dealerId, $itemCode, $month, $statusStok);

            return response()->json([
                'success' => true,
                'message' => 'Data stok motor berhasil diambil.',
                'summary' => $result['summary'],
                'data'    => $result['stocks'],
            ], 200);
        } catch (Throwable $e) {
            Log::error('Gagal mengambil data stok motor: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function show(int $id, Request $request): JsonResponse
    {
        try {
            $month = $request->query('month') ?: $request->query('bulan');
            $stock = $this->repository->findById($id, withUnits: true, month: $month);

            if (!$stock) {
                return $this->response->notFound('Data stok motor tidak ditemukan.');
            }

            return $this->response->success($stock, 'Detail stok motor berhasil ditemukan.');
        } catch (Throwable $e) {
            Log::error("Gagal mengambil detail stok motor ID {$id}: " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }
}
