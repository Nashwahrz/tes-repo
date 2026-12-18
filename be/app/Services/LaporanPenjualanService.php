<?php

namespace App\Services;

use App\Enums\RoleEnum;
use App\Models\Penjualan;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

class LaporanPenjualanService
{
    public function getReport(int $perPage, array $filters, User $user): array
    {
        $baseQuery = $this->buildFilteredQuery($filters, $user);

        $summary = $this->computeSummary(clone $baseQuery);

        $items = (clone $baseQuery)
            ->with([
                'dealer:id,dealer_name,dealer_code',
                'me:id,name,email',
                'pembeli',
                'konsumenStnk',
                'motorUnit:id,dealer_id,item_code,nomor_rangka,nomor_mesin,tahun_produksi,status',
                'motorUnit.motor:item_code,market_name,type_description,color_description',
                'pembayaran:id,fk_penjualan,fk_kasir,no_kwitansi,metode_pembayaran,total_tagihan,jumlah_bayar,kembalian,tanggal_bayar',
                'pembayaran.kasir:id,name,email',
                'disetujuiOleh:id,name,email',
                'diverifikasiAdhOleh:id,name,email',
            ])
            ->latest('id')
            ->paginate($perPage)
            ->withQueryString();

        return [
            'summary' => $summary,
            'items'   => $items,
        ];
    }

    public function getExportData(array $filters, User $user): array
    {
        $baseQuery = $this->buildFilteredQuery($filters, $user);

        $summary = $this->computeSummary(clone $baseQuery);

        /** @var Collection<int, Penjualan> $rows */
        $rows = (clone $baseQuery)
            ->with([
                'dealer:id,dealer_name,dealer_code,address',
                'me:id,name,email',
                'pembeli',
                'konsumenStnk',
                'motorUnit:id,dealer_id,item_code,nomor_rangka,nomor_mesin,tahun_produksi,status',
                'motorUnit.motor:item_code,market_name,type_description,color_description',
                'pembayaran:id,fk_penjualan,fk_kasir,no_kwitansi,metode_pembayaran,total_tagihan,jumlah_bayar,kembalian,tanggal_bayar',
                'pembayaran.kasir:id,name,email',
                'disetujuiOleh:id,name,email',
                'diverifikasiAdhOleh:id,name,email',
            ])
            ->latest('id')
            ->get();

        return [
            'summary' => $summary,
            'rows'    => $rows,
        ];
    }

    private function buildFilteredQuery(array $filters, User $user): Builder
    {
        $roleName = $this->resolveRoleName($user);
        $query    = Penjualan::query();

        if ($roleName === RoleEnum::Me->value) {
            $query->where('fk_me', $user->id);
        } elseif (! in_array($roleName, [RoleEnum::SuperAdmin->value, RoleEnum::Owner->value], true)) {
            if ($user->fk_dealer) {
                $query->where('fk_dealer', $user->fk_dealer);
            } else {
                $query->whereRaw('1 = 0');
            }
        } elseif (! empty($filters['fk_dealer'])) {
            $query->where('fk_dealer', (int) $filters['fk_dealer']);
        }

        if (! empty($filters['fk_me'])) {
            $query->where('fk_me', (int) $filters['fk_me']);
        }

        if (! empty($filters['tanggal_dari'])) {
            $query->whereDate('tanggal_penjualan', '>=', $filters['tanggal_dari']);
        }

        if (! empty($filters['tanggal_sampai'])) {
            $query->whereDate('tanggal_penjualan', '<=', $filters['tanggal_sampai']);
        }

        if (! empty($filters['status'])) {
            $query->where('status', strtoupper(trim((string) $filters['status'])));
        }

        if (! empty($filters['status_adh'])) {
            $query->where('status_adh', strtoupper(trim((string) $filters['status_adh'])));
        }

        if (! empty($filters['metode_pembayaran'])) {
            $metode = strtoupper(trim((string) $filters['metode_pembayaran']));
            $query->whereHas('pembayaran', fn ($pq) => $pq->where('metode_pembayaran', $metode));
        }

        if (! empty($filters['search']) && trim((string) $filters['search']) !== '') {
            $term = trim((string) $filters['search']);
            $query->where(function ($q) use ($term) {
                $q->where('no_spk', 'ILIKE', "%{$term}%")
                    ->orWhere('no_faktur', 'ILIKE', "%{$term}%")
                    ->orWhereHas('pembeli', function ($kq) use ($term) {
                        $kq->where('konsumen_name', 'ILIKE', "%{$term}%")
                            ->orWhere('nik', 'ILIKE', "%{$term}%");
                    })
                    ->orWhereHas('motorUnit', function ($uq) use ($term) {
                        $uq->where('nomor_rangka', 'ILIKE', "%{$term}%")
                            ->orWhere('nomor_mesin', 'ILIKE', "%{$term}%")
                            ->orWhere('item_code', 'ILIKE', "%{$term}%");
                    })
                    ->orWhereHas('pembayaran', function ($pq) use ($term) {
                        $pq->where('no_kwitansi', 'ILIKE', "%{$term}%");
                    });
            });
        }

        return $query;
    }

    private function computeSummary(Builder $baseQuery): array
    {
        $rows = (clone $baseQuery)
            ->with('pembayaran:id,fk_penjualan,metode_pembayaran,total_tagihan')
            ->get([
                'id',
                'status',
                'status_adh',
                'harga_otr',
                'diskon',
                'total_bayar',
            ]);

        $totalTransaksi = $rows->count();
        $selesaiRows    = $rows->where('status', Penjualan::STATUS_SELESAI);
        $batalRows      = $rows->where('status', Penjualan::STATUS_DIBATALKAN);
        $aktifRows      = $rows->where('status', '!=', Penjualan::STATUS_DIBATALKAN);

        $totalTerverifikasiAdh = $selesaiRows->where('status_adh', Penjualan::STATUS_ADH_TERVERIFIKASI)->count();
        $totalBelumAdh         = $selesaiRows->where('status_adh', '!=', Penjualan::STATUS_ADH_TERVERIFIKASI)->count();

        $totalCash     = 0.0;
        $totalTransfer = 0.0;
        $countCash     = 0;
        $countTransfer = 0;

        foreach ($selesaiRows as $row) {
            $metode = $row->pembayaran?->metode_pembayaran;
            $nilai  = (float) ($row->pembayaran?->total_tagihan ?? $row->total_bayar);
            if ($metode === Penjualan::METODE_CASH) {
                $totalCash += $nilai;
                $countCash++;
            } elseif ($metode === Penjualan::METODE_TRANSFER) {
                $totalTransfer += $nilai;
                $countTransfer++;
            }
        }

        return [
            'total_transaksi'             => $totalTransaksi,
            'total_selesai'               => $selesaiRows->count(),
            'total_dalam_proses'          => $aktifRows->count() - $selesaiRows->count(),
            'total_dibatalkan'            => $batalRows->count(),
            'total_terverifikasi_adh'     => $totalTerverifikasiAdh,
            'total_belum_verifikasi_adh'  => $totalBelumAdh,
            'total_harga_otr'             => round((float) $aktifRows->sum('harga_otr'), 2),
            'total_diskon'                => round((float) $aktifRows->sum('diskon'), 2),
            'total_omset'                 => round((float) $selesaiRows->sum('total_bayar'), 2),
            'jumlah_cash'                 => $countCash,
            'total_cash'                  => round($totalCash, 2),
            'jumlah_transfer'             => $countTransfer,
            'total_transfer'              => round($totalTransfer, 2),
        ];
    }

    private function resolveRoleName(User $user): ?string
    {
        return $user->relationLoaded('role')
            ? $user->role?->role_name
            : $user->role()->value('role_name');
    }
}
