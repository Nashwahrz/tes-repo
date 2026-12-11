<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Upload File Unit Motor Ditolak</title>
</head>
<body style="font-family: Arial, sans-serif; color: #1e293b; background-color: #f8fafc; padding: 24px;">
    @php
        $totalUploaded = ($totalRows ?? 0) > 0 ? $totalRows : ($successCount + $failedCount);
        $hasValidSubset = $totalUploaded > $failedCount && $failedCount > 0;
    @endphp
    <div style="max-width: 640px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 24px;">
        <h2 style="margin-top: 0; color: #b91c1c; font-size: 18px;">
            Upload File {{ $fileName }} Ditolak
        </h2>
        <p style="margin-bottom: 16px;">
            @if ($hasValidSubset)
                File <strong>{{ $fileName }}</strong> baru saja dicek pada <strong>{{ $processedAt }}</strong>. Dari total <strong>{{ $totalUploaded }} data unit</strong> yang diupload, ditemukan <strong>{{ $failedCount }} data</strong> yang bermasalah. Karena semua data dalam satu file harus valid, seluruh isi file ini ditolak dan belum ada unit yang masuk ke sistem.
            @else
                File <strong>{{ $fileName }}</strong> baru saja dicek pada <strong>{{ $processedAt }}</strong>, dan seluruh <strong>{{ $totalUploaded }} data unit</strong> yang diupload bermasalah. File ini ditolak dan belum ada unit yang masuk ke sistem.
            @endif
        </p>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
            <tr>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold; width: 35%;">Nama File</td>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0;">{{ $fileName }}</td>
            </tr>
            <tr>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold;">Total Data Diupload</td>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0; font-weight: bold;">{{ $totalUploaded }} unit</td>
            </tr>
            <tr>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold;">Data Bermasalah</td>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0; color: #b91c1c; font-weight: bold;">{{ $failedCount }} unit</td>
            </tr>
            <tr>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold;">Status</td>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0; color: #b91c1c; font-weight: bold;">Ditolak (0 unit masuk)</td>
            </tr>
            <tr>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: bold;">Lokasi File</td>
                <td style="padding: 8px 12px; border: 1px solid #e2e8f0;">{{ $movedToFolder }}</td>
            </tr>
        </table>

        @if (!empty($errors))
            <h3 style="font-size: 15px; margin-bottom: 8px; color: #0f172a;">Catatan Error:</h3>
            <ul style="padding-left: 20px; margin-top: 0; color: #7f1d1d; font-size: 13px; line-height: 1.5;">
                @foreach ($errors as $error)
                    <li style="margin-bottom: 4px;">{{ $error }}</li>
                @endforeach
            </ul>
        @endif

        <p style="font-size: 13px; color: #475569; margin-top: 20px; margin-bottom: 0;">
            Tolong perbaiki data yang bermasalah di atas, lalu upload ulang filenya ya.
        </p>
    </div>
</body>
</html>
