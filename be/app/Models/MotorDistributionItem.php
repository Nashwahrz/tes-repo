<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MotorDistributionItem extends Model
{
    public const STATUS_IN_TRANSIT     = 'IN_TRANSIT';
    public const STATUS_CONFIRMED      = 'CONFIRMED';
    public const STATUS_PENDING_RETURN = 'PENDING_RETURN';
    public const STATUS_RETURNED       = 'RETURNED';

    protected $table = 'motor_distribution_items';

    protected $fillable = [
        'motor_distribution_id',
        'motor_unit_id',
        'status',
        'return_reason',
        'confirmed_at',
    ];

    protected function casts(): array
    {
        return [
            'confirmed_at' => 'datetime',
        ];
    }

    public function distribution(): BelongsTo
    {
        return $this->belongsTo(MotorDistribution::class, 'motor_distribution_id');
    }

    public function unit(): BelongsTo
    {
        return $this->belongsTo(MotorUnit::class, 'motor_unit_id');
    }
}
