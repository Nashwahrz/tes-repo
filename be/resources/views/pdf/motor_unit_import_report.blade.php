<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Laporan Distribusi Unit Motor{{ !empty($batchCode) ? ' - ' . $batchCode : '' }}</title>
    <style>
        @page { margin: 22px 28px; }
        body {
            font-family: Helvetica, Arial, sans-serif;
            font-size: 9.5px;
            color: #111111;
            margin: 0;
            padding: 0;
        }
        table { width: 100%; border-collapse: collapse; }
        th, td { vertical-align: top; }

        .header td { vertical-align: middle; padding: 0; }
        .header .logo { width: 58px; }
        .header .logo img { width: 50px; }
        .header .company { padding-left: 10px; line-height: 1.35; }
        .header .company .title { font-size: 15px; font-weight: bold; }
        .header .company .sub { font-size: 9px; color: #333333; margin-top: 2px; }
        .header .qr-box { text-align: right; width: 108px; }
        .header .qr-box img {
            width: 86px;
            height: 86px;
            background: #ffffff;
        }
        .header .qr-caption {
            font-size: 7px;
            color: #333333;
            margin-top: 2px;
            text-align: center;
        }
        .rule { border-top: 2px solid #000000; margin: 8px 0 10px 0; }

        .meta td { padding: 2px 0; font-size: 9.5px; }
        .meta .k { width: 92px; color: #333333; }
        .meta .k2 { width: 88px; color: #333333; }

        .section-head {
            font-weight: bold;
            font-size: 10px;
            border-bottom: 1px solid #000000;
            padding-bottom: 3px;
            margin: 12px 0 6px 0;
        }

        .data th {
            border: 1px solid #000000;
            background-color: #e5e5e5;
            padding: 5px 6px;
            font-size: 9px;
            text-align: center;
        }
        .data td {
            border: 1px solid #000000;
            padding: 4.5px 6px;
            font-size: 9px;
        }
        .tc { text-align: center; }
        .tr { text-align: right; }
        .nowrap { white-space: nowrap; }

        .sign { margin-top: 24px; }
        .sign td { text-align: center; width: 50%; font-size: 9.5px; }
        .sign .space { height: 48px; }
        .sign .line {
            border-top: 1px solid #000000;
            display: inline-block;
            min-width: 145px;
            padding-top: 3px;
        }

        .footer {
            margin-top: 12px;
            font-size: 8px;
            color: #444444;
            text-align: center;
        }
    </style>
</head>
<body>
    @php
        $showDealerColumn = $dealerName === 'Semua Dealer';
        $showSummary      = !empty($groupedSummary) && (count($units ?? []) > 1 || count($groupedSummary) > 1);
        $statusLabels     = [
            'AVAILABLE'         => 'Tersedia',
            'RESERVED'          => 'Dipesan',
            'SOLD'              => 'Terjual',
            'IN_TRANSIT'        => 'Dalam Perjalanan',
            'IN_TRANSIT_RETURN' => 'Retur (Dalam Perjalanan)',
            'DAMAGED'           => 'Rusak',
        ];
        $logoPath   = public_path('images/logo.png');
        $logoBase64 = is_file($logoPath) ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath)) : null;
    @endphp

    <table class="header">
        <tr>
            @if ($logoBase64)
                <td class="logo"><img src="{{ $logoBase64 }}" alt="Logo"></td>
            @endif
            <td class="company">
                <div class="title">LAPORAN DISTRIBUSI UNIT MOTOR</div>
                <div class="sub">PT Hayati Pratama Mandiri</div>
            </td>
            @if (!empty($qrCodeDataUri))
                <td class="qr-box">
                    <img src="{{ $qrCodeDataUri }}" alt="QR Code Distribusi">
                    <div class="qr-caption">{{ $batchCode ?: 'Verifikasi Distribusi' }}</div>
                </td>
            @endif
        </tr>
    </table>

    <div class="rule"></div>

    <table class="meta">
        <tr>
            <td class="k">Dealer Tujuan</td>
            <td style="width: 44%;">: <strong>{{ $dealerName }}</strong></td>
            <td class="k2">Waktu Proses</td>
            <td>: {{ $processedAt }}</td>
        </tr>
        <tr>
            <td class="k">Total Unit</td>
            <td>: <strong>{{ $totalUnits }} unit</strong></td>
            <td class="k2">Nomor Batch</td>
            <td>: <strong>{{ !empty($batchCode) ? $batchCode : '-' }}</strong></td>
        </tr>
        @if (!empty($catatan))
            <tr>
                <td class="k">Catatan</td>
                <td colspan="3">: {{ $catatan }}</td>
            </tr>
        @endif
    </table>

    @if ($showSummary)
        <div class="section-head">Ringkasan per Tipe Unit</div>
        <table class="data">
            <thead>
                <tr>
                    <th style="width: 34px;">No</th>
                    <th style="width: 90px;">Kode Item</th>
                    <th>Nama Motor</th>
                    <th style="width: 110px;">Tahun Produksi</th>
                    <th style="width: 90px;">Jumlah</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($groupedSummary as $idx => $item)
                    <tr>
                        <td class="tc">{{ $idx + 1 }}</td>
                        <td class="tc nowrap">{{ $item['item_code'] }}</td>
                        <td>{{ $item['motor_name'] ?? '-' }}</td>
                        <td class="tc">{{ $item['tahun_produksi'] ?? '-' }}</td>
                        <td class="tc"><strong>{{ $item['count'] }} unit</strong></td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif

    @if (!empty($units))
        <div class="section-head">Daftar Unit</div>
        <table class="data">
            <thead>
                <tr>
                    <th style="width: 30px;">No</th>
                    <th style="width: 72px;">Kode Item</th>
                    <th>Nama Motor</th>
                    <th style="width: 52px;">Tahun</th>
                    <th style="width: 130px;">Nomor Rangka</th>
                    <th style="width: 120px;">Nomor Mesin</th>
                    <th style="width: 95px;">Status</th>
                    @if ($showDealerColumn)
                        <th style="width: 120px;">Dealer Tujuan</th>
                    @endif
                </tr>
            </thead>
            <tbody>
                @foreach ($units as $idx => $unit)
                    @php
                        $rawStatus   = $unit->status ?? '-';
                        $statusLabel = $statusLabels[$rawStatus] ?? $rawStatus;
                    @endphp
                    <tr>
                        <td class="tc">{{ $idx + 1 }}</td>
                        <td class="tc nowrap">{{ $unit->item_code ?? '-' }}</td>
                        <td>{{ $unit->motor?->market_name ?? $unit->motor?->type_description ?? '-' }}</td>
                        <td class="tc">{{ $unit->tahun_produksi ?? '-' }}</td>
                        <td class="tc nowrap">{{ $unit->nomor_rangka ?? '-' }}</td>
                        <td class="tc nowrap">{{ $unit->nomor_mesin ?? '-' }}</td>
                        <td class="tc">{{ $statusLabel }}</td>
                        @if ($showDealerColumn)
                            <td>{{ $unit->dealer?->dealer_name ?? '-' }}</td>
                        @endif
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif

    <table class="sign">
        <tr>
            <td>
                Pengirim (Main Dealer),
                <div class="space"></div>
                <span class="line">PT Hayati Pratama Mandiri</span>
            </td>
            <td>
                Penerima (Dealer Tujuan),
                <div class="space"></div>
                <span class="line">{{ $showDealerColumn ? 'Dealer Tujuan' : $dealerName }}</span>
            </td>
        </tr>
    </table>

    <div class="footer">
        Dokumen ini dicetak otomatis oleh sistem pada {{ $processedAt }}.
    </div>
</body>
</html>
