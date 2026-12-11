<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class MotorUnitImportWarningMail extends Mailable
{
    use Queueable, SerializesModels;

    /**
     * @param  array<int, string>  $errors
     */
    public function __construct(
        public string $fileName,
        public string $processedAt,
        public int $successCount,
        public int $failedCount,
        public array $errors,
        public string $movedToFolder,
        public int $totalRows = 0
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "[Hayati][DITOLAK] Upload Unit Motor - {$this->fileName}",
        );
    }

    public function content(): Content
    {
        $totalRows = $this->totalRows > 0 ? $this->totalRows : ($this->successCount + $this->failedCount);

        return new Content(
            view: 'emails.motor_unit_import_warning',
            with: [
                'fileName'      => $this->fileName,
                'processedAt'   => $this->processedAt,
                'totalRows'     => $totalRows,
                'successCount'  => $this->successCount,
                'failedCount'   => $this->failedCount,
                'errors'        => $this->errors,
                'movedToFolder' => $this->movedToFolder,
            ],
        );
    }
}
