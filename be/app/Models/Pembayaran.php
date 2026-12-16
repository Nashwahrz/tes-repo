<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Pembayaran extends Model
{
    protected $table = 'pembayarans';

    protected $fillable = [
        'no_kwitansi',
        'fk_penjualan',
        'fk_dealer',
        'fk_kasir',
        'metode_pembayaran',
        'total_tagihan',
        'jumlah_bayar',
        'kembalian',
        'bukti_transfer',
        'tanggal_bayar',
        'catatan',
    ];

    protected function casts(): array
    {
        return [
            'total_tagihan' => 'decimal:2',
            'jumlah_bayar'  => 'decimal:2',
            'kembalian'     => 'decimal:2',
            'tanggal_bayar' => 'datetime',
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

    public function kasir(): BelongsTo
    {
        return $this->belongsTo(User::class, 'fk_kasir');
    }
}
