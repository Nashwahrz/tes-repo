<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Penjualan extends Model
{
    public const STATUS_MENUNGGU_VERIFIKASI = 'MENUNGGU_VERIFIKASI';
    public const STATUS_DIPROSES            = 'DIPROSES';
    public const STATUS_SELESAI             = 'SELESAI';
    public const STATUS_DIBATALKAN          = 'DIBATALKAN';

    public const METODE_CASH     = 'CASH';
    public const METODE_TRANSFER = 'TRANSFER';

    protected $table = 'penjualans';

    protected $fillable = [
        'no_spk',
        'fk_dealer',
        'fk_me',
        'fk_konsumen',
        'fk_konsumen_stnk',
        'stnk_sama_dengan_ktp',
        'fk_motor_unit',
        'fk_motor_price',
        'jenis_bbn',
        'metode_pembayaran',
        'harga_otr',
        'diskon',
        'uang_muka',
        'total_bayar',
        'nama_leasing',
        'tenor',
        'angsuran',
        'status',
        'catatan',
        'tanggal_penjualan',
        'disetujui_oleh',
        'disetujui_pada',
        'dibatalkan_oleh',
        'dibatalkan_pada',
        'alasan_batal',
    ];

    protected function casts(): array
    {
        return [
            'stnk_sama_dengan_ktp' => 'boolean',
            'harga_otr'            => 'decimal:2',
            'diskon'               => 'decimal:2',
            'uang_muka'            => 'decimal:2',
            'total_bayar'          => 'decimal:2',
            'tenor'                => 'integer',
            'angsuran'             => 'decimal:2',
            'tanggal_penjualan'    => 'datetime',
            'disetujui_pada'       => 'datetime',
            'dibatalkan_pada'      => 'datetime',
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

    public function konsumen(): BelongsTo
    {
        return $this->belongsTo(Konsumen::class, 'fk_konsumen');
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
}
