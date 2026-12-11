<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MotorStock extends Model
{
    protected $table = 'motor_stocks';

    protected $fillable = [
        'dealer_id',
        'item_code',
        'stok_tersedia',
        'stok_dalam_proses',
        'stok_dalam_perjalanan',
        'stok_rusak',
        'stok_gudang',
        'stok_terjual',
    ];

    protected function casts(): array
    {
        return [
            'stok_tersedia'         => 'integer',
            'stok_dalam_proses'     => 'integer',
            'stok_dalam_perjalanan' => 'integer',
            'stok_rusak'            => 'integer',
            'stok_gudang'           => 'integer',
            'stok_terjual'          => 'integer',
        ];
    }

    public function dealer(): BelongsTo
    {
        return $this->belongsTo(Dealer::class, 'dealer_id');
    }

    public function motor(): BelongsTo
    {
        return $this->belongsTo(Motor::class, 'item_code', 'item_code');
    }

    /**
     * Query unit fisik motor milik baris stok ini (berdasarkan dealer_id + item_code).
     */
    public function unitsQuery()
    {
        $query = MotorUnit::query()->where('item_code', $this->item_code);

        if ($this->dealer_id === null) {
            $query->whereNull('dealer_id');
        } else {
            $query->where('dealer_id', $this->dealer_id);
        }

        return $query;
    }

    /**
     * Hitung ulang (SUM) kuantitas di tabel motor_stocks dari status unit fisik di motor_units.
     */
    public function syncFromUnits(): self
    {
        $startOfMonth    = now()->startOfMonth();
        $endOfMonth      = now()->endOfMonth();

        $tersedia        = $this->unitsQuery()->where('status', MotorUnit::STATUS_AVAILABLE)->count();
        $dalamProses     = $this->unitsQuery()->where('status', MotorUnit::STATUS_RESERVED)->count();
        $dalamPerjalanan = $this->unitsQuery()->whereIn('status', [MotorUnit::STATUS_IN_TRANSIT, MotorUnit::STATUS_IN_TRANSIT_RETURN])->count();
        $rusak           = $this->unitsQuery()->where('status', MotorUnit::STATUS_DAMAGED)->count();
        $terjual         = $this->unitsQuery()
            ->where('status', MotorUnit::STATUS_SOLD)
            ->where(function ($q) use ($startOfMonth, $endOfMonth) {
                $q->whereBetween('tanggal_terjual', [$startOfMonth, $endOfMonth])
                    ->orWhere(function ($sub) use ($startOfMonth, $endOfMonth) {
                        $sub->whereNull('tanggal_terjual')
                            ->whereBetween('updated_at', [$startOfMonth, $endOfMonth]);
                    });
            })
            ->count();
        $gudang          = $tersedia + $dalamProses;

        $this->update([
            'stok_tersedia'         => $tersedia,
            'stok_dalam_proses'     => $dalamProses,
            'stok_dalam_perjalanan' => $dalamPerjalanan,
            'stok_rusak'            => $rusak,
            'stok_gudang'           => $gudang,
            'stok_terjual'          => $terjual,
        ]);

        return $this->fresh(['dealer', 'motor']);
    }
}
