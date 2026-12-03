<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TempMotorPrice extends Model
{
    public const STATUS_PENDING  = 'PENDING';
    public const STATUS_APPROVED = 'APPROVED';
    public const STATUS_REJECTED = 'REJECTED';

    protected $table = 'temp.temp_motor_prices';

    protected $fillable = [
        'motor_price_id',
        'item_code',
        'tahun_produksi',
        'harga_kosong_lama',
        'bbn_tnkb_hitam_lama',
        'bbn_tnkb_merah_lama',
        'harga_kosong_baru',
        'bbn_tnkb_hitam_baru',
        'bbn_tnkb_merah_baru',
        'status',
        'requested_by',
        'approved_by',
        'approved_at',
        'catatan',
    ];

    protected function casts(): array
    {
        return [
            'tahun_produksi'      => 'integer',
            'harga_kosong_lama'   => 'decimal:2',
            'bbn_tnkb_hitam_lama' => 'decimal:2',
            'bbn_tnkb_merah_lama' => 'decimal:2',
            'harga_kosong_baru'   => 'decimal:2',
            'bbn_tnkb_hitam_baru' => 'decimal:2',
            'bbn_tnkb_merah_baru' => 'decimal:2',
            'approved_at'         => 'datetime',
        ];
    }

    public function motorPrice(): BelongsTo
    {
        return $this->belongsTo(MotorPrice::class, 'motor_price_id');
    }

    public function motor(): BelongsTo
    {
        return $this->belongsTo(Motor::class, 'item_code', 'item_code');
    }

    public function requestedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by');
    }

    public function approvedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }
}
