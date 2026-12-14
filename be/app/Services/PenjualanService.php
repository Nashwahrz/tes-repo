<?php

namespace App\Services;

use App\Enums\RoleEnum;
use App\Models\Konsumen;
use App\Models\KonsumenStnk;
use App\Models\MotorPrice;
use App\Models\MotorUnit;
use App\Models\MotorUnitMovement;
use App\Models\Penjualan;
use App\Models\TempMotor;
use App\Models\User;
use App\Repositories\MotorStockRepository;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class PenjualanService
{
    public function __construct(
        protected MotorStockRepository $stockRepo
    ) {}

    public function paginate(int $perPage, User $user, ?string $search = null, ?string $status = null): LengthAwarePaginator
    {
        $roleName = $user->relationLoaded('role')
            ? $user->role?->role_name
            : $user->role()->value('role_name');

        $query = Penjualan::query()
            ->with([
                'dealer:id,dealer_name',
                'me:id,name,email',
                'konsumen:id,nik,konsumen_name,phone',
                'konsumenStnk:id,fk_konsumen,nik,nama,alamat,phone,relation',
                'motorUnit:id,item_code,nomor_rangka,nomor_mesin,tahun_produksi,status',
                'motorUnit.motor:item_code,market_name,type_description,color_description',
            ]);

        if ($roleName === RoleEnum::Me->value) {
            $query->where('fk_me', $user->id);
        } elseif ($roleName !== RoleEnum::SuperAdmin->value && $user->fk_dealer) {
            $query->where('fk_dealer', $user->fk_dealer);
        }

        if ($status !== null && trim($status) !== '') {
            $query->where('status', strtoupper(trim($status)));
        }

        if ($search !== null && trim($search) !== '') {
            $term = trim($search);
            $query->where(function ($q) use ($term) {
                $q->where('no_spk', 'ILIKE', "%{$term}%")
                    ->orWhereHas('konsumen', function ($kq) use ($term) {
                        $kq->where('konsumen_name', 'ILIKE', "%{$term}%")
                            ->orWhere('nik', 'ILIKE', "%{$term}%");
                    })
                    ->orWhereHas('motorUnit', function ($uq) use ($term) {
                        $uq->where('nomor_rangka', 'ILIKE', "%{$term}%")
                            ->orWhere('nomor_mesin', 'ILIKE', "%{$term}%")
                            ->orWhere('item_code', 'ILIKE', "%{$term}%");
                    });
            });
        }

        return $query->latest('id')->paginate($perPage)->withQueryString();
    }

    public function findById(int $id, User $user): ?Penjualan
    {
        $roleName = $user->relationLoaded('role')
            ? $user->role?->role_name
            : $user->role()->value('role_name');

        $query = Penjualan::query()
            ->with([
                'dealer',
                'me:id,name,email',
                'konsumen.activeStnk',
                'konsumenStnk',
                'motorUnit.motor',
                'motorPrice',
            ]);

        if ($roleName === RoleEnum::Me->value) {
            $query->where('fk_me', $user->id);
        } elseif ($roleName !== RoleEnum::SuperAdmin->value && $user->fk_dealer) {
            $query->where('fk_dealer', $user->fk_dealer);
        }

        return $query->find($id);
    }

    public function create(array $data, User $user): Penjualan
    {
        return DB::transaction(function () use ($data, $user): Penjualan {
            $roleName = $user->relationLoaded('role')
                ? $user->role?->role_name
                : $user->role()->value('role_name');

            /** @var MotorUnit|null $unit */
            $unit = MotorUnit::query()
                ->with(['motorPrices' => fn ($q) => $q->where('status', true)->orderByDesc('tahun_produksi')])
                ->where('id', (int) $data['fk_motor_unit'])
                ->lockForUpdate()
                ->first();

            if (! $unit) {
                throw new RuntimeException('Unit fisik motor tidak ditemukan.');
            }

            if ($roleName !== RoleEnum::SuperAdmin->value && $user->fk_dealer) {
                if ((int) $unit->dealer_id !== (int) $user->fk_dealer) {
                    throw new RuntimeException('Anda tidak dapat menjual unit milik dealer lain.');
                }
            }

            if (! $unit->dealer_id) {
                throw new RuntimeException('Unit motor belum didistribusikan ke dealer.');
            }

            $alreadySoldInPenjualan = Penjualan::query()
                ->where('fk_motor_unit', $unit->id)
                ->where('status', '!=', Penjualan::STATUS_DIBATALKAN)
                ->exists();

            if ($alreadySoldInPenjualan) {
                throw new RuntimeException("Unit dengan nomor mesin {$unit->nomor_mesin} sudah terdaftar pada transaksi penjualan yang masih aktif.");
            }

            if ($unit->status === MotorUnit::STATUS_RESERVED) {
                $existingLock = TempMotor::with('dikunciOleh:id,name')->where('master_unit_id', $unit->id)->first();
                $isExpired    = $existingLock?->dikunci_sampai?->isPast() ?? false;

                if ($existingLock && (int) $existingLock->dikunci_oleh !== (int) $user->id && ! $isExpired) {
                    $lockerName = $existingLock->dikunciOleh?->name ?? 'pengguna lain';
                    throw new RuntimeException("Unit dengan nomor mesin {$unit->nomor_mesin} sedang dikunci oleh {$lockerName}.");
                }

                TempMotor::updateOrCreate(
                    ['master_unit_id' => $unit->id],
                    [
                        'dikunci_oleh'   => $user->id,
                        'dikunci_sampai' => null,
                        'catatan'        => 'Dikunci untuk transaksi penjualan',
                    ]
                );
            } elseif ($unit->status === MotorUnit::STATUS_AVAILABLE) {
                $unit->update(['status' => MotorUnit::STATUS_RESERVED]);

                TempMotor::updateOrCreate(
                    ['master_unit_id' => $unit->id],
                    [
                        'dikunci_oleh'   => $user->id,
                        'dikunci_sampai' => null,
                        'catatan'        => 'Dikunci otomatis saat pembuatan penjualan',
                    ]
                );

                $stock = $this->stockRepo->findOrCreate($unit->dealer_id, $unit->item_code);

                MotorUnitMovement::create([
                    'motor_unit_id'    => $unit->id,
                    'motor_stock_id'   => $stock->id,
                    'dealer_id'        => $unit->dealer_id,
                    'item_code'        => $unit->item_code,
                    'user_id'          => $user->id,
                    'jenis_pergerakan' => MotorUnitMovement::TYPE_RESERVE,
                    'status_awal'      => MotorUnit::STATUS_AVAILABLE,
                    'status_akhir'     => MotorUnit::STATUS_RESERVED,
                    'catatan'          => 'Unit dikunci otomatis untuk proses penjualan',
                    'created_at'       => now(),
                ]);

                $stock->syncFromUnits();
            } else {
                throw new RuntimeException("Unit dengan nomor mesin {$unit->nomor_mesin} tidak dapat dijual karena berstatus {$unit->status}.");
            }

            /** @var Konsumen $konsumen */
            $konsumen = Konsumen::findOrFail((int) $data['fk_konsumen']);

            $sameAsKtp      = (bool) ($data['stnk_sama_dengan_ktp'] ?? true);
            $konsumenStnkId = null;

            if (! $sameAsKtp) {
                KonsumenStnk::where('fk_konsumen', $konsumen->id)->update(['is_active' => false]);
                $stnk = KonsumenStnk::create([
                    'fk_konsumen'       => $konsumen->id,
                    'nik'               => $data['stnk_nik'],
                    'nama'              => $data['stnk_name'],
                    'alamat'            => $data['stnk_address'],
                    'rt'                => $data['stnk_rt'] ?? null,
                    'rw'                => $data['stnk_rw'] ?? null,
                    'fk_kelurahan'      => $data['stnk_fk_kelurahan'] ?? null,
                    'fk_kecamatan'      => $data['stnk_fk_kecamatan'] ?? null,
                    'fk_kabupaten_kota' => $data['stnk_fk_kabupaten_kota'] ?? null,
                    'fk_provinsi'       => $data['stnk_fk_provinsi'] ?? null,
                    'phone'             => $data['stnk_phone'] ?? null,
                    'relation'          => $data['stnk_relation'] ?? null,
                    'is_active'         => true,
                ]);
                $konsumenStnkId = $stnk->id;
            }

            $selectedPrice = $this->resolveActivePrice($unit);
            if (! $selectedPrice) {
                throw new RuntimeException("Harga aktif untuk motor {$unit->item_code} belum tersedia.");
            }

            $jenisBbn = $data['jenis_bbn'];
            $hargaOtr = $jenisBbn === 'HITAM'
                ? (float) $selectedPrice->otr_hitam
                : (float) $selectedPrice->otr_merah;

            $diskon   = round((float) ($data['diskon'] ?? 0), 2);
            $uangMuka = round((float) ($data['uang_muka'] ?? 0), 2);

            if ($diskon > $hargaOtr) {
                throw new RuntimeException('Diskon tidak boleh melebihi harga OTR unit.');
            }

            $metode     = $data['metode_pembayaran'];
            $totalBayar = round(max(0, $hargaOtr - $diskon), 2);

            $penjualan = Penjualan::create([
                'no_spk'               => $this->generateNoSpk(),
                'fk_dealer'            => $unit->dealer_id,
                'fk_me'                => $user->id,
                'fk_konsumen'          => $konsumen->id,
                'fk_konsumen_stnk'     => $konsumenStnkId,
                'stnk_sama_dengan_ktp' => $sameAsKtp,
                'fk_motor_unit'        => $unit->id,
                'fk_motor_price'       => $selectedPrice->id,
                'jenis_bbn'            => $jenisBbn,
                'metode_pembayaran'    => $metode,
                'harga_otr'            => $hargaOtr,
                'diskon'               => $diskon,
                'uang_muka'            => $uangMuka,
                'total_bayar'          => $totalBayar,
                'nama_leasing'         => null,
                'tenor'                => null,
                'angsuran'             => null,
                'status'               => Penjualan::STATUS_MENUNGGU_VERIFIKASI,
                'catatan'              => $data['catatan'] ?? null,
                'tanggal_penjualan'    => now(),
            ]);

            return $penjualan->load([
                'dealer:id,dealer_name',
                'me:id,name,email',
                'konsumen.activeStnk',
                'konsumenStnk',
                'motorUnit.motor',
                'motorPrice',
            ]);
        });
    }

    private function resolveActivePrice(MotorUnit $unit): ?MotorPrice
    {
        if ($unit->motor_price) {
            return $unit->motor_price;
        }

        $prices = $unit->motorPrices;
        if ($prices->isEmpty()) {
            return null;
        }

        $detectedYear = $unit->detected_tahun_produksi;
        if ($detectedYear !== null) {
            $matched = $prices->firstWhere('tahun_produksi', $detectedYear);
            if ($matched) {
                return $matched;
            }
        }

        return $prices->first();
    }

    private function generateNoSpk(): string
    {
        do {
            $code = 'SPK-' . now()->format('YmdHis') . '-' . strtoupper(Str::random(4));
        } while (Penjualan::where('no_spk', $code)->exists());

        return $code;
    }
}
