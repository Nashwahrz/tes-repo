<?php

namespace App\Services;

use App\Enums\RoleEnum;
use App\Models\KwitansiNumber;
use App\Models\LogPenjualan;
use App\Models\Pembayaran;
use App\Models\Penjualan;
use App\Models\User;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class PembayaranService
{
    public function __construct(
        protected MotorUnitService $motorUnitService
    ) {}

    public function paginate(
        int $perPage,
        User $user,
        ?string $search = null,
        ?string $metode = null
    ): LengthAwarePaginator {
        $roleName = $this->resolveRoleName($user);

        $query = Pembayaran::query()
            ->with([
                'dealer:id,dealer_name',
                'kasir:id,name,email',
                'penjualan:id,no_spk,no_faktur,fk_pembeli,fk_konsumen_stnk,stnk_sama_dengan_ktp,fk_motor_unit,total_bayar,status,tanggal_faktur',
                'penjualan.pembeli',
                'penjualan.konsumenStnk',
                'penjualan.motorUnit:id,item_code,nomor_rangka,nomor_mesin,tahun_produksi',
                'penjualan.motorUnit.motor:item_code,market_name,type_description,color_description',
            ]);

        if ($roleName === RoleEnum::Me->value) {
            $query->whereHas('penjualan', fn ($pq) => $pq->where('fk_me', $user->id));
        } elseif ($roleName !== RoleEnum::SuperAdmin->value && $user->fk_dealer) {
            $query->where('fk_dealer', $user->fk_dealer);
        }

        if ($metode !== null && trim($metode) !== '') {
            $query->where('metode_pembayaran', strtoupper(trim($metode)));
        }

        if ($search !== null && trim($search) !== '') {
            $term = trim($search);
            $query->where(function ($q) use ($term) {
                $q->where('no_kwitansi', 'ILIKE', "%{$term}%")
                    ->orWhereHas('penjualan', function ($pq) use ($term) {
                        $pq->where('no_spk', 'ILIKE', "%{$term}%")
                            ->orWhere('no_faktur', 'ILIKE', "%{$term}%")
                            ->orWhereHas('pembeli', function ($kq) use ($term) {
                                $kq->where('konsumen_name', 'ILIKE', "%{$term}%")
                                    ->orWhere('nik', 'ILIKE', "%{$term}%");
                            });
                    });
            });
        }

        return $query->latest('id')->paginate($perPage)->withQueryString();
    }

    public function findById(int $id, User $user): ?Pembayaran
    {
        $roleName = $this->resolveRoleName($user);

        $query = Pembayaran::query()
            ->with([
                'dealer',
                'kasir:id,name,email',
                'penjualan.pembeli',
                'penjualan.konsumenStnk',
                'penjualan.motorUnit.motor',
                'penjualan.me:id,name,email',
                'penjualan.disetujuiOleh:id,name,email',
                'penjualan.diambilOleh:id,name,email',
            ]);

        if ($roleName === RoleEnum::Me->value) {
            $query->whereHas('penjualan', fn ($pq) => $pq->where('fk_me', $user->id));
        } elseif ($roleName !== RoleEnum::SuperAdmin->value && $user->fk_dealer) {
            $query->where('fk_dealer', $user->fk_dealer);
        }

        return $query->find($id);
    }

    public function findByPenjualanId(int $penjualanId, User $user): ?Pembayaran
    {
        $roleName = $this->resolveRoleName($user);

        $query = Pembayaran::query()
            ->where('fk_penjualan', $penjualanId)
            ->with([
                'dealer',
                'kasir:id,name,email',
                'penjualan.pembeli',
                'penjualan.konsumenStnk',
                'penjualan.motorUnit.motor',
                'penjualan.me:id,name,email',
                'penjualan.disetujuiOleh:id,name,email',
                'penjualan.diambilOleh:id,name,email',
            ]);

        if ($roleName === RoleEnum::Me->value) {
            $query->whereHas('penjualan', fn ($pq) => $pq->where('fk_me', $user->id));
        } elseif ($roleName !== RoleEnum::SuperAdmin->value && $user->fk_dealer) {
            $query->where('fk_dealer', $user->fk_dealer);
        }

        return $query->first();
    }

    public function cekFaktur(string $noFaktur, User $user): array
    {
        $cleanFaktur = strtoupper(trim($noFaktur));
        if ($cleanFaktur === '') {
            throw new RuntimeException('Nomor faktur wajib diisi.');
        }

        /** @var Penjualan|null $penjualan */
        $penjualan = Penjualan::query()
            ->with([
                'dealer:id,dealer_name,dealer_code,address',
                'me:id,name,email',
                'pembeli',
                'konsumenStnk',
                'motorUnit.motor',
                'pembayaran.kasir:id,name,email',
            ])
            ->whereRaw('UPPER(no_faktur) = ?', [$cleanFaktur])
            ->first();

        if (! $penjualan) {
            throw new RuntimeException("Faktur dengan nomor {$cleanFaktur} tidak ditemukan.");
        }

        $roleName = $this->resolveRoleName($user);
        if ($roleName !== RoleEnum::SuperAdmin->value && $user->fk_dealer && (int) $penjualan->fk_dealer !== (int) $user->fk_dealer) {
            throw new RuntimeException('Anda tidak memiliki akses ke faktur milik dealer lain.');
        }

        return [
            'fk_penjualan'   => $penjualan->id,
            'no_faktur'      => $penjualan->no_faktur,
            'no_spk'         => $penjualan->no_spk,
            'tanggal_faktur' => $penjualan->tanggal_faktur,
            'status'         => $penjualan->status,
            'siap_bayar'     => $penjualan->status === Penjualan::STATUS_MENUNGGU_PEMBAYARAN && ! $penjualan->pembayaran,
            'harga_otr'      => $penjualan->harga_otr,
            'diskon'         => $penjualan->diskon,
            'total_tagihan'  => $penjualan->total_bayar,
            'dealer'         => $penjualan->dealer,
            'pembeli'              => $penjualan->pembeli,
            'stnk_sama_dengan_ktp' => $penjualan->stnk_sama_dengan_ktp,
            'konsumen_stnk'        => $penjualan->konsumenStnk,
            'motor_unit'           => $penjualan->motorUnit,
            'pembayaran'     => $penjualan->pembayaran,
        ];
    }

    public function payByFaktur(array $data, User $user): Pembayaran
    {
        $cleanFaktur = strtoupper(trim((string) ($data['no_faktur'] ?? '')));
        if ($cleanFaktur === '') {
            throw new RuntimeException('Nomor faktur wajib diisi.');
        }

        $penjualanId = Penjualan::query()
            ->whereRaw('UPPER(no_faktur) = ?', [$cleanFaktur])
            ->value('id');

        if (! $penjualanId) {
            throw new RuntimeException("Faktur dengan nomor {$cleanFaktur} tidak ditemukan.");
        }

        return $this->pay((int) $penjualanId, $data, $user);
    }

    public function pay(int $penjualanId, array $data, User $user): Pembayaran
    {
        return DB::transaction(function () use ($penjualanId, $data, $user): Pembayaran {
            /** @var Penjualan|null $penjualan */
            $penjualan = Penjualan::query()->where('id', $penjualanId)->lockForUpdate()->first();
            if (! $penjualan) {
                throw new RuntimeException('Data transaksi penjualan tidak ditemukan.');
            }

            $roleName = $this->resolveRoleName($user);
            if ($roleName !== RoleEnum::SuperAdmin->value && $user->fk_dealer && (int) $penjualan->fk_dealer !== (int) $user->fk_dealer) {
                throw new RuntimeException('Anda tidak memiliki akses ke transaksi penjualan milik dealer lain.');
            }

            if ($penjualan->status !== Penjualan::STATUS_MENUNGGU_PEMBAYARAN) {
                throw new RuntimeException("Transaksi {$penjualan->no_spk} belum dapat dibayar karena berstatus {$penjualan->status} (harus MENUNGGU_PEMBAYARAN setelah take unit & terbit faktur).");
            }

            if (empty($penjualan->no_faktur)) {
                throw new RuntimeException("Transaksi {$penjualan->no_spk} belum memiliki nomor faktur.");
            }

            if (Pembayaran::where('fk_penjualan', $penjualan->id)->exists()) {
                throw new RuntimeException("Transaksi {$penjualan->no_spk} sudah memiliki data pembayaran.");
            }

            $totalTagihan = round((float) $penjualan->total_bayar, 2);
            $jumlahBayar  = round((float) $data['jumlah_bayar'], 2);

            if ($jumlahBayar < $totalTagihan) {
                throw new RuntimeException('Jumlah bayar kurang dari total tagihan (Rp ' . number_format($totalTagihan, 0, ',', '.') . ').');
            }

            $metode    = strtoupper(trim((string) $data['metode_pembayaran']));
            $kembalian = $metode === Penjualan::METODE_CASH
                ? round(max(0, $jumlahBayar - $totalTagihan), 2)
                : 0.00;

            /** @var KwitansiNumber|null $kwitansiNumber */
            $kwitansiNumber = KwitansiNumber::query()
                ->where('fk_dealer', $penjualan->fk_dealer)
                ->where('status', KwitansiNumber::STATUS_TERSEDIA)
                ->orderBy('nomor_urut')
                ->lockForUpdate()
                ->first();

            if (! $kwitansiNumber) {
                throw new RuntimeException('Nomor kwitansi untuk dealer ini belum di-generate atau sudah habis. Silakan hubungi Super Admin.');
            }

            $noKwitansi = $kwitansiNumber->no_kwitansi;
            $now        = now();

            $pembayaran = Pembayaran::create([
                'no_kwitansi'       => $noKwitansi,
                'fk_penjualan'      => $penjualan->id,
                'fk_dealer'         => $penjualan->fk_dealer,
                'fk_kasir'          => $user->id,
                'metode_pembayaran' => $metode,
                'total_tagihan'     => $totalTagihan,
                'jumlah_bayar'      => $jumlahBayar,
                'kembalian'         => $kembalian,
                'bukti_transfer'    => $data['bukti_transfer'] ?? null,
                'tanggal_bayar'     => $now,
                'catatan'           => $data['catatan'] ?? null,
            ]);

            $kwitansiNumber->update([
                'status'        => KwitansiNumber::STATUS_TERPAKAI,
                'fk_pembayaran' => $pembayaran->id,
                'used_by'       => $user->id,
                'used_at'       => $now,
            ]);

            $this->motorUnitService->sellUnit(
                unitId: (int) $penjualan->fk_motor_unit,
                userId: $user->id,
                catatan: "Pembayaran lunas di kasir ({$noKwitansi} / {$penjualan->no_faktur})",
            );

            $penjualan->update([
                'status' => Penjualan::STATUS_SELESAI,
            ]);

            LogPenjualan::create([
                'fk_penjualan' => $penjualan->id,
                'fk_dealer'    => $penjualan->fk_dealer,
                'no_spk'       => $penjualan->no_spk,
                'no_faktur'    => $penjualan->no_faktur,
                'aksi'         => LogPenjualan::AKSI_DIBAYAR,
                'status_awal'  => Penjualan::STATUS_MENUNGGU_PEMBAYARAN,
                'status_akhir' => Penjualan::STATUS_SELESAI,
                'user_id'      => $user->id,
                'catatan'      => $data['catatan'] ?? "Pembayaran lunas ({$metode}) - Kwitansi {$noKwitansi}",
                'created_at'   => $now,
            ]);

            return $pembayaran->fresh([
                'dealer:id,dealer_name,address',
                'kasir:id,name,email',
                'penjualan.pembeli',
                'penjualan.konsumenStnk',
                'penjualan.motorUnit.motor',
                'penjualan.me:id,name,email',
            ]);
        });
    }

    private function resolveRoleName(User $user): ?string
    {
        return $user->relationLoaded('role')
            ? $user->role?->role_name
            : $user->role()->value('role_name');
    }
}
