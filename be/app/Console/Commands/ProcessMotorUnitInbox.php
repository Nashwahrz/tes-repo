<?php

namespace App\Console\Commands;

use App\Mail\MotorUnitImportSuccessMail;
use App\Mail\MotorUnitImportWarningMail;
use App\Models\MotorImportEmailSetting;
use App\Models\ShippingList;
use App\Services\MotorUnitService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

class ProcessMotorUnitInbox extends Command
{
    protected $signature = 'motor-units:process-inbox';

    protected $description = 'Proses file .sl / .xlsx / .xls di folder inbox unit motor ke database (kirim email peringatan jika ada data gagal).';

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

        $recipients = MotorImportEmailSetting::query()
            ->active()
            ->pluck('email')
            ->filter()
            ->values()
            ->all();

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

            $success    = (int) ($result['success'] ?? 0);
            $failed     = (int) ($result['failed'] ?? 0);
            $totalRows  = (int) ($result['total'] ?? ($success + $failed));
            $errors     = $result['errors'] ?? [];
            $hasFailure = $failed > 0 || !empty($errors);
            $targetDir  = $hasFailure ? $failedDir : $processedDir;
            $folderName = basename($targetDir);
            $targetPath = $targetDir . DIRECTORY_SEPARATOR . "{$stamp}_{$fileName}";

            $shippingStatus = $hasFailure ? ShippingList::STATUS_FAILED : ShippingList::STATUS_PROCESSED;

            $shippingList = ShippingList::query()
                ->where('file_name', $fileName)
                ->latest('id')
                ->first();

            if ($shippingList) {
                $shippingList->update([
                    'total_rows'    => $totalRows,
                    'success_count' => $success,
                    'failed_count'  => $failed,
                    'status'        => $shippingStatus,
                    'errors'        => !empty($errors) ? $errors : null,
                    'processed_at'  => now(),
                ]);
            } else {
                ShippingList::create([
                    'file_name'      => $fileName,
                    'original_name'  => $fileName,
                    'file_extension' => $ext,
                    'file_size'      => is_file($filePath) ? filesize($filePath) : null,
                    'file_hash'      => is_file($filePath) ? (hash_file('sha256', $filePath) ?: null) : null,
                    'total_rows'     => $totalRows,
                    'success_count'  => $success,
                    'failed_count'   => $failed,
                    'status'         => $shippingStatus,
                    'errors'         => !empty($errors) ? $errors : null,
                    'processed_at'   => now(),
                ]);
            }

            File::move($filePath, $targetPath);

            if ($hasFailure && !empty($recipients)) {
                try {
                    Mail::to($recipients)->send(new MotorUnitImportWarningMail(
                        fileName: $fileName,
                        processedAt: now()->format('d/m/Y H:i:s'),
                        successCount: $success,
                        failedCount: $failed,
                        errors: $errors,
                        movedToFolder: $folderName,
                        totalRows: $totalRows,
                    ));
                    $this->warn("Peringatan gagal upload dikirim ke: " . implode(', ', $recipients));
                } catch (Throwable $mailException) {
                    Log::error("Gagal mengirim email peringatan import {$fileName}: " . $mailException->getMessage());
                    $this->warn("Gagal mengirim email peringatan: " . $mailException->getMessage());
                }
            } elseif ($success > 0 && !empty($recipients)) {
                try {
                    Mail::to($recipients)->send(new MotorUnitImportSuccessMail(
                        fileName: $fileName,
                        processedAt: now()->format('d/m/Y H:i:s'),
                        successCount: $success,
                        movedToFolder: $folderName,
                    ));
                    $this->info("Notifikasi berhasil upload dikirim ke: " . implode(', ', $recipients));
                } catch (Throwable $mailException) {
                    Log::error("Gagal mengirim email notifikasi berhasil import {$fileName}: " . $mailException->getMessage());
                    $this->warn("Gagal mengirim email notifikasi berhasil: " . $mailException->getMessage());
                }
            }

            $this->info("Selesai: {$fileName} (berhasil={$success}, gagal={$failed}) -> dipindah ke {$folderName}");
        }

        return self::SUCCESS;
    }
}
