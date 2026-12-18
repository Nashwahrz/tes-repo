<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LogPenjualan extends Model
{
    public const AKSI_DIBUAT         = 'DIBUAT';
    public const AKSI_DISETUJUI      = 'DISETUJUI';
    public const AKSI_DIREVISI       = 'DIREVISI';
    public const AKSI_DIAJUKAN_ULANG = 'DIAJUKAN_ULANG';
    public const AKSI_TAKE_UNIT      = 'TAKE_UNIT';
    public const AKSI_DIBAYAR        = 'DIBAYAR';
    public const AKSI_VERIFIKASI_ADH = 'VERIFIKASI_ADH';
    public const AKSI_DIBATALKAN     = 'DIBATALKAN';

    public const UPDATED_AT = null;

    protected $table = 'log.log_penjualans';

    protected $fillable = [
        'fk_penjualan',
        'fk_dealer',
        'no_spk',
        'no_faktur',
        'aksi',
        'status_awal',
        'status_akhir',
        'user_id',
        'catatan',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'created_at' => 'datetime',
        ];
    }

    public function penjualan(): BelongsTo
    {
        return $this->belongsTo(Penjualan::class, 'fk_penjualan');
    }

    public function dealer(): BelongsTo
    {
        return $this->belongsTo(Dealer::class, 'fk_dealer');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
