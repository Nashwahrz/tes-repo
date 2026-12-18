<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Kwitansi Pembayaran - {{ $pembayaran->no_kwitansi }}</title>
    <style>
        @page { margin: 28px 34px; }
        body {
            font-family: Helvetica, Arial, sans-serif;
            font-size: 10px;
            color: #111111;
            margin: 0;
            padding: 0;
        }
        table { width: 100%; border-collapse: collapse; }
        td, th { vertical-align: top; }

        .header td { vertical-align: middle; padding: 0; }
        .header .logo { width: 60px; }
        .header .logo img { width: 52px; }
        .header .company { padding-left: 10px; line-height: 1.35; }
        .header .company .name { font-size: 13.5px; font-weight: bold; }
        .header .company .addr { font-size: 9px; color: #333333; }
        .header .title {
            text-align: right;
            font-size: 17px;
            font-weight: bold;
            letter-spacing: 0.5px;
            white-space: nowrap;
        }
        .rule { border-top: 2px solid #000000; margin: 8px 0 10px 0; }

        .meta td { padding: 2px 0; font-size: 10px; vertical-align: middle; }
        .meta .k { width: 92px; color: #333333; }
        .meta .k2 { width: 88px; color: #333333; }
        .badge-lunas {
            border: 1px solid #000000;
            padding: 1px 6px;
            font-weight: bold;
            font-size: 9.5px;
            letter-spacing: 0.8px;
        }

        .section-head {
            font-weight: bold;
            font-size: 10.5px;
            border-bottom: 1px solid #000000;
            padding-bottom: 3px;
            margin: 12px 0 6px 0;
        }
        .kv td { padding: 2px 0; font-size: 10px; vertical-align: top; }
        .kv .k { width: 115px; color: #333333; }

        .items { margin-top: 12px; }
        .items th {
            border: 1px solid #000000;
            background-color: #ebebeb;
            padding: 6px 8px;
            font-size: 9.5px;
            text-align: center;
        }
        .items td {
            border: 1px solid #000000;
            padding: 7px 8px;
            font-size: 10px;
        }
        .tc { text-align: center; }
        .tr { text-align: right; }

        .summary td {
            border: 1px solid #000000;
            padding: 5px 8px;
            font-size: 10px;
        }
        .summary .terbilang-cell {
            background-color: #fafafa;
            vertical-align: middle;
            font-size: 9.5px;
            line-height: 1.45;
        }
        .summary .lbl {
            background-color: #ebebeb;
            text-align: right;
            width: 155px;
        }
        .summary .val {
            text-align: right;
            width: 120px;
            white-space: nowrap;
        }
        .summary .grand td.lbl,
        .summary .grand td.val {
            font-weight: bold;
            font-size: 10.5px;
        }

        .sign { margin-top: 28px; }
        .sign td { text-align: center; width: 50%; font-size: 10px; }
        .sign .space { height: 54px; }
        .sign .line {
            border-top: 1px solid #000000;
            display: inline-block;
            min-width: 145px;
            padding-top: 3px;
        }

        .footer {
            margin-top: 16px;
            font-size: 8.5px;
            color: #444444;
            text-align: center;
        }
    </style>
</head>
<body>
    @php
        $penjualan  = $pembayaran->penjualan;
        $pembeli    = $penjualan?->pembeli;
        $unit       = $penjualan?->motorUnit;
        $motor      = $unit?->motor;
        $dealer     = $pembayaran->dealer ?? $penjualan?->dealer;
        $namaMotor  = $motor?->market_name ?? $motor?->type_description ?? '-';
        $tglBayar   = ($pembayaran->tanggal_bayar ?? now())->copy()->locale('id')->translatedFormat('d F Y, H:i');

        $logoPath   = public_path('images/logo.png');
        $logoBase64 = is_file($logoPath) ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath)) : null;

        $terbilang = function (int $n) use (&$terbilang): string {
            $s = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
            if ($n < 12) return $s[$n];
            if ($n < 20) return $terbilang($n - 10) . ' belas';
            if ($n < 100) return $terbilang(intdiv($n, 10)) . ' puluh' . ($n % 10 ? ' ' . $terbilang($n % 10) : '');
            if ($n < 200) return 'seratus' . ($n - 100 ? ' ' . $terbilang($n - 100) : '');
            if ($n < 1000) return $terbilang(intdiv($n, 100)) . ' ratus' . ($n % 100 ? ' ' . $terbilang($n % 100) : '');
            if ($n < 2000) return 'seribu' . ($n - 1000 ? ' ' . $terbilang($n - 1000) : '');
            if ($n < 1000000) return $terbilang(intdiv($n, 1000)) . ' ribu' . ($n % 1000 ? ' ' . $terbilang($n % 1000) : '');
            if ($n < 1000000000) return $terbilang(intdiv($n, 1000000)) . ' juta' . ($n % 1000000 ? ' ' . $terbilang($n % 1000000) : '');
            return $terbilang(intdiv($n, 1000000000)) . ' miliar' . ($n % 1000000000 ? ' ' . $terbilang($n % 1000000000) : '');
        };
        $totalInt = (int) round((float) $pembayaran->total_tagihan);
        $terbilangText = $totalInt > 0 ? ucfirst(trim($terbilang($totalInt))) . ' rupiah' : 'Nol rupiah';
    @endphp

    <table class="header">
        <tr>
            @if ($logoBase64)
                <td class="logo"><img src="{{ $logoBase64 }}" alt="Logo"></td>
            @endif
            <td class="company">
                <div class="name">{{ $dealer?->dealer_name ?? 'Dealer Resmi Honda' }}</div>
                @if ($dealer?->address)
                    <div class="addr">{{ $dealer->address }}</div>
                @endif
            </td>
            <td class="title">KWITANSI PEMBAYARAN</td>
        </tr>
    </table>

    <div class="rule"></div>

    <table class="meta">
        <tr>
            <td class="k">No. Kwitansi</td>
            <td style="width: 42%;">: <strong>{{ $pembayaran->no_kwitansi }}</strong></td>
            <td class="k2">Tanggal Bayar</td>
            <td>: {{ $tglBayar }}</td>
        </tr>
        <tr>
            <td class="k">No. Faktur</td>
            <td>: {{ $penjualan?->no_faktur ?? '-' }}</td>
            <td class="k2">Metode Bayar</td>
            <td>: <strong>{{ $pembayaran->metode_pembayaran }}</strong></td>
        </tr>
        <tr>
            <td class="k">No. SPK</td>
            <td>: {{ $penjualan?->no_spk ?? '-' }}</td>
            <td class="k2">Status</td>
            <td>: <span class="badge-lunas">LUNAS</span></td>
        </tr>
    </table>

    <div class="section-head">Informasi Pembeli &amp; Unit</div>
    <table class="kv">
        <tr>
            <td class="k">Telah Terima Dari</td>
            <td>: <strong>{{ $pembeli?->konsumen_name ?? '-' }}</strong> (NIK: {{ $pembeli?->nik ?? '-' }})</td>
        </tr>
        <tr>
            <td class="k">Unit Sepeda Motor</td>
            <td>: {{ $namaMotor }} ({{ $motor?->color_description ?? '-' }}, Tahun {{ $unit?->tahun_produksi ?? '-' }})</td>
        </tr>
        <tr>
            <td class="k">No. Rangka / Mesin</td>
            <td>: {{ $unit?->nomor_rangka ?? '-' }} / {{ $unit?->nomor_mesin ?? '-' }}</td>
        </tr>
        @if ($pembayaran->catatan)
        <tr>
            <td class="k">Catatan</td>
            <td>: {{ $pembayaran->catatan }}</td>
        </tr>
        @endif
    </table>

    <table class="items">
        <thead>
            <tr>
                <th style="width: 36px;">No</th>
                <th>Keterangan Pembayaran</th>
                <th style="width: 120px;">Nominal</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td class="tc">1</td>
                <td>
                    <strong>Pelunasan Pembelian Tunai 1 Unit {{ $namaMotor }}</strong><br>
                    <span style="font-size: 9px; color: #333333;">BBN {{ $penjualan?->jenis_bbn ?? '-' }} &middot; Faktur {{ $penjualan?->no_faktur ?? '-' }}</span>
                </td>
                <td class="tr">Rp {{ number_format((float) $pembayaran->total_tagihan, 0, ',', '.') }}</td>
            </tr>
        </tbody>
    </table>

    <table class="summary" style="margin-top: -1px;">
        <tr>
            <td class="terbilang-cell" rowspan="3">
                <strong>Terbilang:</strong><br>
                <em>{{ $terbilangText }}</em>
            </td>
            <td class="lbl">Total Tagihan</td>
            <td class="val">Rp {{ number_format((float) $pembayaran->total_tagihan, 0, ',', '.') }}</td>
        </tr>
        <tr class="grand">
            <td class="lbl">Jumlah Dibayar ({{ $pembayaran->metode_pembayaran }})</td>
            <td class="val">Rp {{ number_format((float) $pembayaran->jumlah_bayar, 0, ',', '.') }}</td>
        </tr>
        <tr>
            <td class="lbl">Kembalian</td>
            <td class="val">Rp {{ number_format((float) $pembayaran->kembalian, 0, ',', '.') }}</td>
        </tr>
    </table>

    <table class="sign">
        <tr>
            <td>
                Pembeli,
                <div class="space"></div>
                <span class="line">{{ $pembeli?->konsumen_name ?? 'Konsumen' }}</span>
            </td>
            <td>
                Kasir,
                <div class="space"></div>
                <span class="line">{{ $pembayaran->kasir?->name ?? 'Kasir' }}</span>
            </td>
        </tr>
    </table>

    <div class="footer">
        Kwitansi ini merupakan bukti pembayaran yang sah dan dicetak otomatis oleh sistem pada {{ now()->format('d/m/Y H:i') }}.
    </div>
</body>
</html>
