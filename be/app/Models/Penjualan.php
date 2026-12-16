<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Penjualan extends Model
{
    public const STATUS_MENUNGGU_VERIFIKASI = 'MENUNGGU_VERIFIKASI';
    public const STATUS_DISETUJUI           = 'DISETUJUI';
    public const STATUS_DIPROSES            = 'DIPROSES';
    public const STATUS_MENUNGGU_PEMBAYARAN = 'MENUNGGU_PEMBAYARAN';
    public const STATUS_SELESAI             = 'SELESAI';
    public const STATUS_DIREVISI            = 'DIREVISI';
    public const STATUS_DIBATALKAN          = 'DIBATALKAN';

    public const METODE_CASH     = 'CASH';
    public const METODE_TRANSFER = 'TRANSFER';

    protected $table = 'penjualans';

    protected $appends = [
        'stnk_data',
    ];

    protected $fillable = [
        'no_spk',
        'no_faktur',
        'fk_dealer',
        'fk_me',
        'fk_pembeli',
        'fk_konsumen_stnk',
        'stnk_sama_dengan_ktp',
        'fk_motor_unit',
        'fk_motor_price',
        'jenis_bbn',
        'harga_otr',
        'diskon',
        'total_bayar',
        'status',
        'catatan',
        'tanggal_penjualan',
        'disetujui_oleh',
        'disetujui_pada',
        'dibatalkan_oleh',
        'dibatalkan_pada',
        'alasan_batal',
        'tanggal_faktur',
        'diambil_oleh',
        'diambil_pada',
    ];

    protected function casts(): array
    {
        return [
            'stnk_sama_dengan_ktp' => 'boolean',
            'harga_otr'            => 'decimal:2',
            'diskon'               => 'decimal:2',
            'total_bayar'          => 'decimal:2',
            'tanggal_penjualan'    => 'datetime',
            'disetujui_pada'       => 'datetime',
            'dibatalkan_pada'      => 'datetime',
            'tanggal_faktur'       => 'datetime',
            'diambil_pada'         => 'datetime',
        ];
    }

    public function dealer(): BelongsTo
    {
        return $this->belongsTo(Dealer::class, 'fk_dealer');
    }

    public function me(): BelongsTo
    {
        return $this->belongsTo(User::class, 'fk_me');
    }

    public function pembeli(): BelongsTo
    {
        return $this->belongsTo(PenjualanPembeli::class, 'fk_pembeli');
    }

    public function konsumenStnk(): BelongsTo
    {
        return $this->belongsTo(KonsumenStnk::class, 'fk_konsumen_stnk');
    }

    public function motorUnit(): BelongsTo
    {
        return $this->belongsTo(MotorUnit::class, 'fk_motor_unit');
    }

    public function motorPrice(): BelongsTo
    {
        return $this->belongsTo(MotorPrice::class, 'fk_motor_price');
    }

    public function disetujuiOleh(): BelongsTo
    {
        return $this->belongsTo(User::class, 'disetujui_oleh');
    }

    public function dibatalkanOleh(): BelongsTo
    {
        return $this->belongsTo(User::class, 'dibatalkan_oleh');
    }

    public function diambilOleh(): BelongsTo
    {
        return $this->belongsTo(User::class, 'diambil_oleh');
    }

    public function logs(): HasMany
    {
        return $this->hasMany(LogPenjualan::class, 'fk_penjualan')->latest('id');
    }

    public function pembayaran(): HasOne
    {
        return $this->hasOne(Pembayaran::class, 'fk_penjualan');
    }

    protected function stnkData(): Attribute
    {
        return Attribute::get(function (): ?array {
            if (! $this->stnk_sama_dengan_ktp) {
                $stnk = $this->relationLoaded('konsumenStnk')
                    ? $this->getRelation('konsumenStnk')
                    : $this->konsumenStnk()->first();

                if ($stnk) {
                    return [
                        'sama_dengan_ktp'   => false,
                        'konsumen_stnk_id'  => $stnk->id,
                        'nik'               => $stnk->nik,
                        'nama'              => $stnk->nama,
                        'alamat'            => $stnk->alamat,
                        'rt'                => $stnk->rt,
                        'rw'                => $stnk->rw,
                        'fk_kelurahan'      => $stnk->fk_kelurahan,
                        'fk_kecamatan'      => $stnk->fk_kecamatan,
                        'fk_kabupaten_kota' => $stnk->fk_kabupaten_kota,
                        'fk_provinsi'       => $stnk->fk_provinsi,
                        'phone'             => $stnk->phone,
                        'hubungan'          => $stnk->relation,
                    ];
                }
            }

            $pembeli = $this->relationLoaded('pembeli')
                ? $this->getRelation('pembeli')
                : $this->pembeli()->first();

            if (! $pembeli) {
                return null;
            }

            return [
                'sama_dengan_ktp'   => true,
                'konsumen_stnk_id'  => null,
                'nik'               => $pembeli->nik,
                'nama'              => $pembeli->konsumen_name,
                'alamat'            => $pembeli->ktp_address,
                'rt'                => $pembeli->rt,
                'rw'                => $pembeli->rw,
                'fk_kelurahan'      => $pembeli->fk_kelurahan,
                'fk_kecamatan'      => $pembeli->fk_kecamatan,
                'fk_kabupaten_kota' => $pembeli->fk_kabupaten_kota,
                'fk_provinsi'       => $pembeli->fk_provinsi,
                'phone'             => $pembeli->phone,
                'hubungan'          => 'Diri Sendiri',
            ];
        });
    }
}
