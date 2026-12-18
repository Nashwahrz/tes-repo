<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Faktur Penjualan - {{ $penjualan->no_faktur }}</title>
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
        .header .title { text-align: right; font-size: 22px; font-weight: bold; }
        .rule { border-top: 2px solid #000000; margin: 9px 0 10px 0; }

        .meta td { padding: 1px 0; font-size: 10.5px; }
        .meta .k { width: 90px; }

        .party td.col { width: 50%; padding-right: 12px; }
        .party .head {
            font-weight: bold;
            border-bottom: 1px solid #000000;
            padding-bottom: 2px;
            margin-bottom: 4px;
        }
        .kv td { padding: 1px 0; font-size: 10.5px; }
        .kv .k { width: 78px; }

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
        .totals .lbl { background-color: #e5e5e5; text-align: right; width: 50%; }
        .totals .grand td { font-weight: bold; font-size: 11.5px; }

        .notes { font-size: 10px; line-height: 1.5; }

        .sign td { text-align: center; width: 33.33%; font-size: 10.5px; }
        .sign .space { height: 58px; }
        .sign .line { border-top: 1px solid #000000; display: inline-block; min-width: 130px; padding-top: 2px; }

        .footer { margin-top: 14px; font-size: 9px; text-align: center; }
    </style>
</head>
<body>
    @php
        $stnk      = $penjualan->konsumenStnk;
        $pembeli   = $penjualan->pembeli;
        $unit      = $penjualan->motorUnit;
        $motor     = $unit?->motor;
        $dealer    = $penjualan->dealer;
        $namaMotor = $motor?->market_name ?? $motor?->type_description ?? '-';
        $tglFaktur = ($penjualan->tanggal_faktur ?? now())->copy()->locale('id')->translatedFormat('d F Y');
        $stnkSama  = (bool) $penjualan->stnk_sama_dengan_ktp;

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

        $totalInt  = (int) round((float) $penjualan->total_bayar);
        $totalKata = $totalInt === 0 ? 'nol' : $terbilang($totalInt);
        $rp        = fn ($v) => 'Rp ' . number_format((float) $v, 0, ',', '.');
    @endphp

    <table class="header">
        <tr>
            <td class="logo">
                @if ($logoBase64)
                    <img src="{{ $logoBase64 }}" alt="Logo">
                @endif
            </td>
            <td class="company">
                <div class="name">{{ $dealer?->dealer_name ?? 'PT Hayati Pratama Mandiri' }}</div>
                <div class="addr">{{ $dealer?->address ?? '-' }}</div>
            </td>
            <td class="title">FAKTUR PENJUALAN</td>
        </tr>
    </table>
    <div class="rule"></div>

    <table class="meta">
        <tr>
            <td class="k">No. Faktur</td><td style="width: 38%;">: <strong>{{ $penjualan->no_faktur }}</strong></td>
            <td class="k">Tanggal</td><td>: {{ $tglFaktur }}</td>
        </tr>
        <tr>
            <td class="k">No. SPK</td><td>: {{ $penjualan->no_spk }}</td>
            <td class="k">Pembayaran</td><td>: {{ $penjualan->pembayaran ? 'LUNAS (' . $penjualan->pembayaran->metode_pembayaran . ')' : 'Tunai (Kasir)' }}</td>
        </tr>
    </table>

    <table class="party" style="margin-top: 12px;">
        <tr>
            <td class="col">
                <div class="head">Data Pembeli</div>
                <table class="kv">
                    <tr><td class="k">Nama</td><td>: {{ $pembeli?->konsumen_name ?? '-' }}</td></tr>
                    <tr><td class="k">NIK</td><td>: {{ $pembeli?->nik ?? '-' }}</td></tr>
                    <tr><td class="k">Alamat</td><td>: {{ $pembeli?->ktp_address ?? '-' }}, RT {{ $pembeli?->rt ?? '-' }}/RW {{ $pembeli?->rw ?? '-' }}</td></tr>
                    <tr><td class="k">Telepon</td><td>: {{ $pembeli?->phone ?? '-' }}</td></tr>
                </table>
            </td>
            <td class="col" style="padding-right: 0;">
                <div class="head">Data STNK / BPKB</div>
                <table class="kv">
                    <tr><td class="k">Atas Nama</td><td>: {{ $stnk?->nama ?? $pembeli?->konsumen_name ?? '-' }}</td></tr>
                    <tr><td class="k">NIK</td><td>: {{ $stnk?->nik ?? $pembeli?->nik ?? '-' }}</td></tr>
                    <tr><td class="k">Alamat</td><td>: {{ $stnk?->alamat ?? $pembeli?->ktp_address ?? '-' }}, RT {{ $stnk?->rt ?? $pembeli?->rt ?? '-' }}/RW {{ $stnk?->rw ?? $pembeli?->rw ?? '-' }}</td></tr>
                    <tr><td class="k">Hubungan</td><td>: {{ $stnkSama ? 'Diri sendiri (sesuai KTP)' : ($stnk?->relation ?? '-') }}</td></tr>
                </table>
            </td>
        </tr>
    </table>

    <table class="items">
        <thead>
            <tr>
                <th style="width: 5%;">No</th>
                <th style="width: 32%;">Nama Motor</th>
                <th style="width: 14%;">Warna</th>
                <th style="width: 9%;">Tahun</th>
                <th style="width: 22%;">No. Rangka</th>
                <th style="width: 18%;">No. Mesin</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td class="tc">1</td>
                <td>{{ $namaMotor }}</td>
                <td class="tc">{{ $motor?->color_description ?? '-' }}</td>
                <td class="tc">{{ $unit?->tahun_produksi ?? '-' }}</td>
                <td class="tc">{{ $unit?->nomor_rangka ?? '-' }}</td>
                <td class="tc">{{ $unit?->nomor_mesin ?? '-' }}</td>
            </tr>
        </tbody>
    </table>

    <table style="margin-top: 12px;">
        <tr>
            <td style="width: 55%; padding-right: 14px;">
                <div class="notes">
                    <strong>Terbilang:</strong> {{ ucfirst($totalKata) }} rupiah<br><br>
                    <strong>Keterangan:</strong><br>
                    - Jenis BBN: {{ $penjualan->jenis_bbn }}. Harga sudah termasuk biaya pengurusan STNK dan BPKB.<br>
                    - Nomor rangka dan nomor mesin sesuai dengan unit yang diserahkan.<br>
                    - Faktur ini merupakan bukti pembelian yang sah, harap disimpan.<br>
                    @if (!empty($penjualan->catatan))
                        - Catatan: {{ $penjualan->catatan }}
                    @endif
                </div>
            </td>
            <td style="width: 45%;">
                <table class="totals">
                    <tr>
                        <td class="lbl">Harga OTR</td>
                        <td class="tr">{{ $rp($penjualan->harga_otr) }}</td>
                    </tr>
                    <tr>
                        <td class="lbl">Diskon</td>
                        <td class="tr">{{ $rp($penjualan->diskon) }}</td>
                    </tr>
                    <tr class="grand">
                        <td class="lbl">Total Bayar</td>
                        <td class="tr">{{ $rp($penjualan->total_bayar) }}</td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>

    <table class="sign" style="margin-top: 22px;">
        <tr>
            <td>
                Pembeli
                <div class="space"></div>
                <span class="line">{{ $pembeli?->konsumen_name ?? '-' }}</span>
            </td>
            <td>
                Sales
                <div class="space"></div>
                <span class="line">{{ $penjualan->diambilOleh?->name ?? $penjualan->me?->name ?? '-' }}</span>
            </td>
            <td>
                Kepala Cabang
                <div class="space"></div>
                <span class="line">{{ $penjualan->disetujuiOleh?->name ?? '-' }}</span>
            </td>
        </tr>
    </table>

    <div class="footer">
        Dicetak {{ now()->locale('id')->translatedFormat('d F Y H:i') }}
    </div>
</body>
</html>
