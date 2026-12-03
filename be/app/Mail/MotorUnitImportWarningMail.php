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
        public string $movedToFolder
    ) {}

    public function envelope(): Envelope
    {
        $prefix = $this->successCount === 0 ? 'GAGAL TOTAL' : 'SEBAGIAN GAGAL';

        return new Envelope(
            subject: "[Hayati][PERINGATAN {$prefix}] Upload Unit Motor - {$this->fileName}",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.motor_unit_import_warning',
            with: [
                'fileName'      => $this->fileName,
                'processedAt'   => $this->processedAt,
                'successCount'  => $this->successCount,
                'failedCount'   => $this->failedCount,
                'errors'        => $this->errors,
                'movedToFolder' => $this->movedToFolder,
            ],
        );
    }
}
