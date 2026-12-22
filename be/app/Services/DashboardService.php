<?php

namespace App\Services;

use App\Enums\RoleEnum;
use App\Enums\StatusKonsumen;
use App\Enums\StatusUser;
use App\Models\Dealer;
use App\Models\Konsumen;
use App\Models\KwitansiNumber;
use App\Models\MotorDistribution;
use App\Models\MotorStock;
use App\Models\MotorUnit;
use App\Models\Pembayaran;
use App\Models\Penjualan;
use App\Models\TempKonsumen;
use App\Models\TempMotorPrice;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class DashboardService
{
    public function totalTransaksiPenjualan(array $filters, User $user): array
    {
        $query = $this->basePenjualanQuery($filters, $user)
            ->where('status', Penjualan::STATUS_SELESAI);

        if (! empty($filters['fk_motor_unit'])) {
            $query->where('fk_motor_unit', (int) $filters['fk_motor_unit']);
        }

        if (! empty($filters['item_code'])) {
            $itemCode = strtoupper(trim((string) $filters['item_code']));
            $query->whereHas('motorUnit', fn ($q) => $q->where('item_code', $itemCode));
        }

        $totalPenjualan = (clone $query)->count();
        $totalHargaOtr  = (float) (clone $query)->sum('harga_otr');
        $totalBayar     = (float) (clone $query)->sum('total_bayar');

        return [
            'total_penjualan' => $totalPenjualan,
            'total_harga'     => round($totalHargaOtr, 2),
            'total_bayar'     => round($totalBayar, 2),
            'filter'          => [
                'tanggal_dari'   => $filters['tanggal_dari'] ?? null,
                'tanggal_sampai' => $filters['tanggal_sampai'] ?? null,
                'fk_motor_unit'  => ! empty($filters['fk_motor_unit']) ? (int) $filters['fk_motor_unit'] : null,
                'item_code'      => ! empty($filters['item_code']) ? strtoupper(trim((string) $filters['item_code'])) : null,
                'fk_dealer'      => $this->resolvedDealerFilter($filters, $user),
            ],
        ];
    }

    public function totalOmzet(array $filters, User $user): array
    {
        $query = $this->basePenjualanQuery($filters, $user)
            ->with(['motorPrice:id,harga_kosong,bbn_tnkb_hitam,bbn_tnkb_merah'])
            ->where('status', Penjualan::STATUS_SELESAI);

        if (! empty($filters['item_code'])) {
            $itemCode = strtoupper(trim((string) $filters['item_code']));
            $query->whereHas('motorUnit', fn ($q) => $q->where('item_code', $itemCode));
        }

        $rows = $query->get(['id', 'fk_motor_price', 'jenis_bbn', 'harga_otr', 'diskon', 'total_bayar']);

        $totalHargaKosong = 0.0;
        $totalBbnHitam    = 0.0;
        $totalBbnMerah    = 0.0;
        $totalSemua       = 0.0;
        $totalDiskon      = 0.0;

        foreach ($rows as $row) {
            $price = $row->motorPrice;
            $kosong = (float) ($price?->harga_kosong ?? 0);
            $totalHargaKosong += $kosong;

            if ($row->jenis_bbn === 'MERAH') {
                $totalBbnMerah += (float) ($price?->bbn_tnkb_merah ?? max(0, (float) $row->harga_otr - $kosong));
            } else {
                $totalBbnHitam += (float) ($price?->bbn_tnkb_hitam ?? max(0, (float) $row->harga_otr - $kosong));
            }

            $totalDiskon += (float) $row->diskon;
            $totalSemua  += (float) $row->total_bayar;
        }

        return [
            'total_unit'         => $rows->count(),
            'total_harga_kosong' => round($totalHargaKosong, 2),
            'total_bbn_hitam'    => round($totalBbnHitam, 2),
            'total_bbn_merah'    => round($totalBbnMerah, 2),
            'total_diskon'       => round($totalDiskon, 2),
            'total_semua'        => round($totalSemua, 2),
            'filter'             => [
                'tanggal_dari'   => $filters['tanggal_dari'] ?? null,
                'tanggal_sampai' => $filters['tanggal_sampai'] ?? null,
                'item_code'      => ! empty($filters['item_code']) ? strtoupper(trim((string) $filters['item_code'])) : null,
                'fk_dealer'      => $this->resolvedDealerFilter($filters, $user),
            ],
        ];
    }

    public function totalDealer(): array
    {
        return [
            'total_dealer' => Dealer::withoutGlobalScopes()->count(),
        ];
    }

    public function totalAkun(array $filters, User $user): array
    {
        $dealerId = $this->resolvedDealerFilter($filters, $user);
        $query    = User::query();

        if ($dealerId !== null) {
            $query->where('fk_dealer', $dealerId);
        } elseif (! $this->isCrossDealerRole($user)) {
            $query->whereRaw('1 = 0');
        }

        $aktif    = (clone $query)->where('status', StatusUser::Aktif->value)->count();
        $pending  = (clone $query)->where('status', StatusUser::Pending->value)->count();
        $nonaktif = (clone $query)->where('status', StatusUser::Nonaktif->value)->count();
        $ditolak  = (clone $query)->where('status', StatusUser::Ditolak->value)->count();

        return [
            'aktif'    => $aktif,
            'pending'  => $pending,
            'nonaktif' => $nonaktif,
            'ditolak'  => $ditolak,
            'total'    => $aktif + $pending + $nonaktif + $ditolak,
        ];
    }

    public function totalKonsumen(array $filters, User $user): array
    {
        $roleName = $user->relationLoaded('role')
            ? $user->role?->role_name
            : $user->role()->value('role_name');

        $dealerId      = $this->resolvedDealerFilter($filters, $user);
        $isCrossDealer = $this->isCrossDealerRole($user);

        $tempQuery     = TempKonsumen::query();
        $konsumenQuery = Konsumen::query();

        if ($roleName === RoleEnum::Me->value) {
            $tempQuery->where('fk_me', $user->id);
            $konsumenQuery->whereHas('konsumenMes', fn ($q) => $q->where('fk_me', $user->id));
        } elseif ($dealerId !== null) {
            $tempQuery->whereHas('me', fn ($q) => $q->where('fk_dealer', $dealerId));
            $konsumenQuery->whereHas('konsumenMes.me', fn ($q) => $q->where('fk_dealer', $dealerId));
        } elseif (! $isCrossDealer) {
            $tempQuery->whereRaw('1 = 0');
            $konsumenQuery->whereRaw('1 = 0');
        }

        $menunggu = (clone $tempQuery)->where('status', StatusKonsumen::Pending->value)->count();
        $revisi   = (clone $tempQuery)->where('status', StatusKonsumen::Revisi->value)->count();
        $ditolak  = (clone $tempQuery)->where('status', StatusKonsumen::Ditolak->value)->count();
        $diterima = (clone $konsumenQuery)->count();

        return [
            'menunggu' => $menunggu,
            'diterima' => $diterima,
            'ditolak'  => $ditolak,
            'revisi'   => $revisi,
            'total'    => $menunggu + $diterima + $ditolak + $revisi,
        ];
    }

    public function diskon(array $filters, User $user): array
    {
        $query = $this->basePenjualanQuery($filters, $user)
            ->where('status', Penjualan::STATUS_SELESAI);

        $totalTransaksi = (clone $query)->count();
        $totalDiskon    = (float) (clone $query)->sum('diskon');
        $rataRataDiskon = $totalTransaksi > 0 ? ($totalDiskon / $totalTransaksi) : 0.0;

        $denganDiskonQuery   = (clone $query)->where('diskon', '>', 0);
        $transaksiDenganDisk = $denganDiskonQuery->count();
        $rataRataDiberikan   = $transaksiDenganDisk > 0 ? ((float) $denganDiskonQuery->sum('diskon') / $transaksiDenganDisk) : 0.0;

        return [
            'total_transaksi'              => $totalTransaksi,
            'transaksi_dengan_diskon'      => $transaksiDenganDisk,
            'total_diskon'                 => round($totalDiskon, 2),
            'rata_rata_diskon'             => round($rataRataDiskon, 2),
            'rata_rata_diskon_diberikan'   => round($rataRataDiberikan, 2),
        ];
    }

    public function totalDistribusiUnit(array $filters, User $user): array
    {
        $dealerId = $this->resolvedDealerFilter($filters, $user);
        $query    = MotorDistribution::query();

        if ($dealerId !== null) {
            $query->where('dealer_id', $dealerId);
        } elseif (! $this->isCrossDealerRole($user)) {
            $query->whereRaw('1 = 0');
        }

        $counts = (clone $query)
            ->select('status', DB::raw('COUNT(*) as total'))
            ->groupBy('status')
            ->pluck('total', 'status');

        return [
            'SUDAH_SAMPAI'    => (int) ($counts[MotorDistribution::STATUS_DELIVERED] ?? 0),
            'IN_TRANSIT'      => (int) ($counts[MotorDistribution::STATUS_IN_TRANSIT] ?? 0),
            'SEBAGIAN_SAMPAI' => (int) ($counts[MotorDistribution::STATUS_PARTIAL] ?? 0),
            'MENUNGGU_RETUR'  => (int) ($counts[MotorDistribution::STATUS_PENDING_RETURN] ?? 0),
            'RETUR'           => (int) ($counts[MotorDistribution::STATUS_RETURNED] ?? 0),
            'total'           => (int) $counts->sum(),
        ];
    }

    public function totalKwitansi(array $filters, User $user): array
    {
        $dealerId = $this->resolvedDealerFilter($filters, $user);
        $query    = KwitansiNumber::query();

        if ($dealerId !== null) {
            $query->where('fk_dealer', $dealerId);
        } elseif (! $this->isCrossDealerRole($user)) {
            $query->whereRaw('1 = 0');
        }

        $tersedia = (clone $query)->where('status', KwitansiNumber::STATUS_TERSEDIA)->count();
        $terpakai = (clone $query)->where('status', KwitansiNumber::STATUS_TERPAKAI)->count();

        return [
            'tersedia' => $tersedia,
            'terpakai' => $terpakai,
            'total'    => $tersedia + $terpakai,
        ];
    }

    public function totalStatusPenjualan(array $filters, User $user): array
    {
        $counts = $this->basePenjualanQuery($filters, $user)
            ->select('status', DB::raw('COUNT(*) as total'))
            ->groupBy('status')
            ->pluck('total', 'status');

        $menungguVerifikasi = (int) ($counts[Penjualan::STATUS_MENUNGGU_VERIFIKASI] ?? 0);
        $direvisi           = (int) ($counts[Penjualan::STATUS_DIREVISI] ?? 0);
        $disetujui          = (int) ($counts[Penjualan::STATUS_DISETUJUI] ?? 0);
        $takeUnit           = (int) ($counts[Penjualan::STATUS_MENUNGGU_PEMBAYARAN] ?? 0);
        $selesai            = (int) ($counts[Penjualan::STATUS_SELESAI] ?? 0);
        $dibatalkan         = (int) ($counts[Penjualan::STATUS_DIBATALKAN] ?? 0);

        return [
            'menunggu_verifikasi' => $menungguVerifikasi,
            'direvisi'            => $direvisi,
            'disetujui'           => $disetujui,
            'take_unit'           => $takeUnit,
            'selesai'             => $selesai,
            'dibatalkan'          => $dibatalkan,
            'total'               => $menungguVerifikasi + $direvisi + $disetujui + $takeUnit + $selesai + $dibatalkan,
        ];
    }

    public function trenPenjualan(array $filters, User $user): array
    {
        $periode    = strtolower(trim((string) ($filters['periode'] ?? 'harian')));
        $format     = $periode === 'bulanan' ? 'YYYY-MM' : 'YYYY-MM-DD';
        $marketName = ! empty($filters['market_name']) ? trim((string) $filters['market_name']) : null;
        $itemCode   = ! empty($filters['item_code']) ? strtoupper(trim((string) $filters['item_code'])) : null;
        $warna      = ! empty($filters['warna'])
            ? trim((string) $filters['warna'])
            : (! empty($filters['color_code']) ? trim((string) $filters['color_code']) : null);

        $detailQuery = Penjualan::query()
            ->join('motor_units as u', 'u.id', '=', 'penjualans.fk_motor_unit')
            ->join('master.motors as m', 'm.item_code', '=', 'u.item_code')
            ->where('penjualans.status', '!=', Penjualan::STATUS_DIBATALKAN);

        $dealerId = $this->resolvedDealerFilter($filters, $user);
        if ($dealerId !== null) {
            $detailQuery->where('penjualans.fk_dealer', $dealerId);
        } elseif (! $this->isCrossDealerRole($user)) {
            $detailQuery->whereRaw('1 = 0');
        }

        if (! empty($filters['tanggal_dari'])) {
            $detailQuery->whereDate('penjualans.tanggal_penjualan', '>=', $filters['tanggal_dari']);
        }
        if (! empty($filters['tanggal_sampai'])) {
            $detailQuery->whereDate('penjualans.tanggal_penjualan', '<=', $filters['tanggal_sampai']);
        }
        if ($marketName !== null) {
            $detailQuery->whereRaw('LOWER(m.market_name) = LOWER(?)', [$marketName]);
        }
        if ($itemCode !== null) {
            $detailQuery->where('m.item_code', $itemCode);
        }
        if ($warna !== null) {
            $detailQuery->where(function ($q) use ($warna) {
                $q->where('m.color_code', 'ILIKE', $warna)
                    ->orWhere('m.color_description', 'ILIKE', "%{$warna}%");
            });
        }

        $groupedByPeriode = (clone $detailQuery)
            ->selectRaw("TO_CHAR(penjualans.tanggal_penjualan, '{$format}') as periode")
            ->addSelect(
                'm.market_name',
                'm.color_code',
                'm.color_description',
                DB::raw('COUNT(penjualans.id) as jumlah_terjual'),
                DB::raw('COALESCE(SUM(penjualans.total_bayar), 0) as total_omzet')
            )
            ->groupBy(
                DB::raw("TO_CHAR(penjualans.tanggal_penjualan, '{$format}')"),
                'm.market_name',
                'm.color_code',
                'm.color_description'
            )
            ->orderBy('periode')
            ->orderBy('m.market_name')
            ->orderByDesc('jumlah_terjual')
            ->orderBy('m.color_description')
            ->get()
            ->groupBy('periode');

        $data = $groupedByPeriode
            ->map(function ($group, $key) {
                $motorRows = $group
                    ->groupBy('market_name')
                    ->map(function ($motorGroup, $motorName) {
                        $warnaRows = $motorGroup
                            ->sortByDesc('jumlah_terjual')
                            ->map(fn ($w) => [
                                'color_code'        => $w->color_code,
                                'color_description' => $w->color_description,
                                'jumlah_terjual'    => (int) $w->jumlah_terjual,
                                'total_omzet'       => round((float) $w->total_omzet, 2),
                            ])
                            ->values()
                            ->all();

                        return [
                            'market_name'    => (string) $motorName,
                            'jumlah_terjual' => (int) $motorGroup->sum('jumlah_terjual'),
                            'total_omzet'    => round((float) $motorGroup->sum('total_omzet'), 2),
                            'warna'          => $warnaRows,
                        ];
                    })
                    ->sortByDesc('jumlah_terjual')
                    ->values()
                    ->all();

                return [
                    'periode'       => (string) $key,
                    'total_terjual' => (int) $group->sum('jumlah_terjual'),
                    'total_omzet'   => round((float) $group->sum('total_omzet'), 2),
                    'motor'         => $motorRows,
                ];
            })
            ->values()
            ->all();

        return [
            'periode' => $periode === 'bulanan' ? 'bulanan' : 'harian',
            'filter'  => [
                'market_name'    => $marketName,
                'item_code'      => $itemCode,
                'warna'          => $warna,
                'tanggal_dari'   => $filters['tanggal_dari'] ?? null,
                'tanggal_sampai' => $filters['tanggal_sampai'] ?? null,
                'fk_dealer'      => $dealerId,
            ],
            'data'    => $data,
        ];
    }

    public function perbandinganDealer(array $filters): array
    {
        $query = Penjualan::query()
            ->join('master.dealers as d', 'd.id', '=', 'penjualans.fk_dealer')
            ->where('penjualans.status', '!=', Penjualan::STATUS_DIBATALKAN);

        if (! empty($filters['tanggal_dari'])) {
            $query->whereDate('penjualans.tanggal_penjualan', '>=', $filters['tanggal_dari']);
        }
        if (! empty($filters['tanggal_sampai'])) {
            $query->whereDate('penjualans.tanggal_penjualan', '<=', $filters['tanggal_sampai']);
        }

        $rows = $query
            ->select(
                'd.id as dealer_id',
                'd.dealer_name',
                'd.dealer_code',
                DB::raw('COUNT(penjualans.id) as jumlah_unit'),
                DB::raw('COALESCE(SUM(penjualans.total_bayar), 0) as total_omzet')
            )
            ->groupBy('d.id', 'd.dealer_name', 'd.dealer_code')
            ->orderByDesc('total_omzet')
            ->get()
            ->map(fn ($r) => [
                'dealer_id'   => (int) $r->dealer_id,
                'dealer_name' => $r->dealer_name,
                'dealer_code' => $r->dealer_code,
                'jumlah_unit' => (int) $r->jumlah_unit,
                'total_omzet' => round((float) $r->total_omzet, 2),
            ])
            ->values()
            ->all();

        return $rows;
    }

    public function topMotor(array $filters, User $user): array
    {
        $limit = max(1, min(20, (int) ($filters['limit'] ?? 5)));
        $query = Penjualan::query()
            ->join('motor_units as u', 'u.id', '=', 'penjualans.fk_motor_unit')
            ->join('master.motors as m', 'm.item_code', '=', 'u.item_code')
            ->where('penjualans.status', '!=', Penjualan::STATUS_DIBATALKAN);

        $dealerId = $this->resolvedDealerFilter($filters, $user);
        if ($dealerId !== null) {
            $query->where('penjualans.fk_dealer', $dealerId);
        } elseif (! $this->isCrossDealerRole($user)) {
            $query->whereRaw('1 = 0');
        }

        if (! empty($filters['tanggal_dari'])) {
            $query->whereDate('penjualans.tanggal_penjualan', '>=', $filters['tanggal_dari']);
        }
        if (! empty($filters['tanggal_sampai'])) {
            $query->whereDate('penjualans.tanggal_penjualan', '<=', $filters['tanggal_sampai']);
        }

        $topRows = (clone $query)
            ->select(
                'm.market_name',
                DB::raw('COUNT(penjualans.id) as jumlah_terjual'),
                DB::raw('COALESCE(SUM(penjualans.total_bayar), 0) as total_omzet')
            )
            ->groupBy('m.market_name')
            ->orderByDesc('jumlah_terjual')
            ->limit($limit)
            ->get();

        $marketNames = $topRows->pluck('market_name')->all();

        $warnaByMarket = empty($marketNames)
            ? collect()
            : (clone $query)
                ->whereIn('m.market_name', $marketNames)
                ->select(
                    'm.market_name',
                    'm.item_code',
                    'm.color_code',
                    'm.color_description',
                    DB::raw('COUNT(penjualans.id) as jumlah_terjual'),
                    DB::raw('COALESCE(SUM(penjualans.total_bayar), 0) as total_omzet')
                )
                ->groupBy('m.market_name', 'm.item_code', 'm.color_code', 'm.color_description')
                ->orderByDesc('jumlah_terjual')
                ->orderBy('m.color_description')
                ->get()
                ->groupBy('market_name')
                ->map(fn ($group) => $group->map(fn ($w) => [
                    'item_code'         => $w->item_code,
                    'color_code'        => $w->color_code,
                    'color_description' => $w->color_description,
                    'jumlah_terjual'    => (int) $w->jumlah_terjual,
                    'total_omzet'       => round((float) $w->total_omzet, 2),
                ])->values()->all());

        return $topRows
            ->map(fn ($r) => [
                'market_name'    => $r->market_name,
                'jumlah_terjual' => (int) $r->jumlah_terjual,
                'total_omzet'    => round((float) $r->total_omzet, 2),
                'warna'          => $warnaByMarket[$r->market_name] ?? [],
            ])
            ->values()
            ->all();
    }

    public function breakdownPembayaran(array $filters, User $user): array
    {
        $dealerId = $this->resolvedDealerFilter($filters, $user);
        $query    = Pembayaran::query();

        if ($dealerId !== null) {
            $query->where('fk_dealer', $dealerId);
        } elseif (! $this->isCrossDealerRole($user)) {
            $query->whereRaw('1 = 0');
        }

        if (! empty($filters['tanggal_dari'])) {
            $query->whereDate('tanggal_bayar', '>=', $filters['tanggal_dari']);
        }
        if (! empty($filters['tanggal_sampai'])) {
            $query->whereDate('tanggal_bayar', '<=', $filters['tanggal_sampai']);
        }

        $grouped = $query
            ->select(
                'metode_pembayaran',
                DB::raw('COUNT(*) as jumlah'),
                DB::raw('COALESCE(SUM(total_tagihan), 0) as total_nominal')
            )
            ->groupBy('metode_pembayaran')
            ->get()
            ->keyBy('metode_pembayaran');

        return [
            'CASH' => [
                'jumlah'        => (int) ($grouped[Penjualan::METODE_CASH]->jumlah ?? 0),
                'total_nominal' => round((float) ($grouped[Penjualan::METODE_CASH]->total_nominal ?? 0), 2),
            ],
            'TRANSFER' => [
                'jumlah'        => (int) ($grouped[Penjualan::METODE_TRANSFER]->jumlah ?? 0),
                'total_nominal' => round((float) ($grouped[Penjualan::METODE_TRANSFER]->total_nominal ?? 0), 2),
            ],
        ];
    }

    public function stokMotor(array $filters, User $user): array
    {
        $dealerId = $this->resolvedDealerFilter($filters, $user);
        $stockQ   = MotorStock::query();

        if ($dealerId !== null) {
            $stockQ->where('dealer_id', $dealerId);
        } elseif (! $this->isCrossDealerRole($user)) {
            $stockQ->whereRaw('1 = 0');
        }

        $soldBulanIniQ = MotorUnit::query()
            ->where('status', MotorUnit::STATUS_SOLD)
            ->whereBetween('tanggal_terjual', [now()->startOfMonth(), now()->endOfMonth()]);

        if ($dealerId !== null) {
            $soldBulanIniQ->where('dealer_id', $dealerId);
        } elseif (! $this->isCrossDealerRole($user)) {
            $soldBulanIniQ->whereRaw('1 = 0');
        }

        return [
            'tersedia'         => (int) (clone $stockQ)->sum('stok_tersedia'),
            'dalam_proses'     => (int) (clone $stockQ)->sum('stok_dalam_proses'),
            'dalam_perjalanan' => (int) (clone $stockQ)->sum('stok_dalam_perjalanan'),
            'rusak'            => (int) (clone $stockQ)->sum('stok_rusak'),
            'gudang'           => (int) (clone $stockQ)->sum('stok_gudang'),
            'terjual_bulan_ini'=> $soldBulanIniQ->count(),
            'terjual_total'    => (int) (clone $stockQ)->sum('stok_terjual'),
        ];
    }

    public function perubahanHargaPending(): array
    {
        return [
            'pending' => TempMotorPrice::where('status', TempMotorPrice::STATUS_PENDING)->count(),
        ];
    }

    public function stokMenipis(array $filters, User $user): array
    {
        $batas    = max(0, (int) ($filters['batas'] ?? 3));
        $dealerId = $this->resolvedDealerFilter($filters, $user);

        $query = MotorStock::query()
            ->with([
                'dealer:id,dealer_name,dealer_code',
                'motor:item_code,market_name,type_description,color_description',
            ])
            ->where('stok_tersedia', '<=', $batas);

        if ($dealerId !== null) {
            $query->where('dealer_id', $dealerId);
        } elseif (! $this->isCrossDealerRole($user)) {
            $query->whereRaw('1 = 0');
        }

        return [
            'batas' => $batas,
            'items' => $query->orderBy('stok_tersedia')->orderBy('dealer_id')->get()->values()->all(),
        ];
    }

    public function fakturMenungguPembayaran(int $perPage, array $filters, User $user)
    {
        $query = $this->basePenjualanQuery($filters, $user)
            ->with([
                'dealer:id,dealer_name,dealer_code',
                'me:id,name,email',
                'pembeli:id,fk_konsumen,nik,konsumen_name,phone',
                'motorUnit:id,item_code,nomor_rangka,nomor_mesin,tahun_produksi,status',
                'motorUnit.motor:item_code,market_name,type_description,color_description',
            ])
            ->where('status', Penjualan::STATUS_MENUNGGU_PEMBAYARAN);

        if (! empty($filters['search']) && trim((string) $filters['search']) !== '') {
            $term = trim((string) $filters['search']);
            $query->where(function ($q) use ($term) {
                $q->where('no_faktur', 'ILIKE', "%{$term}%")
                    ->orWhere('no_spk', 'ILIKE', "%{$term}%")
                    ->orWhereHas('pembeli', fn ($pq) => $pq->where('konsumen_name', 'ILIKE', "%{$term}%"));
            });
        }

        return $query->latest('tanggal_faktur')->paginate($perPage)->withQueryString();
    }

    private function basePenjualanQuery(array $filters, User $user): Builder
    {
        $query    = Penjualan::query();
        $dealerId = $this->resolvedDealerFilter($filters, $user);

        if ($dealerId !== null) {
            $query->where('fk_dealer', $dealerId);
        } elseif (! $this->isCrossDealerRole($user)) {
            $query->whereRaw('1 = 0');
        }

        if (! empty($filters['tanggal_dari'])) {
            $query->whereDate('tanggal_penjualan', '>=', $filters['tanggal_dari']);
        }
        if (! empty($filters['tanggal_sampai'])) {
            $query->whereDate('tanggal_penjualan', '<=', $filters['tanggal_sampai']);
        }

        return $query;
    }

    private function resolvedDealerFilter(array $filters, User $user): ?int
    {
        if ($this->isCrossDealerRole($user)) {
            return ! empty($filters['fk_dealer']) ? (int) $filters['fk_dealer'] : null;
        }

        return $user->fk_dealer ? (int) $user->fk_dealer : null;
    }

    private function isCrossDealerRole(User $user): bool
    {
        $roleName = $user->relationLoaded('role')
            ? $user->role?->role_name
            : $user->role()->value('role_name');

        return in_array($roleName, [RoleEnum::SuperAdmin->value, RoleEnum::Owner->value], true);
    }
}
