<?php

namespace App\Repositories;

use App\Enums\RoleEnum;
use App\Models\MotorStock;
use App\Models\MotorUnit;
use Carbon\Carbon;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Auth;

class MotorStockRepository
{
    /**
     * Ambil daftar stok motor terpaginasi langsung dari tabel motor_stocks.
     */
    public function index(
        int $perPage = 10,
        ?string $search = null,
        ?int $dealerId = null,
        ?string $itemCode = null,
        ?string $month = null,
        ?string $statusStok = null
    ): LengthAwarePaginator {
        return $this->indexWithSummary($perPage, $search, $dealerId, $itemCode, $month, $statusStok)['stocks'];
    }

    /**
     * Ambil daftar stok motor terpaginasi beserta SUM total tiap kolom stok dan penjualan per bulan.
     *
     * @return array{stocks: LengthAwarePaginator, summary: array<string, mixed>}
     */
    public function indexWithSummary(
        int $perPage = 10,
        ?string $search = null,
        ?int $dealerId = null,
        ?string $itemCode = null,
        ?string $month = null,
        ?string $statusStok = null
    ): array {
        $period = $this->resolveSalesMonth($month);

        $query = MotorStock::query()
            ->with([
                'motor:item_code,type_code,type_description,color_code,color_description,market_name,class',
                'dealer:id,dealer_name,address',
            ]);

        $this->applyDealerScope($query, $dealerId);

        if ($itemCode !== null && trim($itemCode) !== '') {
            $query->where('item_code', strtoupper(trim($itemCode)));
        }

        $statusStokNormalized = strtolower(trim((string) $statusStok));
        if ($statusStokNormalized === 'tersedia') {
            $query->where('stok_tersedia', '>', 0);
        } elseif ($statusStokNormalized === 'kosong') {
            $query->where('stok_tersedia', '<=', 0);
        }

        if ($search !== null && trim($search) !== '') {
            $term = trim($search);
            $query->where(function ($q) use ($term) {
                $q->where('item_code', 'ILIKE', "%{$term}%")
                    ->orWhereHas('motor', function ($mq) use ($term) {
                        $mq->where('type_code', 'ILIKE', "%{$term}%")
                            ->orWhere('market_name', 'ILIKE', "%{$term}%")
                            ->orWhere('color_description', 'ILIKE', "%{$term}%");
                    })
                    ->orWhereHas('dealer', function ($dq) use ($term) {
                        $dq->where('dealer_name', 'ILIKE', "%{$term}%");
                    });
            });
        }

        $stockSums = (clone $query)->selectRaw('
            COALESCE(SUM(stok_tersedia), 0) AS stok_tersedia,
            COALESCE(SUM(stok_dalam_proses), 0) AS stok_dalam_proses,
            COALESCE(SUM(stok_dalam_perjalanan), 0) AS stok_dalam_perjalanan,
            COALESCE(SUM(stok_rusak), 0) AS stok_rusak,
            COALESCE(SUM(stok_gudang), 0) AS stok_gudang
        ')->first();

        $soldCountsByPair = $this->getMonthlySoldCounts($period['start'], $period['end']);
        $matchingPairs    = (clone $query)->select('dealer_id', 'item_code')->get();
        $totalMonthlySold = $matchingPairs->sum(
            fn ($row) => $soldCountsByPair->get($this->pairKey($row->dealer_id, $row->item_code), 0)
        );

        $stocks = $query->latest('id')->paginate($perPage)->withQueryString();
        $periodeMeta = [
            'bulan' => $period['bulan'],
            'label' => $period['label'],
        ];

        $stocks->getCollection()->transform(function (MotorStock $stock) use ($soldCountsByPair, $periodeMeta) {
            $monthlySold = $soldCountsByPair->get($this->pairKey($stock->dealer_id, $stock->item_code), 0);
            $stock->stok_terjual = $monthlySold;
            $stock->setAttribute('periode_penjualan', $periodeMeta);

            return $stock;
        });

        return [
            'stocks'  => $stocks,
            'summary' => [
                'stok_tersedia'         => (int) ($stockSums->stok_tersedia ?? 0),
                'stok_dalam_proses'     => (int) ($stockSums->stok_dalam_proses ?? 0),
                'stok_dalam_perjalanan' => (int) ($stockSums->stok_dalam_perjalanan ?? 0),
                'stok_rusak'            => (int) ($stockSums->stok_rusak ?? 0),
                'stok_gudang'           => (int) ($stockSums->stok_gudang ?? 0),
                'stok_terjual'          => (int) $totalMonthlySold,
                'periode_penjualan'     => $periodeMeta,
            ],
        ];
    }

    /**
     * Cari baris stok motor berdasarkan ID (beserta daftar unit fisiknya).
     */
    public function findById(int|string $id, bool $withUnits = false, ?string $month = null): ?MotorStock
    {
        $query = MotorStock::query()->with(['motor', 'dealer']);
        $this->applyDealerScope($query);

        /** @var MotorStock|null $stock */
        $stock = $query->find($id);

        if ($stock) {
            $period = $this->resolveSalesMonth($month);
            $monthlySold = $stock->unitsQuery()
                ->where('status', MotorUnit::STATUS_SOLD)
                ->where(function ($q) use ($period) {
                    $q->whereBetween('tanggal_terjual', [$period['start'], $period['end']])
                        ->orWhere(function ($sub) use ($period) {
                            $sub->whereNull('tanggal_terjual')
                                ->whereBetween('updated_at', [$period['start'], $period['end']]);
                        });
                })
                ->count();

            $stock->stok_terjual = $monthlySold;
            $stock->setAttribute('periode_penjualan', [
                'bulan' => $period['bulan'],
                'label' => $period['label'],
            ]);

            if ($withUnits) {
                $units = $stock->unitsQuery()
                    ->with(['motorPrices' => fn ($q) => $q->where('status', true)->orderByDesc('tahun_produksi'), 'tempMotor.dikunciOleh:id,name,email'])
                    ->latest('id')
                    ->get();

                $stock->setRelation('units', $units);
            }
        }

        return $stock;
    }

    /**
     * Cari atau buat baris di tabel motor_stocks untuk dealer (opsional) & item_code motor tertentu.
     */
    public function findOrCreate(?int $dealerId, string $itemCode): MotorStock
    {
        return MotorStock::firstOrCreate(
            ['dealer_id' => $dealerId, 'item_code' => strtoupper(trim($itemCode))],
            ['stok_tersedia' => 0, 'stok_dalam_proses' => 0, 'stok_dalam_perjalanan' => 0, 'stok_rusak' => 0, 'stok_gudang' => 0, 'stok_terjual' => 0]
        );
    }

    /**
     * @return Collection<string, int>
     */
    private function getMonthlySoldCounts(Carbon $startOfMonth, Carbon $endOfMonth): Collection
    {
        return MotorUnit::query()
            ->where('status', MotorUnit::STATUS_SOLD)
            ->where(function ($q) use ($startOfMonth, $endOfMonth) {
                $q->whereBetween('tanggal_terjual', [$startOfMonth, $endOfMonth])
                    ->orWhere(function ($sub) use ($startOfMonth, $endOfMonth) {
                        $sub->whereNull('tanggal_terjual')
                            ->whereBetween('updated_at', [$startOfMonth, $endOfMonth]);
                    });
            })
            ->selectRaw('dealer_id, item_code, COUNT(*) as total')
            ->groupBy('dealer_id', 'item_code')
            ->get()
            ->mapWithKeys(fn ($row) => [
                $this->pairKey($row->dealer_id, $row->item_code) => (int) $row->total,
            ]);
    }

    private function pairKey(?int $dealerId, ?string $itemCode): string
    {
        return ($dealerId ?? 'null') . '|' . strtoupper(trim((string) $itemCode));
    }

    /**
     * @return array{start: Carbon, end: Carbon, bulan: string, label: string}
     */
    private function resolveSalesMonth(?string $month): array
    {
        $target = now();
        if ($month !== null && preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', trim($month))) {
            $target = Carbon::createFromFormat('Y-m', trim($month))->startOfMonth();
        }

        $bulanMap = [
            '01' => 'Januari',
            '02' => 'Februari',
            '03' => 'Maret',
            '04' => 'April',
            '05' => 'Mei',
            '06' => 'Juni',
            '07' => 'Juli',
            '08' => 'Agustus',
            '09' => 'September',
            '10' => 'Oktober',
            '11' => 'November',
            '12' => 'Desember',
        ];

        $monthNum = $target->format('m');

        return [
            'start' => $target->copy()->startOfMonth(),
            'end'   => $target->copy()->endOfMonth(),
            'bulan' => $target->format('Y-m'),
            'label' => ($bulanMap[$monthNum] ?? $monthNum) . ' ' . $target->format('Y'),
        ];
    }

    private function applyDealerScope($query, ?int $filterDealerId = null): void
    {
        if (Auth::check()) {
            $user = Auth::user();
            $roleName = $user->relationLoaded('role')
                ? $user->role?->role_name
                : $user->role()->value('role_name');

            if ($roleName !== RoleEnum::SuperAdmin->value && $user->fk_dealer) {
                $query->where('dealer_id', $user->fk_dealer);
                return;
            }
        }

        if ($filterDealerId !== null && $filterDealerId > 0) {
            $query->where('dealer_id', $filterDealerId);
        }
    }
}
