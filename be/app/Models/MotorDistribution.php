<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MotorDistribution extends Model
{
    public const STATUS_IN_TRANSIT     = 'IN_TRANSIT';
    public const STATUS_PARTIAL        = 'SEBAGIAN_SAMPAI';
    public const STATUS_DELIVERED      = 'SUDAH_SAMPAI';
    public const STATUS_PENDING_RETURN = 'MENUNGGU_RETUR';
    public const STATUS_RETURNED       = 'RETUR';

    protected $table = 'motor_distributions';

    protected $appends = [
        'status_label',
    ];

    protected $fillable = [
        'batch_code',
        'dealer_id',
        'distributed_by',
        'distributed_at',
        'status',
        'confirmed_by',
        'confirmed_at',
        'catatan',
    ];

    protected function casts(): array
    {
        return [
            'distributed_at' => 'datetime',
            'confirmed_at'   => 'datetime',
        ];
    }

    public function getStatusLabelAttribute(): string
    {
        return match ($this->status) {
            self::STATUS_DELIVERED      => 'Sudah Sampai',
            self::STATUS_PARTIAL        => 'Sebagian Sampai',
            self::STATUS_PENDING_RETURN => 'Menunggu Konfirmasi Retur',
            self::STATUS_RETURNED       => 'Retur',
            default                     => 'Dalam Perjalanan',
        };
    }

    public function dealer(): BelongsTo
    {
        return $this->belongsTo(Dealer::class, 'dealer_id');
    }

    public function distributedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'distributed_by');
    }

    public function confirmedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'confirmed_by');
    }

    public function items(): HasMany
    {
        return $this->hasMany(MotorDistributionItem::class, 'motor_distribution_id');
    }
}
