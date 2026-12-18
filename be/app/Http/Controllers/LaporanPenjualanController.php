<?php

namespace App\Http\Controllers;

use App\Http\Responses\MotorUnitResponse;
use App\Services\LaporanPenjualanService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Throwable;

class LaporanPenjualanController extends Controller
{
    public function __construct(
        protected LaporanPenjualanService $service,
        protected MotorUnitResponse $response,
        protected PaginateController $paginateController
    ) {}

    public function index(Request $request): JsonResponse
    {
        try {
            $request->integer('page', 1);
            $request->integer('per_page', PaginateController::DEFAULT_PER_PAGE);
            $perPage = $this->paginateController->getPerPage($request);
            $filters = $this->extractFilters($request);

            $report = $this->service->getReport($perPage, $filters, $request->user());

            return $this->response->success($report, 'Laporan penjualan berhasil diambil.');
        } catch (Throwable $e) {
            Log::error('Gagal mengambil laporan penjualan: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError();
        }
    }

    public function exportPdf(Request $request)
    {
        try {
            $filters = $this->extractFilters($request);
            $data    = $this->service->getExportData($filters, $request->user());

            $pdfContent = Pdf::loadView('pdf.laporan_penjualan', [
                'summary' => $data['summary'],
                'rows'    => $data['rows'],
                'filters' => $filters,
                'user'    => $request->user(),
            ])->setPaper('a4', 'landscape')->output();

            $fileName = 'Laporan_Penjualan_' . now()->format('Ymd_His') . '.pdf';

            return response($pdfContent, 200, [
                'Content-Type'        => 'application/pdf',
                'Content-Disposition' => "attachment; filename=\"{$fileName}\"",
                'Cache-Control'       => 'max-age=0',
            ]);
        } catch (Throwable $e) {
            Log::error('Gagal export PDF laporan penjualan: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError('Gagal membuat PDF laporan penjualan.');
        }
    }

    public function exportExcel(Request $request)
    {
        try {
            $filters = $this->extractFilters($request);
            $data    = $this->service->getExportData($filters, $request->user());

            $spreadsheet = new Spreadsheet();
            $sheet       = $spreadsheet->getActiveSheet();
            $sheet->setTitle('Laporan Penjualan');

            $sheet->setCellValue('A1', 'LAPORAN PENJUALAN UNIT MOTOR');
            $sheet->mergeCells('A1:N1');
            $sheet->getStyle('A1')->getFont()->setBold(true)->setSize(14);
            $sheet->getStyle('A1')->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

            $periodeText = (! empty($filters['tanggal_dari']) || ! empty($filters['tanggal_sampai']))
                ? 'Periode: ' . ($filters['tanggal_dari'] ?? '-') . ' s/d ' . ($filters['tanggal_sampai'] ?? '-')
                : 'Periode: Semua Tanggal';
            $sheet->setCellValue('A2', $periodeText . ' | Dicetak: ' . now()->format('d/m/Y H:i'));
            $sheet->mergeCells('A2:N2');
            $sheet->getStyle('A2')->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

            $headers = [
                'No',
                'Tanggal',
                'Dealer',
                'No. SPK',
                'No. Faktur',
                'No. Kwitansi',
                'Pembeli',
                'Unit Motor',
                'No. Rangka / Mesin',
                'Harga OTR',
                'Diskon',
                'Total Bayar',
                'Metode Bayar',
                'Status / Verifikasi ADH',
            ];

            $headerRow = 4;
            foreach ($headers as $idx => $title) {
                $col = \PhpOffice\PhpSpreadsheet\Cell\Coordinate::stringFromColumnIndex($idx + 1);
                $sheet->setCellValue("{$col}{$headerRow}", $title);
            }

            $sheet->getStyle("A{$headerRow}:N{$headerRow}")->applyFromArray([
                'font'      => ['bold' => true],
                'alignment' => ['horizontal' => Alignment::HORIZONTAL_CENTER, 'vertical' => Alignment::VERTICAL_CENTER],
                'fill'      => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'E5E5E5']],
                'borders'   => ['allBorders' => ['borderStyle' => Border::BORDER_THIN]],
            ]);

            $rowNum = 5;
            foreach ($data['rows'] as $i => $item) {
                $motorName = $item->motorUnit?->motor?->market_name ?? $item->motorUnit?->motor?->type_description ?? '-';
                $rangkaMesin = ($item->motorUnit?->nomor_rangka ?? '-') . ' / ' . ($item->motorUnit?->nomor_mesin ?? '-');

                $sheet->setCellValue("A{$rowNum}", $i + 1);
                $sheet->setCellValue("B{$rowNum}", $item->tanggal_penjualan?->format('d/m/Y H:i') ?? '-');
                $sheet->setCellValue("C{$rowNum}", $item->dealer?->dealer_name ?? '-');
                $sheet->setCellValue("D{$rowNum}", $item->no_spk);
                $sheet->setCellValue("E{$rowNum}", $item->no_faktur ?? '-');
                $sheet->setCellValue("F{$rowNum}", $item->pembayaran?->no_kwitansi ?? '-');
                $sheet->setCellValue("G{$rowNum}", $item->pembeli?->konsumen_name ?? '-');
                $sheet->setCellValue("H{$rowNum}", $motorName);
                $sheet->setCellValue("I{$rowNum}", $rangkaMesin);
                $sheet->setCellValue("J{$rowNum}", (float) $item->harga_otr);
                $sheet->setCellValue("K{$rowNum}", (float) $item->diskon);
                $sheet->setCellValue("L{$rowNum}", (float) $item->total_bayar);
                $sheet->setCellValue("M{$rowNum}", $item->pembayaran?->metode_pembayaran ?? '-');
                $sheet->setCellValue("N{$rowNum}", "{$item->status} / {$item->status_adh}");

                $sheet->getStyle("J{$rowNum}:L{$rowNum}")->getNumberFormat()->setFormatCode('#,##0');
                $sheet->getStyle("A{$rowNum}:N{$rowNum}")->getBorders()->getAllBorders()->setBorderStyle(Border::BORDER_THIN);
                $rowNum++;
            }

            // Ringkasan Total Omset di baris akhir
            $summary = $data['summary'];
            $sheet->setCellValue("I{$rowNum}", 'TOTAL OMSET (SELESAI)');
            $sheet->setCellValue("J{$rowNum}", $summary['total_harga_otr']);
            $sheet->setCellValue("K{$rowNum}", $summary['total_diskon']);
            $sheet->setCellValue("L{$rowNum}", $summary['total_omset']);
            $sheet->getStyle("I{$rowNum}:L{$rowNum}")->getFont()->setBold(true);
            $sheet->getStyle("J{$rowNum}:L{$rowNum}")->getNumberFormat()->setFormatCode('#,##0');

            foreach (range('A', 'N') as $col) {
                $sheet->getColumnDimension($col)->setAutoSize(true);
            }

            $fileName = 'Laporan_Penjualan_' . now()->format('Ymd_His') . '.xlsx';
            $writer   = new Xlsx($spreadsheet);

            ob_start();
            $writer->save('php://output');
            $excelBinary = ob_get_clean();

            return response($excelBinary, 200, [
                'Content-Type'        => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'Content-Disposition' => "attachment; filename=\"{$fileName}\"",
                'Cache-Control'       => 'max-age=0',
            ]);
        } catch (Throwable $e) {
            Log::error('Gagal export Excel laporan penjualan: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return $this->response->serverError('Gagal membuat Excel laporan penjualan.');
        }
    }

    private function extractFilters(Request $request): array
    {
        return [
            'tanggal_dari'      => $request->query('tanggal_dari'),
            'tanggal_sampai'    => $request->query('tanggal_sampai'),
            'fk_dealer'         => $request->query('fk_dealer'),
            'fk_me'             => $request->query('fk_me'),
            'status'            => $request->query('status'),
            'status_adh'        => $request->query('status_adh'),
            'metode_pembayaran' => $request->query('metode_pembayaran'),
            'search'            => $request->query('search'),
        ];
    }
}
