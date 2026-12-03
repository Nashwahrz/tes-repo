<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Peringatan Gagal Upload Unit Motor</title>
</head>
<body style="font-family: Arial, sans-serif; color: #1f2937; line-height: 1.5; margin: 0; padding: 20px; background-color: #f8fafc;">
    <div style="max-width: 660px; margin: 0 auto; background: #ffffff; border: 1px solid #fecaca; border-radius: 8px; padding: 24px;">
        <h2 style="margin-top: 0; color: #b91c1c; font-size: 18px;">
            Peringatan: {{ $successCount === 0 ? 'Seluruh Data Unit Gagal Diupload' : 'Sebagian Data Unit Gagal Diupload' }}
        </h2>
        <p style="margin-bottom: 16px;">
            Scheduler telah memproses file <strong>{{ $fileName }}</strong> pada <strong>{{ $processedAt }}</strong>, namun ditemukan data unit yang tidak sesuai atau gagal masuk ke database.
        </p>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
            <tr>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold; width: 35%;">Nama File</td>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0;">{{ $fileName }}</td>
            </tr>
            <tr>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold;">Berhasil Masuk</td>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0; color: #047857; font-weight: bold;">{{ $successCount }} unit</td>
            </tr>
            <tr>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold;">Gagal / Ditolak</td>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0; color: #b91c1c; font-weight: bold;">{{ $failedCount }} unit</td>
            </tr>
            <tr>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold;">Folder Tujuan File</td>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0;">{{ $movedToFolder }}</td>
            </tr>
        </table>

        @if (!empty($errors))
            <div style="margin-bottom: 16px;">
                <strong style="display: block; margin-bottom: 8px; color: #991b1b;">Detail Penyebab Kegagalan:</strong>
                <ul style="margin: 0; padding-left: 18px; color: #7f1d1d; font-size: 13px;">
                    @foreach ($errors as $err)
                        <li style="margin-bottom: 4px;">{{ $err }}</li>
                    @endforeach
                </ul>
            </div>
        @endif

        <p style="margin-bottom: 0; font-size: 13px; color: #475569;">
            Silakan perbaiki data pada baris yang gagal (atau periksa master motor / master harga / duplikasi nomor rangka &amp; nomor mesin) lalu unggah ulang jika diperlukan.
        </p>
    </div>
</body>
</html>
