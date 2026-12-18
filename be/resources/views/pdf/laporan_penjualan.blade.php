<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Laporan Penjualan Unit Motor</title>
    <style>
        @page { margin: 22px 26px; }
        body {
            font-family: Helvetica, Arial, sans-serif;
            font-size: 9px;
            color: #111111;
            margin: 0;
            padding: 0;
        }
        table { width: 100%; border-collapse: collapse; }
        th, td { vertical-align: top; }

        .header td { vertical-align: middle; }
        .header .logo { width: 52px; }
        .header .logo img { width: 44px; }
        .header .title { font-size: 15px; font-weight: bold; }
        .header .sub { font-size: 9px; color: #333333; margin-top: 2px; }
        .header .right { text-align: right; font-size: 8.5px; color: #333333; }
        .rule { border-top: 2px solid #000000; margin: 7px 0 9px 0; }

        .summary-grid { margin-bottom: 10px; }
        .summary-grid td {
            border: 1px solid #000000;
            padding: 6px 8px;
            width: 33.33%;
        }
        .summary-grid .lbl { font-size: 8px; color: #444444; }
        .summary-grid .val { font-size: 10.5px; font-weight: bold; margin-top: 2px; }

        .data th {
            border: 1px solid #000000;
            background-color: #e5e5e5;
            padding: 5px 5px;
            font-size: 8.5px;
            text-align: center;
        }
        .data td {
            border: 1px solid #000000;
            padding: 5px;
            font-size: 8.5px;
        }
        .data tr.total-row td {
            background-color: #f3f3f3;
            font-weight: bold;
        }
        .tc { text-align: center; }
        .tr { text-align: right; }
        .nowrap { white-space: nowrap; }
    </style>
</head>
<body>
    @php
        $logoPath   = public_path('images/logo.png');
        $logoBase64 = is_file($logoPath) ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath)) : null;
        $periode    = (! empty($filters['tanggal_dari']) || ! empty($filters['tanggal_sampai']))
            ? ($filters['tanggal_dari'] ?? '-') . ' s/d ' . ($filters['tanggal_sampai'] ?? '-')
            : 'Semua Periode';

        $uniqueDealers = $rows->pluck('dealer.dealer_name')->filter()->unique()->values();
        $singleDealer  = $uniqueDealers->count() === 1 ? $uniqueDealers->first() : null;
        $showDealerCol = $singleDealer === null;
        $colspanTotal  = $showDealerCol ? 7 : 6;
    @endphp

    <table class="header">
        <tr>
            @if ($logoBase64)
                <td class="logo"><img src="{{ $logoBase64 }}" alt="Logo"></td>
            @endif
            <td>
                <div class="title">LAPORAN PENJUALAN UNIT MOTOR</div>
                <div class="sub">
                    @if ($singleDealer)
                        Dealer: <strong>{{ $singleDealer }}</strong> &middot;
                    @endif
                    Periode: {{ $periode }} &middot; Dicetak oleh: {{ $user?->name ?? '-' }}
                </div>
            </td>
            <td class="right">
                Tanggal Cetak: {{ now()->format('d/m/Y H:i') }}
            </td>
        </tr>
    </table>

    <div class="rule"></div>

    <table class="summary-grid">
        <tr>
            <td>
                <div class="lbl">Ringkasan Transaksi</div>
                <div class="val">{{ number_format($summary['total_transaksi']) }} Transaksi</div>
                <div class="lbl" style="margin-top: 2px;">Selesai: {{ $summary['total_selesai'] }} &middot; Proses: {{ $summary['total_dalam_proses'] }} &middot; Batal: {{ $summary['total_dibatalkan'] }}</div>
            </td>
            <td>
                <div class="lbl">Verifikasi ADH (Transaksi Lunas)</div>
                <div class="val">Sudah: {{ $summary['total_terverifikasi_adh'] }} &middot; Belum: {{ $summary['total_belum_verifikasi_adh'] }}</div>
                <div class="lbl" style="margin-top: 2px;">Total transaksi lunas: {{ $summary['total_selesai'] }}</div>
            </td>
            <td>
                <div class="lbl">Rekap Pembayaran &amp; Omset Lunas</div>
                <div class="val">Rp {{ number_format($summary['total_omset'], 0, ',', '.') }}</div>
                <div class="lbl" style="margin-top: 2px;">
                    Cash ({{ $summary['jumlah_cash'] }}): Rp {{ number_format($summary['total_cash'], 0, ',', '.') }} &middot;
                    Transfer ({{ $summary['jumlah_transfer'] }}): Rp {{ number_format($summary['total_transfer'], 0, ',', '.') }}
                </div>
            </td>
        </tr>
    </table>

    <table class="data">
        <thead>
            <tr>
                <th style="width: 24px;">No</th>
                <th style="width: 60px;">Tanggal</th>
                @if ($showDealerCol)
                    <th style="width: 85px;">Dealer</th>
                @endif
                <th style="width: 132px;">No. SPK / Faktur</th>
                <th style="width: 72px;">No. Kwitansi</th>
                <th>Pembeli</th>
                <th>Unit Motor</th>
                <th style="width: 74px;">Harga OTR</th>
                <th style="width: 58px;">Diskon</th>
                <th style="width: 76px;">Total Bayar</th>
                <th style="width: 52px;">Metode</th>
                <th style="width: 92px;">Status / ADH</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($rows as $i => $row)
                @php
                    $motorName = $row->motorUnit?->motor?->market_name ?? $row->motorUnit?->motor?->type_description ?? '-';
                @endphp
                <tr>
                    <td class="tc">{{ $i + 1 }}</td>
                    <td class="tc">{{ $row->tanggal_penjualan?->format('d/m/Y') ?? '-' }}</td>
                    @if ($showDealerCol)
                        <td>{{ $row->dealer?->dealer_name ?? '-' }}</td>
                    @endif
                    <td>
                        <strong class="nowrap">{{ $row->no_spk }}</strong><br>
                        <span class="nowrap">{{ $row->no_faktur ?? '-' }}</span>
                    </td>
                    <td class="tc nowrap">{{ $row->pembayaran?->no_kwitansi ?? '-' }}</td>
                    <td>{{ $row->pembeli?->konsumen_name ?? '-' }}</td>
                    <td>
                        {{ $motorName }}<br>
                        <span style="font-size: 7.5px; color: #444;">{{ $row->motorUnit?->nomor_mesin ?? '-' }}</span>
                    </td>
                    <td class="tr nowrap">{{ number_format((float) $row->harga_otr, 0, ',', '.') }}</td>
                    <td class="tr nowrap">{{ number_format((float) $row->diskon, 0, ',', '.') }}</td>
                    <td class="tr nowrap"><strong>{{ number_format((float) $row->total_bayar, 0, ',', '.') }}</strong></td>
                    <td class="tc">{{ $row->pembayaran?->metode_pembayaran ?? '-' }}</td>
                    <td class="tc">
                        <strong>{{ $row->status }}</strong><br>
                        <span style="font-size: 7.5px;">ADH: {{ $row->status_adh === 'TERVERIFIKASI_ADH' ? 'Terverifikasi' : 'Belum Verifikasi' }}</span>
                    </td>
                </tr>
            @empty
                <tr>
                    <td colspan="{{ $showDealerCol ? 12 : 11 }}" class="tc">Tidak ada data penjualan pada filter yang dipilih.</td>
                </tr>
            @endforelse

            @if ($rows->isNotEmpty())
                <tr class="total-row">
                    <td colspan="{{ $colspanTotal }}" class="tr">TOTAL (TRANSAKSI AKTIF / OMSET LUNAS)</td>
                    <td class="tr nowrap">{{ number_format($summary['total_harga_otr'], 0, ',', '.') }}</td>
                    <td class="tr nowrap">{{ number_format($summary['total_diskon'], 0, ',', '.') }}</td>
                    <td class="tr nowrap">Rp {{ number_format($summary['total_omset'], 0, ',', '.') }}</td>
                    <td colspan="2"></td>
                </tr>
            @endif
        </tbody>
    </table>
</body>
</html>
