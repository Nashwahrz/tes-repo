<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Laporan Distribusi Unit Motor</title>
    <style>
        body {
            font-family: DejaVu Sans, Arial, sans-serif;
            font-size: 11px;
            color: #1f2937;
            margin: 0;
            padding: 16px;
        }
        .header {
            border-bottom: 2px solid #0f172a;
            padding-bottom: 10px;
            margin-bottom: 14px;
        }
        .header h1 {
            margin: 0 0 4px 0;
            font-size: 16px;
            color: #0f172a;
        }
        .header p {
            margin: 0;
            font-size: 10px;
            color: #475569;
        }
        .meta-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }
        .meta-table td {
            padding: 4px 6px;
            border: 1px solid #cbd5e1;
            font-size: 10px;
        }
        .meta-label {
            background-color: #f1f5f9;
            font-weight: bold;
            width: 18%;
        }
        h2 {
            font-size: 12px;
            margin: 14px 0 6px 0;
            color: #0f172a;
            border-left: 3px solid #0f172a;
            padding-left: 6px;
        }
        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 12px;
        }
        table.data-table th,
        table.data-table td {
            border: 1px solid #cbd5e1;
            padding: 4px 6px;
            text-align: left;
            font-size: 9.5px;
        }
        table.data-table th {
            background-color: #f1f5f9;
            font-weight: bold;
        }
        .footer {
            margin-top: 16px;
            font-size: 9px;
            color: #64748b;
            text-align: right;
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
    @endphp

    <div class="header">
        <h1>Laporan Distribusi Unit Motor</h1>
        <p>PT Hayati Pratama Mandiri</p>
    </div>

    <table class="meta-table">
        <tr>
            <td class="meta-label">Dealer Tujuan</td>
            <td><strong>{{ $dealerName }}</strong></td>
            <td class="meta-label">Waktu Proses</td>
            <td>{{ $processedAt }}</td>
        </tr>
        <tr>
            <td class="meta-label">Total Unit</td>
            <td @if (empty($batchCode)) colspan="3" @endif><strong>{{ $totalUnits }} unit</strong></td>
            @if (!empty($batchCode))
                <td class="meta-label">Nomor Batch</td>
                <td><strong>{{ $batchCode }}</strong></td>
            @endif
        </tr>
        @if (!empty($catatan))
            <tr>
                <td class="meta-label">Catatan</td>
                <td colspan="3">{{ $catatan }}</td>
            </tr>
        @endif
    </table>

    @if ($showSummary)
        <h2>Ringkasan per Tipe Unit</h2>
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 6%;">No</th>
                    <th>Kode Item</th>
                    <th>Nama Motor</th>
                    <th style="width: 14%;">Tahun Produksi</th>
                    <th style="width: 12%;">Jumlah</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($groupedSummary as $idx => $item)
                    <tr>
                        <td>{{ $idx + 1 }}</td>
                        <td>{{ $item['item_code'] }}</td>
                        <td>{{ $item['motor_name'] ?? '-' }}</td>
                        <td>{{ $item['tahun_produksi'] ?? '-' }}</td>
                        <td>{{ $item['count'] }} unit</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif

    @if (!empty($units))
        <h2>Daftar Unit</h2>
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 5%;">No</th>
                    <th>Kode Item</th>
                    <th>Nama Motor</th>
                    <th style="width: 7%;">Tahun</th>
                    <th>Nomor Rangka</th>
                    <th>Nomor Mesin</th>
                    <th style="width: 14%;">Status</th>
                    @if ($showDealerColumn)
                        <th>Dealer Tujuan</th>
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
                        <td>{{ $idx + 1 }}</td>
                        <td>{{ $unit->item_code ?? '-' }}</td>
                        <td>{{ $unit->motor?->market_name ?? $unit->motor?->type_description ?? '-' }}</td>
                        <td>{{ $unit->tahun_produksi ?? '-' }}</td>
                        <td>{{ $unit->nomor_rangka ?? '-' }}</td>
                        <td>{{ $unit->nomor_mesin ?? '-' }}</td>
                        <td>{{ $statusLabel }}</td>
                        @if ($showDealerColumn)
                            <td>{{ $unit->dealer?->dealer_name ?? '-' }}</td>
                        @endif
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif

    <div class="footer">
        Dicetak pada {{ $processedAt }}
    </div>
</body>
</html>
