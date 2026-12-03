<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class MotorUnitImportReportMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $dealerName,
        public string $processedAt,
        public int $totalUnits,
        public ?string $catatan,
        public string $pdfContent,
        public string $pdfFileName
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "[Hayati] Laporan Distribusi Unit Motor - {$this->dealerName}",
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.motor_unit_import_report',
            with: [
                'dealerName'  => $this->dealerName,
                'processedAt' => $this->processedAt,
                'totalUnits'  => $this->totalUnits,
                'catatan'     => $this->catatan,
            ],
        );
    }

    /**
     * @return array<int, \Illuminate\Mail\Mailables\Attachment>
     */
    public function attachments(): array
    {
        if ($this->pdfContent === '') {
            return [];
        }

        return [
            Attachment::fromData(fn () => $this->pdfContent, $this->pdfFileName)
                ->withMime('application/pdf'),
        ];
    }
}
