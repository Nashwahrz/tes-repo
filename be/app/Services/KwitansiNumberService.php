<?php

namespace App\Services;

use App\Enums\RoleEnum;
use App\Models\Dealer;
use App\Models\KwitansiNumber;
use App\Models\User;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class KwitansiNumberService
{
    private const MAX_BATCH_SIZE = 5000;

    public function paginate(
        int $perPage,
        User $user,
        ?int $dealerId = null,
        ?string $status = null,
        ?string $search = null
    ): LengthAwarePaginator {
        $roleName = $this->resolveRoleName($user);

        $query = KwitansiNumber::query()
            ->with([
                'dealer:id,dealer_name,dealer_code',
                'generatedBy:id,name,email',
                'usedBy:id,name,email',
                'pembayaran:id,fk_penjualan,no_kwitansi,tanggal_bayar',
            ]);

        if ($roleName !== RoleEnum::SuperAdmin->value) {
            if ($user->fk_dealer) {
                $query->where('fk_dealer', $user->fk_dealer);
            } else {
                $query->whereRaw('1 = 0');
            }
        } elseif ($dealerId !== null) {
            $query->where('fk_dealer', $dealerId);
        }

        if ($status !== null && trim($status) !== '') {
            $query->where('status', strtoupper(trim($status)));
        }

        if ($search !== null && trim($search) !== '') {
            $term = trim($search);
            $query->where(function ($q) use ($term) {
                $q->where('no_kwitansi', 'ILIKE', "%{$term}%")
                    ->orWhere('kode_dealer', 'ILIKE', "%{$term}%");
            });
        }

        return $query->orderBy('fk_dealer')->orderBy('nomor_urut')->paginate($perPage)->withQueryString();
    }

    public function summary(User $user, ?int $dealerId = null): array
    {
        $roleName = $this->resolveRoleName($user);
        $targetDealerId = $roleName === RoleEnum::SuperAdmin->value
            ? $dealerId
            : $user->fk_dealer;

        $dealersQuery = Dealer::withoutGlobalScopes()->select('id', 'dealer_name', 'dealer_code')->orderBy('id');
        if ($roleName !== RoleEnum::SuperAdmin->value) {
            if ($targetDealerId !== null) {
                $dealersQuery->where('id', $targetDealerId);
            } else {
                $dealersQuery->whereRaw('1 = 0');
            }
        } elseif ($targetDealerId !== null) {
            $dealersQuery->where('id', $targetDealerId);
        }

        return $dealersQuery->get()->map(function (Dealer $dealer) {
            $tersedia = KwitansiNumber::where('fk_dealer', $dealer->id)
                ->where('status', KwitansiNumber::STATUS_TERSEDIA)
                ->count();
            $terpakai = KwitansiNumber::where('fk_dealer', $dealer->id)
                ->where('status', KwitansiNumber::STATUS_TERPAKAI)
                ->count();
            $next = KwitansiNumber::where('fk_dealer', $dealer->id)
                ->where('status', KwitansiNumber::STATUS_TERSEDIA)
                ->orderBy('nomor_urut')
                ->value('no_kwitansi');

            return [
                'fk_dealer'        => $dealer->id,
                'dealer_name'      => $dealer->dealer_name,
                'dealer_code'      => $dealer->dealer_code ?: Dealer::generateUniqueCode($dealer->dealer_name, $dealer->id),
                'tersedia'         => $tersedia,
                'terpakai'         => $terpakai,
                'total'            => $tersedia + $terpakai,
                'nomor_berikutnya' => $next,
            ];
        })->values()->all();
    }

    public function generate(array $data, User $user): array
    {
        $roleName = $this->resolveRoleName($user);
        if ($roleName !== RoleEnum::SuperAdmin->value) {
            throw new RuntimeException('Hanya Super Admin yang dapat melakukan generate nomor kwitansi.');
        }

        $total = (int) $data['jumlah'];
        $digit = (int) ($data['panjang_digit'] ?? 4);

        if ($total < 1 || $total > self::MAX_BATCH_SIZE) {
            throw new RuntimeException('Jumlah generate harus antara 1 sampai ' . self::MAX_BATCH_SIZE . ' nomor kwitansi.');
        }

        return DB::transaction(function () use ($data, $user, $digit, $total): array {
            /** @var Dealer|null $dealer */
            $dealer = Dealer::withoutGlobalScopes()->where('id', (int) $data['fk_dealer'])->lockForUpdate()->first();
            if (! $dealer) {
                throw new RuntimeException('Data dealer tidak ditemukan.');
            }

            $kodeDealer = $dealer->dealer_code
                ? strtoupper(trim($dealer->dealer_code))
                : Dealer::generateUniqueCode($dealer->dealer_name, $dealer->id);

            if ($dealer->dealer_code !== $kodeDealer) {
                $dealer->update(['dealer_code' => $kodeDealer]);
            }

            $lastUrut = (int) (KwitansiNumber::query()
                ->where('fk_dealer', $dealer->id)
                ->max('nomor_urut') ?? 0);

            $awal  = $lastUrut + 1;
            $akhir = $lastUrut + $total;

            $now  = now();
            $rows = [];
            for ($n = $awal; $n <= $akhir; $n++) {
                $formatted = $kodeDealer . '-' . str_pad((string) $n, $digit, '0', STR_PAD_LEFT);
                $rows[] = [
                    'fk_dealer'    => $dealer->id,
                    'kode_dealer'  => $kodeDealer,
                    'nomor_urut'   => $n,
                    'no_kwitansi'  => $formatted,
                    'status'       => KwitansiNumber::STATUS_TERSEDIA,
                    'generated_by' => $user->id,
                    'created_at'   => $now,
                    'updated_at'   => $now,
                ];
            }

            foreach (array_chunk($rows, 500) as $chunk) {
                KwitansiNumber::insert($chunk);
            }

            return [
                'fk_dealer'     => $dealer->id,
                'dealer_name'   => $dealer->dealer_name,
                'kode_dealer'   => $kodeDealer,
                'nomor_awal'    => $awal,
                'nomor_akhir'   => $akhir,
                'jumlah_dibuat' => $total,
                'contoh_awal'   => $rows[0]['no_kwitansi'],
                'contoh_akhir'  => $rows[$total - 1]['no_kwitansi'],
            ];
        });
    }

    private function resolveRoleName(User $user): ?string
    {
        return $user->relationLoaded('role')
            ? $user->role?->role_name
            : $user->role()->value('role_name');
    }
}
