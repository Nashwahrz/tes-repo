<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KwitansiNumber extends Model
{
    public const STATUS_TERSEDIA = 'TERSEDIA';
    public const STATUS_TERPAKAI = 'TERPAKAI';

    protected $table = 'master.kwitansi_numbers';

    protected $fillable = [
        'fk_dealer',
        'kode_dealer',
        'nomor_urut',
        'no_kwitansi',
        'status',
        'fk_pembayaran',
        'generated_by',
        'used_by',
        'used_at',
    ];

    protected function casts(): array
    {
        return [
            'nomor_urut' => 'integer',
            'used_at'    => 'datetime',
        ];
    }

    public function dealer(): BelongsTo
    {
        return $this->belongsTo(Dealer::class, 'fk_dealer');
    }

    public function pembayaran(): BelongsTo
    {
        return $this->belongsTo(Pembayaran::class, 'fk_pembayaran');
    }

    public function generatedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'generated_by');
    }

    public function usedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'used_by');
    }
}
