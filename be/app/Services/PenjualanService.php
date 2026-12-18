<?php

namespace App\Services;

use App\Enums\RoleEnum;
use App\Models\Konsumen;
use App\Models\KonsumenStnk;
use App\Models\LogPenjualan;
use App\Models\MotorPrice;
use App\Models\MotorUnit;
use App\Models\MotorUnitMovement;
use App\Models\Penjualan;
use App\Models\PenjualanPembeli;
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
        protected MotorStockRepository $stockRepo,
        protected MotorUnitService $motorUnitService
    ) {}

    public function paginate(int $perPage, User $user, ?string $search = null, ?string $status = null, ?string $statusAdh = null): LengthAwarePaginator
    {
        $roleName = $user->relationLoaded('role')
            ? $user->role?->role_name
            : $user->role()->value('role_name');

        $query = Penjualan::query()
            ->with([
                'dealer:id,dealer_name',
                'me:id,name,email',
                'pembeli',
                'konsumenStnk',
                'motorUnit:id,dealer_id,item_code,nomor_rangka,nomor_mesin,tahun_produksi,status',
                'motorUnit.dealer:id,dealer_name',
                'motorUnit.motor:item_code,market_name,type_description,color_description',
                'pembayaran:id,fk_penjualan,no_kwitansi,metode_pembayaran,total_tagihan,jumlah_bayar,kembalian,tanggal_bayar',
                'diverifikasiAdhOleh:id,name,email',
            ]);

        if ($roleName === RoleEnum::Me->value) {
            $query->where('fk_me', $user->id);
        } elseif ($roleName !== RoleEnum::SuperAdmin->value) {
            if ($user->fk_dealer) {
                $query->where('fk_dealer', $user->fk_dealer);
            } else {
                $query->whereRaw('1 = 0');
            }
        }

        if ($status !== null && trim($status) !== '') {
            $query->where('status', strtoupper(trim($status)));
        }

        if ($statusAdh !== null && trim($statusAdh) !== '') {
            $query->where('status_adh', strtoupper(trim($statusAdh)));
        }

        if ($search !== null && trim($search) !== '') {
            $term = trim($search);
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
                'pembeli',
                'konsumenStnk',
                'motorUnit.motor',
                'motorPrice',
                'disetujuiOleh:id,name,email',
                'diambilOleh:id,name,email',
                'diverifikasiAdhOleh:id,name,email',
                'pembayaran.kasir:id,name,email',
            ]);

        if ($roleName === RoleEnum::Me->value) {
            $query->where('fk_me', $user->id);
        } elseif ($roleName !== RoleEnum::SuperAdmin->value) {
            if ($user->fk_dealer) {
                $query->where('fk_dealer', $user->fk_dealer);
            } else {
                $query->whereRaw('1 = 0');
            }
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
            $stnk           = $this->createKonsumenStnk($konsumen->id, $konsumen, $data, $sameAsKtp);
            $konsumenStnkId = $stnk->id;

            $selectedPrice = $this->resolveActivePrice($unit);
            if (! $selectedPrice) {
                throw new RuntimeException("Harga aktif untuk motor {$unit->item_code} belum tersedia.");
            }

            $jenisBbn = $data['jenis_bbn'];
            $hargaOtr = $jenisBbn === 'HITAM'
                ? (float) $selectedPrice->otr_hitam
                : (float) $selectedPrice->otr_merah;

            $diskon = round((float) ($data['diskon'] ?? 0), 2);

            if ($diskon > $hargaOtr) {
                throw new RuntimeException('Diskon tidak boleh melebihi harga OTR unit.');
            }

            $totalBayar = round(max(0, $hargaOtr - $diskon), 2);

            $pembeli = PenjualanPembeli::create([
                'fk_konsumen'       => $konsumen->id,
                'nik'               => $konsumen->nik,
                'konsumen_name'     => $konsumen->konsumen_name,
                'fk_temp_lahir'     => $konsumen->fk_temp_lahir,
                'birth_date'        => $konsumen->birth_date?->format('Y-m-d'),
                'gender'            => $konsumen->gender instanceof \BackedEnum ? $konsumen->gender->value : $konsumen->gender,
                'ktp_address'       => $konsumen->ktp_address,
                'domicile_address'  => $konsumen->domicile_address,
                'latitude'          => $konsumen->latitude,
                'longitude'         => $konsumen->longitude,
                'rt'                => $konsumen->rt,
                'rw'                => $konsumen->rw,
                'fk_kelurahan'      => $konsumen->fk_kelurahan,
                'fk_kecamatan'      => $konsumen->fk_kecamatan,
                'fk_kabupaten_kota' => $konsumen->fk_kabupaten_kota,
                'fk_provinsi'       => $konsumen->fk_provinsi,
                'fk_agama'          => $konsumen->fk_agama,
                'marital_status'    => $konsumen->marital_status,
                'fk_pekerjaan'      => $konsumen->fk_pekerjaan,
                'nationality'       => $konsumen->nationality,
                'phone'             => $konsumen->phone,
                'email'             => $konsumen->email,
                'foto_ktp'          => $konsumen->foto_ktp,
            ]);

            $penjualan = Penjualan::create([
                'no_spk'               => $this->generateNoSpk(),
                'fk_dealer'            => $unit->dealer_id,
                'fk_me'                => $user->id,
                'fk_pembeli'           => $pembeli->id,
                'fk_konsumen_stnk'     => $konsumenStnkId,
                'stnk_sama_dengan_ktp' => $sameAsKtp,
                'fk_motor_unit'        => $unit->id,
                'fk_motor_price'       => $selectedPrice->id,
                'jenis_bbn'            => $jenisBbn,
                'harga_otr'            => $hargaOtr,
                'diskon'               => $diskon,
                'total_bayar'          => $totalBayar,
                'status'               => Penjualan::STATUS_MENUNGGU_VERIFIKASI,
                'status_adh'           => Penjualan::STATUS_ADH_BELUM_DIVERIFIKASI,
                'catatan'              => $data['catatan'] ?? null,
                'tanggal_penjualan'    => now(),
            ]);

            $this->recordLog(
                penjualan: $penjualan,
                aksi: LogPenjualan::AKSI_DIBUAT,
                statusAwal: null,
                statusAkhir: Penjualan::STATUS_MENUNGGU_VERIFIKASI,
                userId: $user->id,
                catatan: $data['catatan'] ?? 'Transaksi penjualan dibuat oleh ME',
            );

            return $penjualan->load([
                'dealer:id,dealer_name',
                'me:id,name,email',
                'pembeli',
                'konsumenStnk',
                'motorUnit.motor',
                'motorPrice',
            ]);
        });
    }

    public function approve(int $id, User $user, ?string $catatan = null): Penjualan
    {
        return DB::transaction(function () use ($id, $user, $catatan): Penjualan {
            /** @var Penjualan|null $penjualan */
            $penjualan = Penjualan::query()->where('id', $id)->lockForUpdate()->first();
            if (! $penjualan) {
                throw new RuntimeException('Data transaksi penjualan tidak ditemukan.');
            }

            $this->assertDealerAccess($penjualan, $user);

            if ($penjualan->status !== Penjualan::STATUS_MENUNGGU_VERIFIKASI) {
                throw new RuntimeException("Transaksi {$penjualan->no_spk} tidak dapat disetujui karena berstatus {$penjualan->status}.");
            }

            $penjualan->update([
                'status'         => Penjualan::STATUS_DISETUJUI,
                'disetujui_oleh' => $user->id,
                'disetujui_pada' => now(),
                'catatan'        => $catatan ?? $penjualan->catatan,
            ]);

            $this->recordLog(
                penjualan: $penjualan,
                aksi: LogPenjualan::AKSI_DISETUJUI,
                statusAwal: Penjualan::STATUS_MENUNGGU_VERIFIKASI,
                statusAkhir: Penjualan::STATUS_DISETUJUI,
                userId: $user->id,
                catatan: $catatan ?? 'Disetujui oleh Kacab',
            );

            return $penjualan->fresh([
                'dealer:id,dealer_name',
                'me:id,name,email',
                'pembeli',
                'konsumenStnk',
                'motorUnit.motor',
                'motorPrice',
                'disetujuiOleh:id,name,email',
            ]);
        });
    }

    public function complete(int $id, User $user, ?string $catatan = null): Penjualan
    {
        return DB::transaction(function () use ($id, $user, $catatan): Penjualan {
            /** @var Penjualan|null $penjualan */
            $penjualan = Penjualan::query()->where('id', $id)->lockForUpdate()->first();
            if (! $penjualan) {
                throw new RuntimeException('Data transaksi penjualan tidak ditemukan.');
            }

            $this->assertDealerAccess($penjualan, $user);

            if (! in_array($penjualan->status, [Penjualan::STATUS_MENUNGGU_VERIFIKASI, Penjualan::STATUS_DISETUJUI, Penjualan::STATUS_DIPROSES], true)) {
                throw new RuntimeException("Transaksi {$penjualan->no_spk} tidak dapat diselesaikan karena berstatus {$penjualan->status}.");
            }

            $this->motorUnitService->sellUnit(
                unitId: (int) $penjualan->fk_motor_unit,
                userId: $user->id,
                catatan: $catatan ?? "Penjualan selesai ({$penjualan->no_spk})",
            );

            $updateData = [
                'status'  => Penjualan::STATUS_SELESAI,
                'catatan' => $catatan ?? $penjualan->catatan,
            ];

            if (! $penjualan->disetujui_oleh) {
                $updateData['disetujui_oleh'] = $user->id;
                $updateData['disetujui_pada'] = now();
            }

            $penjualan->update($updateData);

            return $penjualan->fresh([
                'dealer:id,dealer_name',
                'me:id,name,email',
                'pembeli',
                'konsumenStnk',
                'motorUnit.motor',
                'motorPrice',
                'disetujuiOleh:id,name,email',
            ]);
        });
    }

    public function revise(int $id, User $user, string $catatanRevisi): Penjualan
    {
        return DB::transaction(function () use ($id, $user, $catatanRevisi): Penjualan {
            /** @var Penjualan|null $penjualan */
            $penjualan = Penjualan::query()->where('id', $id)->lockForUpdate()->first();
            if (! $penjualan) {
                throw new RuntimeException('Data transaksi penjualan tidak ditemukan.');
            }

            $this->assertDealerAccess($penjualan, $user);

            if ($penjualan->status !== Penjualan::STATUS_MENUNGGU_VERIFIKASI) {
                throw new RuntimeException("Transaksi {$penjualan->no_spk} tidak dapat direvisi karena berstatus {$penjualan->status}.");
            }

            $penjualan->update([
                'status'         => Penjualan::STATUS_DIREVISI,
                'catatan_revisi' => $catatanRevisi,
            ]);

            $this->recordLog(
                penjualan: $penjualan,
                aksi: LogPenjualan::AKSI_DIREVISI,
                statusAwal: Penjualan::STATUS_MENUNGGU_VERIFIKASI,
                statusAkhir: Penjualan::STATUS_DIREVISI,
                userId: $user->id,
                catatan: $catatanRevisi,
            );

            return $penjualan->fresh([
                'dealer:id,dealer_name',
                'me:id,name,email',
                'pembeli',
                'konsumenStnk',
                'motorUnit.motor',
                'motorPrice',
            ]);
        });
    }

    public function resubmit(int $id, array $data, User $user): Penjualan
    {
        return DB::transaction(function () use ($id, $data, $user): Penjualan {
            /** @var Penjualan|null $penjualan */
            $penjualan = Penjualan::query()->where('id', $id)->lockForUpdate()->first();
            if (! $penjualan) {
                throw new RuntimeException('Data transaksi penjualan tidak ditemukan.');
            }

            $this->assertDealerAccess($penjualan, $user, allowMeOwnerOnly: true);

            if ($penjualan->status !== Penjualan::STATUS_DIREVISI) {
                throw new RuntimeException("Transaksi {$penjualan->no_spk} hanya dapat diperbaiki saat berstatus DIREVISI (status saat ini: {$penjualan->status}).");
            }

            $roleName = $user->relationLoaded('role')
                ? $user->role?->role_name
                : $user->role()->value('role_name');

            $newUnitId = (int) $data['fk_motor_unit'];
            /** @var MotorUnit|null $unit */
            $unit = MotorUnit::query()
                ->with(['motorPrices' => fn ($q) => $q->where('status', true)->orderByDesc('tahun_produksi')])
                ->where('id', $newUnitId)
                ->lockForUpdate()
                ->first();

            if (! $unit) {
                throw new RuntimeException('Unit fisik motor tidak ditemukan.');
            }

            if ($roleName !== RoleEnum::SuperAdmin->value && $user->fk_dealer && (int) $unit->dealer_id !== (int) $user->fk_dealer) {
                throw new RuntimeException('Anda tidak dapat menjual unit milik dealer lain.');
            }

            if ($newUnitId !== (int) $penjualan->fk_motor_unit) {
                $alreadySold = Penjualan::query()
                    ->where('fk_motor_unit', $unit->id)
                    ->where('id', '!=', $penjualan->id)
                    ->where('status', '!=', Penjualan::STATUS_DIBATALKAN)
                    ->exists();
                if ($alreadySold) {
                    throw new RuntimeException("Unit dengan nomor mesin {$unit->nomor_mesin} sudah terdaftar pada transaksi penjualan yang masih aktif.");
                }

                $this->releaseUnitOnly((int) $penjualan->fk_motor_unit, $user, "Unit dilepas karena diganti saat revisi {$penjualan->no_spk}");

                if ($unit->status === MotorUnit::STATUS_RESERVED) {
                    $existingLock = TempMotor::with('dikunciOleh:id,name')->where('master_unit_id', $unit->id)->first();
                    $isExpired    = $existingLock?->dikunci_sampai?->isPast() ?? false;
                    if ($existingLock && (int) $existingLock->dikunci_oleh !== (int) $user->id && ! $isExpired) {
                        $lockerName = $existingLock->dikunciOleh?->name ?? 'pengguna lain';
                        throw new RuntimeException("Unit dengan nomor mesin {$unit->nomor_mesin} sedang dikunci oleh {$lockerName}.");
                    }
                    TempMotor::updateOrCreate(
                        ['master_unit_id' => $unit->id],
                        ['dikunci_oleh' => $user->id, 'dikunci_sampai' => null, 'catatan' => "Dikunci untuk revisi {$penjualan->no_spk}"]
                    );
                } elseif ($unit->status === MotorUnit::STATUS_AVAILABLE) {
                    $unit->update(['status' => MotorUnit::STATUS_RESERVED]);
                    TempMotor::updateOrCreate(
                        ['master_unit_id' => $unit->id],
                        ['dikunci_oleh' => $user->id, 'dikunci_sampai' => null, 'catatan' => "Dikunci otomatis saat revisi {$penjualan->no_spk}"]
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
                        'catatan'          => "Unit dikunci saat revisi {$penjualan->no_spk}",
                        'created_at'       => now(),
                    ]);
                    $stock->syncFromUnits();
                } else {
                    throw new RuntimeException("Unit dengan nomor mesin {$unit->nomor_mesin} tidak dapat dipilih karena berstatus {$unit->status}.");
                }
            }

            /** @var Konsumen $konsumen */
            $konsumen = Konsumen::findOrFail((int) $data['fk_konsumen']);

            if ($penjualan->fk_konsumen_stnk) {
                KonsumenStnk::where('id', $penjualan->fk_konsumen_stnk)->update(['is_active' => false]);
            }

            if ($penjualan->pembeli) {
                $pembeliUpdates = [];
                if ((int) $penjualan->pembeli->fk_konsumen !== (int) $konsumen->id) {
                    $pembeliUpdates = [
                        'fk_konsumen'       => $konsumen->id,
                        'nik'               => $konsumen->nik,
                        'konsumen_name'     => $konsumen->konsumen_name,
                        'fk_temp_lahir'     => $konsumen->fk_temp_lahir,
                        'birth_date'        => $konsumen->birth_date?->format('Y-m-d'),
                        'gender'            => $konsumen->gender instanceof \BackedEnum ? $konsumen->gender->value : $konsumen->gender,
                        'ktp_address'       => $konsumen->ktp_address,
                        'domicile_address'  => $konsumen->domicile_address,
                        'latitude'          => $konsumen->latitude,
                        'longitude'         => $konsumen->longitude,
                        'rt'                => $konsumen->rt,
                        'rw'                => $konsumen->rw,
                        'fk_kelurahan'      => $konsumen->fk_kelurahan,
                        'fk_kecamatan'      => $konsumen->fk_kecamatan,
                        'fk_kabupaten_kota' => $konsumen->fk_kabupaten_kota,
                        'fk_provinsi'       => $konsumen->fk_provinsi,
                        'fk_agama'          => $konsumen->fk_agama,
                        'marital_status'    => $konsumen->marital_status,
                        'fk_pekerjaan'      => $konsumen->fk_pekerjaan,
                        'nationality'       => $konsumen->nationality,
                        'phone'             => $konsumen->phone,
                        'email'             => $konsumen->email,
                        'foto_ktp'          => $konsumen->foto_ktp,
                    ];
                }

                $editablePembeliMap = [
                    'pembeli_nik'               => 'nik',
                    'pembeli_konsumen_name'     => 'konsumen_name',
                    'pembeli_ktp_address'       => 'ktp_address',
                    'pembeli_domicile_address'  => 'domicile_address',
                    'pembeli_rt'                => 'rt',
                    'pembeli_rw'                => 'rw',
                    'pembeli_fk_provinsi'       => 'fk_provinsi',
                    'pembeli_fk_kabupaten_kota' => 'fk_kabupaten_kota',
                    'pembeli_fk_kecamatan'      => 'fk_kecamatan',
                    'pembeli_fk_kelurahan'      => 'fk_kelurahan',
                    'pembeli_phone'             => 'phone',
                    'pembeli_email'             => 'email',
                ];
                foreach ($editablePembeliMap as $inputKey => $col) {
                    if (array_key_exists($inputKey, $data) && $data[$inputKey] !== null && $data[$inputKey] !== '') {
                        $pembeliUpdates[$col] = $data[$inputKey];
                    }
                }

                if (! empty($pembeliUpdates)) {
                    $penjualan->pembeli->update($pembeliUpdates);
                    $penjualan->pembeli->refresh();
                }
            }

            $sameAsKtp      = (bool) ($data['stnk_sama_dengan_ktp'] ?? true);
            $stnkSource     = $penjualan->pembeli ?? $konsumen;
            $stnk           = $this->createKonsumenStnk($konsumen->id, $stnkSource, $data, $sameAsKtp);
            $konsumenStnkId = $stnk->id;

            $selectedPrice = $this->resolveActivePrice($unit);
            if (! $selectedPrice) {
                throw new RuntimeException("Harga aktif untuk motor {$unit->item_code} belum tersedia.");
            }

            $jenisBbn   = $data['jenis_bbn'];
            $hargaOtr   = $jenisBbn === 'HITAM' ? (float) $selectedPrice->otr_hitam : (float) $selectedPrice->otr_merah;
            $diskon     = round((float) ($data['diskon'] ?? 0), 2);
            if ($diskon > $hargaOtr) {
                throw new RuntimeException('Diskon tidak boleh melebihi harga OTR unit.');
            }
            $totalBayar = round(max(0, $hargaOtr - $diskon), 2);

            $penjualan->update([
                'fk_konsumen_stnk'     => $konsumenStnkId,
                'stnk_sama_dengan_ktp' => $sameAsKtp,
                'fk_motor_unit'        => $unit->id,
                'fk_motor_price'       => $selectedPrice->id,
                'jenis_bbn'            => $jenisBbn,
                'harga_otr'            => $hargaOtr,
                'diskon'               => $diskon,
                'total_bayar'          => $totalBayar,
                'status'               => Penjualan::STATUS_MENUNGGU_VERIFIKASI,
                'status_adh'           => Penjualan::STATUS_ADH_BELUM_DIVERIFIKASI,
                'catatan'              => $data['catatan'] ?? $penjualan->catatan,
            ]);

            $this->recordLog(
                penjualan: $penjualan,
                aksi: LogPenjualan::AKSI_DIAJUKAN_ULANG,
                statusAwal: Penjualan::STATUS_DIREVISI,
                statusAkhir: Penjualan::STATUS_MENUNGGU_VERIFIKASI,
                userId: $user->id,
                catatan: $data['catatan'] ?? 'Data penjualan diperbaiki oleh ME dan diajukan ulang',
            );

            return $penjualan->fresh([
                'dealer:id,dealer_name',
                'me:id,name,email',
                'pembeli',
                'konsumenStnk',
                'motorUnit.motor',
                'motorPrice',
            ]);
        });
    }

    public function cancel(int $id, User $user, string $alasanBatal): Penjualan
    {
        return DB::transaction(function () use ($id, $user, $alasanBatal): Penjualan {
            /** @var Penjualan|null $penjualan */
            $penjualan = Penjualan::query()->where('id', $id)->lockForUpdate()->first();
            if (! $penjualan) {
                throw new RuntimeException('Data transaksi penjualan tidak ditemukan.');
            }

            $this->assertDealerAccess($penjualan, $user, allowMeOwnerOnly: true);

            if (in_array($penjualan->status, [Penjualan::STATUS_SELESAI, Penjualan::STATUS_DIBATALKAN], true)) {
                throw new RuntimeException("Transaksi {$penjualan->no_spk} tidak dapat dibatalkan karena sudah berstatus {$penjualan->status}.");
            }

            $statusAwal = $penjualan->status;
            $penjualan->update([
                'status'          => Penjualan::STATUS_DIBATALKAN,
                'dibatalkan_oleh' => $user->id,
                'dibatalkan_pada' => now(),
                'alasan_batal'    => $alasanBatal,
            ]);

            $this->recordLog(
                penjualan: $penjualan,
                aksi: LogPenjualan::AKSI_DIBATALKAN,
                statusAwal: $statusAwal,
                statusAkhir: Penjualan::STATUS_DIBATALKAN,
                userId: $user->id,
                catatan: $alasanBatal,
            );

            $this->releaseUnitForClosedSale($penjualan, $user, "Penjualan {$penjualan->no_spk} dibatalkan: {$alasanBatal}");

            return $penjualan->fresh([
                'dealer:id,dealer_name',
                'me:id,name,email',
                'pembeli',
                'konsumenStnk',
                'motorUnit.motor',
                'motorPrice',
                'dibatalkanOleh:id,name,email',
            ]);
        });
    }

    public function takeUnit(int $id, User $user, ?string $catatan = null): Penjualan
    {
        return DB::transaction(function () use ($id, $user, $catatan): Penjualan {
            /** @var Penjualan|null $penjualan */
            $penjualan = Penjualan::query()->where('id', $id)->lockForUpdate()->first();
            if (! $penjualan) {
                throw new RuntimeException('Data transaksi penjualan tidak ditemukan.');
            }

            $this->assertDealerAccess($penjualan, $user, allowMeOwnerOnly: true);

            if ($penjualan->status !== Penjualan::STATUS_DISETUJUI) {
                throw new RuntimeException("Transaksi {$penjualan->no_spk} belum dapat take unit karena berstatus {$penjualan->status} (harus DISETUJUI oleh Kacab terlebih dahulu).");
            }

            $noFaktur = $penjualan->no_faktur ?: $this->generateNoFaktur();

            $now = now();
            $penjualan->update([
                'no_faktur'      => $noFaktur,
                'tanggal_faktur' => $now,
                'diambil_oleh'   => $user->id,
                'diambil_pada'   => $now,
                'status'         => Penjualan::STATUS_MENUNGGU_PEMBAYARAN,
                'catatan'        => $catatan ?? $penjualan->catatan,
            ]);

            $this->recordLog(
                penjualan: $penjualan,
                aksi: LogPenjualan::AKSI_TAKE_UNIT,
                statusAwal: Penjualan::STATUS_DISETUJUI,
                statusAkhir: Penjualan::STATUS_MENUNGGU_PEMBAYARAN,
                userId: $user->id,
                catatan: $catatan ?? "Take unit & terbit faktur ({$noFaktur}) - menunggu pembayaran kasir",
            );

            return $penjualan->fresh([
                'dealer:id,dealer_name,address',
                'me:id,name,email',
                'pembeli',
                'konsumenStnk',
                'motorUnit.motor',
                'motorPrice',
                'disetujuiOleh:id,name,email',
                'diambilOleh:id,name,email',
                'pembayaran.kasir:id,name,email',
            ]);
        });
    }

    public function verifikasiAdh(int $id, User $user, ?string $catatanAdh = null): Penjualan
    {
        return DB::transaction(function () use ($id, $user, $catatanAdh): Penjualan {
            /** @var Penjualan|null $penjualan */
            $penjualan = Penjualan::query()->where('id', $id)->lockForUpdate()->first();
            if (! $penjualan) {
                throw new RuntimeException('Data transaksi penjualan tidak ditemukan.');
            }

            $this->assertDealerAccess($penjualan, $user);

            if ($penjualan->status !== Penjualan::STATUS_SELESAI) {
                throw new RuntimeException("Transaksi {$penjualan->no_spk} belum dapat diverifikasi ADH karena berstatus {$penjualan->status} (harus SELESAI / lunas di kasir terlebih dahulu).");
            }

            if (empty($penjualan->no_faktur)) {
                throw new RuntimeException("Transaksi {$penjualan->no_spk} belum memiliki nomor faktur.");
            }

            $pembayaran = $penjualan->pembayaran()->first();
            if (! $pembayaran || empty($pembayaran->no_kwitansi)) {
                throw new RuntimeException("Transaksi {$penjualan->no_spk} belum memiliki data pembayaran / nomor kwitansi dari kasir.");
            }

            if ($penjualan->status_adh === Penjualan::STATUS_ADH_TERVERIFIKASI) {
                throw new RuntimeException("Transaksi {$penjualan->no_spk} sudah berstatus TERVERIFIKASI_ADH.");
            }

            $now = now();
            $penjualan->update([
                'status_adh'            => Penjualan::STATUS_ADH_TERVERIFIKASI,
                'diverifikasi_adh_oleh' => $user->id,
                'diverifikasi_adh_pada' => $now,
                'catatan_adh'           => $catatanAdh,
            ]);

            $this->recordLog(
                penjualan: $penjualan,
                aksi: LogPenjualan::AKSI_VERIFIKASI_ADH,
                statusAwal: Penjualan::STATUS_SELESAI,
                statusAkhir: Penjualan::STATUS_SELESAI,
                userId: $user->id,
                catatan: $catatanAdh ?? 'Verifikasi administrasi akhir oleh ADH (TERVERIFIKASI_ADH)',
            );

            return $penjualan->fresh([
                'dealer:id,dealer_name,address',
                'me:id,name,email',
                'pembeli',
                'konsumenStnk',
                'motorUnit.motor',
                'motorPrice',
                'disetujuiOleh:id,name,email',
                'diambilOleh:id,name,email',
                'diverifikasiAdhOleh:id,name,email',
                'pembayaran.kasir:id,name,email',
            ]);
        });
    }

    public function paginateLogs(int $perPage, User $user, ?int $penjualanId = null, ?string $search = null, ?string $aksi = null): LengthAwarePaginator
    {
        $roleName = $user->relationLoaded('role')
            ? $user->role?->role_name
            : $user->role()->value('role_name');

        $query = LogPenjualan::query()
            ->with([
                'user:id,name,email',
                'dealer:id,dealer_name',
                'penjualan:id,no_spk,no_faktur,status',
            ]);

        if ($penjualanId !== null) {
            $query->where('fk_penjualan', $penjualanId);
        }

        if ($roleName === RoleEnum::Me->value) {
            $query->whereHas('penjualan', fn ($pq) => $pq->where('fk_me', $user->id));
        } elseif ($roleName !== RoleEnum::SuperAdmin->value) {
            if ($user->fk_dealer) {
                $query->where('fk_dealer', $user->fk_dealer);
            } else {
                $query->whereRaw('1 = 0');
            }
        }

        if ($aksi !== null && trim($aksi) !== '') {
            $query->where('aksi', strtoupper(trim($aksi)));
        }

        if ($search !== null && trim($search) !== '') {
            $term = trim($search);
            $query->where(function ($q) use ($term) {
                $q->where('no_spk', 'ILIKE', "%{$term}%")
                    ->orWhere('no_faktur', 'ILIKE', "%{$term}%")
                    ->orWhere('catatan', 'ILIKE', "%{$term}%");
            });
        }

        return $query->latest('id')->paginate($perPage)->withQueryString();
    }

    private function recordLog(
        Penjualan $penjualan,
        string $aksi,
        ?string $statusAwal,
        string $statusAkhir,
        ?int $userId,
        ?string $catatan
    ): void {
        LogPenjualan::create([
            'fk_penjualan' => $penjualan->id,
            'fk_dealer'    => $penjualan->fk_dealer,
            'no_spk'       => $penjualan->no_spk,
            'no_faktur'    => $penjualan->no_faktur,
            'aksi'         => $aksi,
            'status_awal'  => $statusAwal,
            'status_akhir' => $statusAkhir,
            'user_id'      => $userId,
            'catatan'      => $catatan,
            'created_at'   => now(),
        ]);
    }

    private function releaseUnitForClosedSale(Penjualan $penjualan, User $user, string $catatan): void
    {
        if ($penjualan->fk_konsumen_stnk) {
            KonsumenStnk::where('id', $penjualan->fk_konsumen_stnk)->update(['is_active' => false]);
        }

        $this->releaseUnitOnly((int) $penjualan->fk_motor_unit, $user, $catatan);
    }

    private function createKonsumenStnk(int $fkKonsumen, Konsumen|PenjualanPembeli $source, array $data, bool $sameAsKtp): KonsumenStnk
    {
        KonsumenStnk::where('fk_konsumen', $fkKonsumen)->update(['is_active' => false]);

        if ($sameAsKtp) {
            return KonsumenStnk::create([
                'fk_konsumen'       => $fkKonsumen,
                'nik'               => $source->nik,
                'nama'              => $source->konsumen_name,
                'alamat'            => $source->ktp_address,
                'rt'                => $source->rt,
                'rw'                => $source->rw,
                'fk_kelurahan'      => $source->fk_kelurahan,
                'fk_kecamatan'      => $source->fk_kecamatan,
                'fk_kabupaten_kota' => $source->fk_kabupaten_kota,
                'fk_provinsi'       => $source->fk_provinsi,
                'phone'             => $source->phone,
                'relation'          => 'Diri Sendiri',
                'is_active'         => true,
            ]);
        }

        return KonsumenStnk::create([
            'fk_konsumen'       => $fkKonsumen,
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
    }

    private function releaseUnitOnly(int $unitId, User $user, string $catatan): void
    {
        /** @var MotorUnit|null $unit */
        $unit = MotorUnit::query()->where('id', $unitId)->lockForUpdate()->first();
        if ($unit && $unit->status === MotorUnit::STATUS_RESERVED) {
            $unit->update(['status' => MotorUnit::STATUS_AVAILABLE]);
            TempMotor::query()->where('master_unit_id', $unit->id)->delete();

            $stock = $this->stockRepo->findOrCreate($unit->dealer_id, $unit->item_code);
            MotorUnitMovement::create([
                'motor_unit_id'    => $unit->id,
                'motor_stock_id'   => $stock->id,
                'dealer_id'        => $unit->dealer_id,
                'item_code'        => $unit->item_code,
                'user_id'          => $user->id,
                'jenis_pergerakan' => MotorUnitMovement::TYPE_RELEASE,
                'status_awal'      => MotorUnit::STATUS_RESERVED,
                'status_akhir'     => MotorUnit::STATUS_AVAILABLE,
                'catatan'          => $catatan,
                'created_at'       => now(),
            ]);
            $stock->syncFromUnits();
        }
    }

    private function assertDealerAccess(Penjualan $penjualan, User $user, bool $allowMeOwnerOnly = false): void
    {
        $roleName = $user->relationLoaded('role')
            ? $user->role?->role_name
            : $user->role()->value('role_name');

        if ($roleName === RoleEnum::SuperAdmin->value) {
            return;
        }

        if ($allowMeOwnerOnly && $roleName === RoleEnum::Me->value && (int) $penjualan->fk_me !== (int) $user->id) {
            throw new RuntimeException('Anda hanya dapat memproses transaksi penjualan milik Anda sendiri.');
        }

        if (! $user->fk_dealer) {
            throw new RuntimeException('Akun Anda belum terhubung dengan dealer manapun.');
        }

        if ((int) $penjualan->fk_dealer !== (int) $user->fk_dealer) {
            throw new RuntimeException('Anda tidak memiliki akses ke transaksi penjualan milik dealer lain.');
        }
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

    private function generateNoFaktur(): string
    {
        do {
            $code = 'FKT-' . now()->format('Ymd') . '-' . strtoupper(Str::random(4));
        } while (Penjualan::where('no_faktur', $code)->exists());

        return $code;
    }
}
