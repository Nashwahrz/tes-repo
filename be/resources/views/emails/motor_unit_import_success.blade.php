<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Notifikasi Berhasil Upload Unit Motor</title>
</head>
<body style="font-family: Arial, sans-serif; color: #1f2937; line-height: 1.5; margin: 0; padding: 20px; background-color: #f8fafc;">
    <div style="max-width: 660px; margin: 0 auto; background: #ffffff; border: 1px solid #bbf7d0; border-radius: 8px; padding: 24px;">
        <h2 style="margin-top: 0; color: #047857; font-size: 18px;">
            Upload Data Unit Motor Berhasil
        </h2>
        <p style="margin-bottom: 16px;">
            Scheduler telah selesai memproses file <strong>{{ $fileName }}</strong> pada <strong>{{ $processedAt }}</strong> dan seluruh data unit berhasil masuk ke database.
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
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold;">Folder Tujuan File</td>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0;">{{ $movedToFolder }}</td>
            </tr>
        </table>

        <p style="margin-bottom: 0; padding: 12px; background-color: #eff6ff; border-left: 4px solid #2563eb; color: #1e3a8a; font-size: 13px;">
            Unit yang baru diupload menunggu penentuan dealer tujuan di halaman <strong>Distribusi Tujuan</strong>. Laporan PDF detail akan dikirim ke email setelah dealer tujuan ditetapkan.
        </p>
    </div>
</body>
</html>
