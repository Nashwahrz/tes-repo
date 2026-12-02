<?php

namespace App\Console\Commands;

use App\Services\MotorUnitService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Throwable;

class ProcessMotorUnitInbox extends Command
{
    protected $signature = 'motor-units:process-inbox';

    protected $description = 'Proses file .sl / .xlsx / .xls di folder inbox unit motor ke database (dealer_id masih null menunggu distribusi tujuan).';

    public function handle(MotorUnitService $motorUnitService): int
    {
        $inboxDir     = storage_path('app/private/motor-units/inbox');
        $processedDir = storage_path('app/private/motor-units/processed');
        $failedDir    = storage_path('app/private/motor-units/failed');

        File::ensureDirectoryExists($inboxDir);
        File::ensureDirectoryExists($processedDir);
        File::ensureDirectoryExists($failedDir);

        $files = collect(File::files($inboxDir))
            ->filter(function ($file) {
                $ext = strtolower($file->getExtension());
                return in_array($ext, ['sl', 'xlsx', 'xls'], true);
            })
            ->sortBy(fn ($file) => $file->getMTime())
            ->values();

        if ($files->isEmpty()) {
            $this->info('Tidak ada file di inbox motor-units.');
            return self::SUCCESS;
        }

        foreach ($files as $file) {
            $filePath = $file->getRealPath();
            $fileName = $file->getFilename();
            $ext      = strtolower($file->getExtension());
            $stamp    = now()->format('Ymd_His');

            $this->info("Memproses file: {$fileName}");

            $result = [
                'success'  => 0,
                'failed'   => 0,
                'errors'   => [],
                'imported' => [],
            ];

            try {
                if ($ext === 'sl') {
                    $result = $motorUnitService->importFromSl($filePath, null, null);
                } else {
                    $result = $motorUnitService->importFromExcel($filePath, null);
                }
            } catch (Throwable $e) {
                $result['failed']   = 1;
                $result['errors'][] = 'Gagal membaca/memproses file: ' . $e->getMessage();
                Log::error("Scheduler motor-units:process-inbox error pada {$fileName}: " . $e->getMessage(), [
                    'trace' => $e->getTraceAsString(),
                ]);
            }

            $success = (int) ($result['success'] ?? 0);
            $failed  = (int) ($result['failed'] ?? 0);

            $targetDir  = ($success === 0 && $failed > 0) ? $failedDir : $processedDir;
            $targetPath = $targetDir . DIRECTORY_SEPARATOR . "{$stamp}_{$fileName}";
            File::move($filePath, $targetPath);

            $this->info("Selesai: {$fileName} (berhasil={$success}, gagal={$failed}) -> dipindah ke " . basename($targetDir));
        }

        return self::SUCCESS;
    }
}
