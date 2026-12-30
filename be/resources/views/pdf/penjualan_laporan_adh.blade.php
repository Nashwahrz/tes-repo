<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Laporan Penyelesaian Penjualan - {{ $penjualan->no_spk }}</title>
    <style>
        @page { margin: 26px 32px; }
        body {
            font-family: Helvetica, Arial, sans-serif;
            font-size: 9.8px;
            color: #111111;
            margin: 0;
            padding: 0;
        }
        table { width: 100%; border-collapse: collapse; }
        th, td { vertical-align: top; }

        .header td { vertical-align: middle; padding: 0; }
        .header .logo { width: 58px; }
        .header .logo img { width: 50px; }
        .header .company { padding-left: 10px; line-height: 1.4; }
        .header .company .name { font-size: 13.5px; font-weight: bold; }
        .header .company .addr { font-size: 9px; color: #333333; }
        .header .title-wrap { text-align: right; }
        .header .title { font-size: 16px; font-weight: bold; letter-spacing: 0.4px; }
        .header .badge {
            display: inline-block;
            margin-top: 4px;
            padding: 2px 8px;
            border: 1.5px solid #000000;
            font-size: 8.5px;
            font-weight: bold;
            letter-spacing: 0.6px;
            background-color: #e5e5e5;
        }
        .rule { border-top: 2px solid #000000; margin: 9px 0 10px 0; }

        .section-title {
            font-weight: bold;
            font-size: 9.5px;
            text-transform: uppercase;
            letter-spacing: 0.4px;
            background-color: #e5e5e5;
            border: 1px solid #000000;
            padding: 4px 7px;
            margin-top: 10px;
        }

        .box-grid td {
            border: 1px solid #000000;
            padding: 5px 7px;
            font-size: 9.5px;
        }
        .box-grid .lbl { font-size: 8px; color: #444444; text-transform: uppercase; }
        .box-grid .val { font-weight: bold; margin-top: 2px; font-size: 9.8px; }

        .party td.col {
            width: 50%;
            border: 1px solid #000000;
            border-top: none;
            padding: 6px 8px;
        }
        .kv td { padding: 1.5px 0; font-size: 9.5px; }
        .kv .k { width: 82px; color: #333333; }

        .data th {
            border: 1px solid #000000;
            border-top: none;
            background-color: #f3f3f3;
            padding: 4.5px 6px;
            font-size: 9px;
            text-align: center;
        }
        .data td {
            border: 1px solid #000000;
            padding: 5px 6px;
            font-size: 9.5px;
        }
        .tc { text-align: center; }
        .tr { text-align: right; }

        .totals td {
            border: 1px solid #000000;
            border-top: none;
            padding: 4.5px 7px;
            font-size: 9.5px;
        }
        .totals .lbl { background-color: #f3f3f3; width: 58%; }
        .totals .grand td { font-weight: bold; font-size: 10.5px; background-color: #e5e5e5; }

        .catatan-box {
            border: 1px solid #000000;
            border-top: none;
            padding: 6px 8px;
            font-size: 9.5px;
            line-height: 1.45;
        }

        .sign { margin-top: 20px; }
        .sign td { text-align: center; width: 25%; font-size: 9.5px; padding: 0 4px; }
        .sign .role { font-weight: bold; }
        .sign .space { height: 52px; }
        .sign .line { border-top: 1px solid #000000; display: inline-block; min-width: 112px; padding-top: 3px; font-weight: bold; }
        .sign .sub { font-size: 8px; color: #444444; margin-top: 1px; }

        .footer {
            margin-top: 16px;
            border-top: 1px solid #999999;
            padding-top: 5px;
            font-size: 8px;
            color: #444444;
            text-align: center;
        }
    </style>
</head>
<body>
    @php
        $dealer     = $penjualan->dealer;
        $pembeli    = $penjualan->pembeli;
        $stnk       = $penjualan->konsumenStnk;
        $unit       = $penjualan->motorUnit;
        $motor      = $unit?->motor;
        $pembayaran = $penjualan->pembayaran;
        $stnkSama   = (bool) $penjualan->stnk_sama_dengan_ktp;
        $namaMotor  = $motor?->market_name ?? $motor?->type_description ?? '-';

        $logoPath   = public_path('images/logo.png');
        $logoBase64 = is_file($logoPath) ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath)) : null;

        $fmtTgl = fn ($dt) => $dt ? $dt->copy()->locale('id')->translatedFormat('d M Y, H:i') : '-';
        $rp     = fn ($v) => 'Rp ' . number_format((float) $v, 0, ',', '.');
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
            <td class="title-wrap">
                <div class="title">LAPORAN PENYELESAIAN PENJUALAN</div>
                <div class="badge">TERVERIFIKASI ADH</div>
            </td>
        </tr>
    </table>
    <div class="rule"></div>

    <table class="box-grid">
        <tr>
            <td style="width: 25%;">
                <div class="lbl">No. SPK</div>
                <div class="val">{{ $penjualan->no_spk }}</div>
            </td>
            <td style="width: 25%;">
                <div class="lbl">No. Faktur</div>
                <div class="val">{{ $penjualan->no_faktur ?? '-' }}</div>
            </td>
            <td style="width: 25%;">
                <div class="lbl">No. Kwitansi</div>
                <div class="val">{{ $pembayaran?->no_kwitansi ?? '-' }}</div>
            </td>
            <td style="width: 25%;">
                <div class="lbl">Status Transaksi / ADH</div>
                <div class="val">{{ $penjualan->status }} / TERVERIFIKASI</div>
            </td>
        </tr>
    </table>

    <div class="section-title">I. Data Pembeli &amp; STNK / BPKB</div>
    <table class="party">
        <tr>
            <td class="col">
                <table class="kv">
                    <tr><td colspan="2" style="font-weight: bold; padding-bottom: 3px;">Data Pembeli</td></tr>
                    <tr><td class="k">Nama Lengkap</td><td>: <strong>{{ $pembeli?->konsumen_name ?? '-' }}</strong></td></tr>
                    <tr><td class="k">NIK</td><td>: {{ $pembeli?->nik ?? '-' }}</td></tr>
                    <tr><td class="k">No. Telepon</td><td>: {{ $pembeli?->phone ?? '-' }}</td></tr>
                    <tr><td class="k">Alamat KTP</td><td>: {{ $pembeli?->ktp_address ?? '-' }}, RT {{ $pembeli?->rt ?? '-' }}/RW {{ $pembeli?->rw ?? '-' }}</td></tr>
                </table>
            </td>
            <td class="col">
                <table class="kv">
                    <tr><td colspan="2" style="font-weight: bold; padding-bottom: 3px;">Data STNK / BPKB</td></tr>
                    <tr><td class="k">Atas Nama</td><td>: <strong>{{ $stnk?->nama ?? $pembeli?->konsumen_name ?? '-' }}</strong></td></tr>
                    <tr><td class="k">NIK</td><td>: {{ $stnk?->nik ?? $pembeli?->nik ?? '-' }}</td></tr>
                    <tr><td class="k">Hubungan</td><td>: {{ $stnkSama ? 'Diri sendiri (sesuai KTP)' : ($stnk?->relation ?? '-') }}</td></tr>
                    <tr><td class="k">Alamat STNK</td><td>: {{ $stnk?->alamat ?? $pembeli?->ktp_address ?? '-' }}, RT {{ $stnk?->rt ?? $pembeli?->rt ?? '-' }}/RW {{ $stnk?->rw ?? $pembeli?->rw ?? '-' }}</td></tr>
                </table>
            </td>
        </tr>
    </table>

    <div class="section-title">II. Rincian Unit Motor</div>
    <table class="data">
        <thead>
            <tr>
                <th style="width: 24%;">Nama Motor</th>
                <th style="width: 12%;">Kode Item</th>
                <th style="width: 14%;">Warna</th>
                <th style="width: 8%;">Tahun</th>
                <th style="width: 19%;">No. Rangka</th>
                <th style="width: 15%;">No. Mesin</th>
                <th style="width: 8%;">BBN</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td><strong>{{ $namaMotor }}</strong></td>
                <td class="tc">{{ $unit?->item_code ?? '-' }}</td>
                <td class="tc">{{ $motor?->color_description ?? '-' }}</td>
                <td class="tc">{{ $unit?->tahun_produksi ?? '-' }}</td>
                <td class="tc">{{ $unit?->nomor_rangka ?? '-' }}</td>
                <td class="tc">{{ $unit?->nomor_mesin ?? '-' }}</td>
                <td class="tc">{{ $penjualan->jenis_bbn ?? '-' }}</td>
            </tr>
        </tbody>
    </table>

    <div class="section-title">III. Rincian Harga &amp; Pembayaran</div>
    <table class="totals">
        <tr>
            <td class="lbl">Harga OTR (BBN {{ $penjualan->jenis_bbn ?? '-' }})</td>
            <td class="tr">{{ $rp($penjualan->harga_otr) }}</td>
        </tr>
        <tr>
            <td class="lbl">Diskon</td>
            <td class="tr">- {{ $rp($penjualan->diskon) }}</td>
        </tr>
        <tr class="grand">
            <td class="lbl" style="background-color: #e5e5e5;">Total Tagihan / Bayar</td>
            <td class="tr">{{ $rp($penjualan->total_bayar) }}</td>
        </tr>
        <tr>
            <td class="lbl">Metode Pembayaran</td>
            <td class="tr"><strong>{{ $pembayaran?->metode_pembayaran ?? '-' }}</strong></td>
        </tr>
        <tr>
            <td class="lbl">Jumlah Diterima (Kasir)</td>
            <td class="tr">{{ $pembayaran ? $rp($pembayaran->jumlah_bayar) : '-' }}</td>
        </tr>
        <tr>
            <td class="lbl">Kembalian</td>
            <td class="tr">{{ $pembayaran ? $rp($pembayaran->kembalian) : '-' }}</td>
        </tr>
    </table>

    <div class="section-title">IV. Riwayat Persetujuan &amp; Verifikasi Administrasi</div>
    <table class="data">
        <thead>
            <tr>
                <th style="width: 24%;">Tahapan</th>
                <th style="width: 28%;">Pelaksana</th>
                <th style="width: 22%;">Waktu</th>
                <th style="width: 26%;">Keterangan / Referensi</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td>1. Pengajuan SPK (ME)</td>
                <td>{{ $penjualan->me?->name ?? '-' }}</td>
                <td class="tc">{{ $fmtTgl($penjualan->tanggal_penjualan) }}</td>
                <td>SPK: {{ $penjualan->no_spk }}</td>
            </tr>
            <tr>
                <td>2. Persetujuan Kacab</td>
                <td>{{ $penjualan->disetujuiOleh?->name ?? '-' }}</td>
                <td class="tc">{{ $fmtTgl($penjualan->disetujui_pada) }}</td>
                <td>Disetujui untuk take unit</td>
            </tr>
            <tr>
                <td>3. Take Unit &amp; Faktur</td>
                <td>{{ $penjualan->diambilOleh?->name ?? '-' }}</td>
                <td class="tc">{{ $fmtTgl($penjualan->diambil_pada ?? $penjualan->tanggal_faktur) }}</td>
                <td>Faktur: {{ $penjualan->no_faktur ?? '-' }}</td>
            </tr>
            <tr>
                <td>4. Pelunasan (Kasir)</td>
                <td>{{ $pembayaran?->kasir?->name ?? '-' }}</td>
                <td class="tc">{{ $fmtTgl($pembayaran?->tanggal_bayar) }}</td>
                <td>Kwitansi: {{ $pembayaran?->no_kwitansi ?? '-' }}</td>
            </tr>
            <tr style="background-color: #f3f3f3;">
                <td><strong>5. Verifikasi Akhir (ADH)</strong></td>
                <td><strong>{{ $penjualan->diverifikasiAdhOleh?->name ?? '-' }}</strong></td>
                <td class="tc"><strong>{{ $fmtTgl($penjualan->diverifikasi_adh_pada) }}</strong></td>
                <td><strong>TERVERIFIKASI ADH</strong></td>
            </tr>
        </tbody>
    </table>

    <div class="section-title">V. Catatan ADH</div>
    <div class="catatan-box">
        {{ $penjualan->catatan_adh ?: 'Seluruh dokumen administrasi (SPK, Faktur Penjualan, dan Kwitansi Pembayaran) telah diperiksa dan dinyatakan lengkap serta sesuai.' }}
    </div>

    <table class="sign">
        <tr>
            <td>
                <div class="role">Sales / ME</div>
                <div class="space"></div>
                <div class="line">{{ $penjualan->me?->name ?? '-' }}</div>
                <div class="sub">Pengaju Transaksi</div>
            </td>
            <td>
                <div class="role">Kasir</div>
                <div class="space"></div>
                <div class="line">{{ $pembayaran?->kasir?->name ?? '-' }}</div>
                <div class="sub">Penerima Pembayaran</div>
            </td>
            <td>
                <div class="role">Kepala Cabang</div>
                <div class="space"></div>
                <div class="line">{{ $penjualan->disetujuiOleh?->name ?? '-' }}</div>
                <div class="sub">Menyetujui</div>
            </td>
            <td>
                <div class="role">ADH</div>
                <div class="space"></div>
                <div class="line">{{ $penjualan->diverifikasiAdhOleh?->name ?? '-' }}</div>
                <div class="sub">Verifikasi Akhir</div>
            </td>
        </tr>
    </table>

    <div class="footer">
        Dokumen ini merupakan laporan penyelesaian penjualan unit motor yang telah terverifikasi administrasi akhir (ADH).
        Dicetak pada: {{ now()->locale('id')->translatedFormat('d F Y, H:i') }} WIB
    </div>
</body>
</html>
