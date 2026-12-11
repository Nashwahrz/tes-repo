<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Laporan Distribusi Unit Motor</title>
</head>
<body style="font-family: Arial, sans-serif; color: #1f2937; line-height: 1.5; margin: 0; padding: 20px; background-color: #f8fafc;">
    <div style="max-width: 620px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 24px;">
        <h2 style="margin-top: 0; color: #0f172a; font-size: 18px;">Laporan Distribusi Unit Motor</h2>
        <p style="margin-bottom: 16px;">
            Berikut ringkasan distribusi unit motor yang diproses pada <strong>{{ $processedAt }}</strong>.
        </p>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
            <tr>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold;">Dealer Tujuan</td>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0; font-weight: bold;">{{ $dealerName }}</td>
            </tr>
            <tr>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold;">Total Unit</td>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0; color: #047857; font-weight: bold;">{{ $totalUnits }} unit</td>
            </tr>
            @if (!empty($catatan))
                <tr>
                    <td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold;">Catatan</td>
                    <td style="padding: 8px 12px; border: 1px solid #e2e8f0;">{{ $catatan }}</td>
                </tr>
            @endif
        </table>

        <p style="margin-bottom: 0;">
            Rincian lengkap daftar unit (kode item, nama motor, tahun produksi, nomor rangka, nomor mesin, dan status) ada pada file <strong>PDF</strong> terlampir.
        </p>
    </div>
</body>
</html>
