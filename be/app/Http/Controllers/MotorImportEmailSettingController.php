<?php

namespace App\Http\Controllers;

use App\Http\Responses\MotorUnitResponse;
use App\Models\MotorImportEmailSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;
use Throwable;

class MotorImportEmailSettingController extends Controller
{
    public function __construct(
        protected MotorUnitResponse $response
    ) {}

    /**
     * Ambil daftar email penerima laporan import unit motor.
     */
    public function index(): JsonResponse
    {
        try {
            $items = MotorImportEmailSetting::query()
                ->orderByDesc('is_active')
                ->orderByDesc('id')
                ->get();

            return $this->response->success($items, 'Daftar email penerima laporan berhasil diambil.');
        } catch (Throwable $e) {
            Log::error('Gagal mengambil pengaturan email laporan: ' . $e->getMessage());
            return $this->response->serverError();
        }
    }

    /**
     * Tambah email penerima laporan import unit motor.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email'     => ['required', 'email:rfc', 'max:255', Rule::unique(MotorImportEmailSetting::class, 'email')],
            'name'      => ['nullable', 'string', 'max:150'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        try {
            $setting = MotorImportEmailSetting::create([
                'email'     => strtolower(trim($validated['email'])),
                'name'      => isset($validated['name']) ? trim($validated['name']) : null,
                'is_active' => $validated['is_active'] ?? true,
            ]);

            return $this->response->success($setting, 'Email penerima laporan berhasil ditambahkan.', 201);
        } catch (Throwable $e) {
            Log::error('Gagal menambah email penerima laporan: ' . $e->getMessage());
            return $this->response->serverError();
        }
    }

    /**
     * Perbarui email penerima laporan import unit motor.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $setting = MotorImportEmailSetting::find($id);
        if (!$setting) {
            return $this->response->notFound('Pengaturan email penerima tidak ditemukan.');
        }

        $validated = $request->validate([
            'email'     => ['required', 'email:rfc', 'max:255', Rule::unique(MotorImportEmailSetting::class, 'email')->ignore($id)],
            'name'      => ['nullable', 'string', 'max:150'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        try {
            $setting->update([
                'email'     => strtolower(trim($validated['email'])),
                'name'      => isset($validated['name']) ? trim($validated['name']) : null,
                'is_active' => $validated['is_active'] ?? $setting->is_active,
            ]);

            return $this->response->success($setting, 'Email penerima laporan berhasil diperbarui.');
        } catch (Throwable $e) {
            Log::error("Gagal memperbarui email penerima ID {$id}: " . $e->getMessage());
            return $this->response->serverError();
        }
    }

    /**
     * Aktifkan atau nonaktifkan email penerima laporan.
     */
    public function toggle(int $id): JsonResponse
    {
        $setting = MotorImportEmailSetting::find($id);
        if (!$setting) {
            return $this->response->notFound('Pengaturan email penerima tidak ditemukan.');
        }

        try {
            $setting->update(['is_active' => !$setting->is_active]);

            return $this->response->success($setting, 'Status email penerima berhasil diubah.');
        } catch (Throwable $e) {
            Log::error("Gagal mengubah status email penerima ID {$id}: " . $e->getMessage());
            return $this->response->serverError();
        }
    }

    /**
     * Hapus email penerima laporan.
     */
    public function destroy(int $id): JsonResponse
    {
        $setting = MotorImportEmailSetting::find($id);
        if (!$setting) {
            return $this->response->notFound('Pengaturan email penerima tidak ditemukan.');
        }

        try {
            $setting->delete();
            return $this->response->success(null, 'Email penerima laporan berhasil dihapus.');
        } catch (Throwable $e) {
            Log::error("Gagal menghapus email penerima ID {$id}: " . $e->getMessage());
            return $this->response->serverError();
        }
    }
}
