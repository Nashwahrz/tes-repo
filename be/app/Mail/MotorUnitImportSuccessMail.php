<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class MotorUnitImportSuccessMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $fileName,
        public string $processedAt,
        public int $successCount,
        public string $movedToFolder
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "[Hayati][BERHASIL] Upload Unit Motor - {$this->fileName}",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.motor_unit_import_success',
            with: [
                'fileName'      => $this->fileName,
                'processedAt'   => $this->processedAt,
                'successCount'  => $this->successCount,
                'movedToFolder' => $this->movedToFolder,
            ],
        );
    }
}
