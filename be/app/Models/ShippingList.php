<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ShippingList extends Model
{
    public const STATUS_PENDING   = 'PENDING';
    public const STATUS_PROCESSED = 'PROCESSED';
    public const STATUS_PARTIAL   = 'PARTIAL';
    public const STATUS_FAILED    = 'FAILED';

    protected $table = 'shipping_lists';

    protected $fillable = [
        'file_name',
        'original_name',
        'file_extension',
        'file_size',
        'file_hash',
        'total_rows',
        'success_count',
        'failed_count',
        'status',
        'errors',
        'uploaded_by',
        'processed_at',
    ];

    protected function casts(): array
    {
        return [
            'file_size'     => 'integer',
            'total_rows'    => 'integer',
            'success_count' => 'integer',
            'failed_count'  => 'integer',
            'errors'        => 'array',
            'processed_at'  => 'datetime',
        ];
    }

    public function uploadedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }
}
