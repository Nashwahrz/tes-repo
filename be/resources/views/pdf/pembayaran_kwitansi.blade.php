<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Kwitansi Pembayaran - {{ $pembayaran->no_kwitansi }}</title>
    <style>
        @page { margin: 30px 36px; }
        body {
            font-family: Helvetica, Arial, sans-serif;
            font-size: 10.5px;
            color: #000000;
            margin: 0;
            padding: 0;
        }
        table { width: 100%; border-collapse: collapse; }
        td, th { vertical-align: top; }

        .header td { vertical-align: middle; padding: 0; }
        .header .logo { width: 64px; }
        .header .logo img { width: 56px; }
        .header .company { padding-left: 10px; line-height: 1.4; }
        .header .company .name { font-size: 14px; font-weight: bold; }
        .header .company .addr { font-size: 9.5px; }
        .header .title { text-align: right; font-size: 20px; font-weight: bold; }
        .rule { border-top: 2px solid #000000; margin: 9px 0 10px 0; }

        .meta td { padding: 2px 0; font-size: 10.5px; }
        .meta .k { width: 115px; }

        .box {
            border: 1px solid #000000;
            padding: 8px 10px;
            margin-top: 10px;
        }
        .box-title {
            font-weight: bold;
            border-bottom: 1px solid #000000;
            padding-bottom: 3px;
            margin-bottom: 6px;
        }
        .kv td { padding: 2px 0; font-size: 10.5px; }
        .kv .k { width: 135px; }

        .items { margin-top: 12px; }
        .items th {
            border: 1px solid #000000;
            background-color: #e5e5e5;
            padding: 5px 6px;
            font-size: 10px;
            text-align: center;
        }
        .items td {
            border: 1px solid #000000;
            padding: 6px;
            font-size: 10.5px;
        }
        .tc { text-align: center; }
        .tr { text-align: right; }

        .totals td { border: 1px solid #000000; padding: 5px 8px; font-size: 10.5px; }
        .totals .lbl { background-color: #e5e5e5; text-align: right; width: 55%; }
        .totals .grand td { font-weight: bold; font-size: 11.5px; }

        .badge-lunas {
            display: inline-block;
            border: 2px solid #000000;
            padding: 3px 10px;
            font-weight: bold;
            font-size: 12px;
            letter-spacing: 1px;
        }

        .sign { margin-top: 26px; }
        .sign td { text-align: center; width: 50%; font-size: 10.5px; }
        .sign .space { height: 58px; }
        .sign .line { border-top: 1px solid #000000; display: inline-block; min-width: 140px; padding-top: 2px; }

        .footer { margin-top: 16px; font-size: 9px; text-align: center; }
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
        $tglBayar   = ($pembayaran->tanggal_bayar ?? now())->copy()->locale('id')->translatedFormat('d F Y H:i');

        $logoPath   = public_path('images/logo.png');
        $logoBase64 = file_exists($logoPath) ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath)) : null;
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
            <td>: <strong>{{ $pembayaran->no_kwitansi }}</strong></td>
            <td class="tr" rowspan="3" style="vertical-align: middle;">
                <span class="badge-lunas">LUNAS</span>
            </td>
        </tr>
        <tr>
            <td class="k">No. Faktur / SPK</td>
            <td>: {{ $penjualan?->no_faktur ?? '-' }} / {{ $penjualan?->no_spk ?? '-' }}</td>
        </tr>
        <tr>
            <td class="k">Tanggal Bayar</td>
            <td>: {{ $tglBayar }}</td>
        </tr>
    </table>

    <div class="box">
        <div class="box-title">Informasi Pembeli & Unit</div>
        <table class="kv">
            <tr>
                <td class="k">Telah Terima Dari</td>
                <td>: <strong>{{ $pembeli?->konsumen_name ?? '-' }}</strong> (NIK: {{ $pembeli?->nik ?? '-' }})</td>
            </tr>
            <tr>
                <td class="k">Unit Sepeda Motor</td>
                <td>: {{ $namaMotor }} ({{ $motor?->color_description ?? '-' }}, {{ $unit?->tahun_produksi ?? '-' }})</td>
            </tr>
            <tr>
                <td class="k">No. Rangka / Mesin</td>
                <td>: {{ $unit?->nomor_rangka ?? '-' }} / {{ $unit?->nomor_mesin ?? '-' }}</td>
            </tr>
            <tr>
                <td class="k">Metode Pembayaran</td>
                <td>: <strong>{{ $pembayaran->metode_pembayaran }}</strong></td>
            </tr>
            @if ($pembayaran->catatan)
            <tr>
                <td class="k">Catatan</td>
                <td>: {{ $pembayaran->catatan }}</td>
            </tr>
            @endif
        </table>
    </div>

    <table class="items">
        <thead>
            <tr>
                <th style="width: 36px;">No</th>
                <th>Keterangan Pembayaran</th>
                <th style="width: 150px;">Nominal</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td class="tc">1</td>
                <td>
                    Pelunasan Pembelian Tunai 1 Unit {{ $namaMotor }}<br>
                    <span style="font-size: 9.5px;">BBN {{ $penjualan?->jenis_bbn ?? '-' }} &middot; Faktur {{ $penjualan?->no_faktur ?? '-' }}</span>
                </td>
                <td class="tr">Rp {{ number_format((float) $pembayaran->total_tagihan, 0, ',', '.') }}</td>
            </tr>
        </tbody>
    </table>

    <table class="totals" style="margin-top: -1px;">
        <tr>
            <td class="lbl">Total Tagihan</td>
            <td class="tr">Rp {{ number_format((float) $pembayaran->total_tagihan, 0, ',', '.') }}</td>
        </tr>
        <tr class="grand">
            <td class="lbl">Jumlah Dibayar ({{ $pembayaran->metode_pembayaran }})</td>
            <td class="tr">Rp {{ number_format((float) $pembayaran->jumlah_bayar, 0, ',', '.') }}</td>
        </tr>
        <tr>
            <td class="lbl">Kembalian</td>
            <td class="tr">Rp {{ number_format((float) $pembayaran->kembalian, 0, ',', '.') }}</td>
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
