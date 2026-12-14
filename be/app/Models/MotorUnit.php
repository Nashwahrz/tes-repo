<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class MotorUnit extends Model
{
    public const STATUS_AVAILABLE         = 'AVAILABLE';
    public const STATUS_RESERVED          = 'RESERVED';
    public const STATUS_SOLD              = 'SOLD';
    public const STATUS_IN_TRANSIT        = 'IN_TRANSIT';
    public const STATUS_IN_TRANSIT_RETURN = 'IN_TRANSIT_RETURN';
    public const STATUS_DAMAGED           = 'DAMAGED';

    protected $table = 'motor_units';

    protected $appends = [
        'dealer_name',
        'motor_price',
        'detected_tahun_produksi',
        'recommended_motor_price_id',
        'bbn_options',
    ];

    protected $fillable = [
        'dealer_id',
        'item_code',
        'tahun_produksi',
        'kode_do',
        'no_surat_jalan',
        'tgl_surat_jalan',
        'no_polisi',
        'kode_negara',
        'nomor_rangka',
        'nomor_mesin',
        'status',
        'tanggal_terjual',
    ];

    protected function casts(): array
    {
        return [
            'tahun_produksi'  => 'integer',
            'tgl_surat_jalan' => 'date:Y-m-d',
            'tanggal_terjual' => 'datetime',
        ];
    }

    public function dealer(): BelongsTo
    {
        return $this->belongsTo(Dealer::class, 'dealer_id');
    }

    /**
     * Nama dealer unit; otomatis terbaca "Main Dealer" jika belum didistribusikan (dealer_id null).
     */
    public function getDealerNameAttribute(): string
    {
        if ($this->dealer_id === null) {
            return 'Main Dealer';
        }

        if ($this->relationLoaded('dealer')) {
            return $this->dealer?->dealer_name ?? 'Main Dealer';
        }

        return 'Main Dealer';
    }

    public function motor(): BelongsTo
    {
        return $this->belongsTo(Motor::class, 'item_code', 'item_code');
    }

    public function motorPrices(): HasMany
    {
        return $this->hasMany(MotorPrice::class, 'item_code', 'item_code')
            ->orderByDesc('tahun_produksi');
    }

    /**
     * Harga aktif yang cocok berdasarkan item_code dan tahun_produksi unit.
     */
    public function getMotorPriceAttribute(): ?MotorPrice
    {
        if (! $this->relationLoaded('motorPrices')) {
            return null;
        }

        if ($this->tahun_produksi === null) {
            return null;
        }

        return $this->motorPrices
            ->first(fn (MotorPrice $p) => (int) $p->tahun_produksi === (int) $this->tahun_produksi && $p->getRawOriginal('status'));
    }

    public function tempMotor(): HasOne
    {
        return $this->hasOne(TempMotor::class, 'master_unit_id');
    }

    public function movements(): HasMany
    {
        return $this->hasMany(MotorUnitMovement::class, 'motor_unit_id');
    }

    public function distributionItems(): HasMany
    {
        return $this->hasMany(MotorDistributionItem::class, 'motor_unit_id');
    }

    /**
     * Ekstrak tahun produksi dari digit ke-10 Nomor Rangka (VIN 17 karakter ISO 3779).
     */
    public function getDetectedTahunProduksiAttribute(): ?int
    {
        $vin = strtoupper(trim((string) $this->nomor_rangka));
        if (strlen($vin) !== 17) {
            return null;
        }

        $map = [
            'L' => 2020,
            'M' => 2021,
            'N' => 2022,
            'P' => 2023,
            'R' => 2024,
            'S' => 2025,
            'T' => 2026,
            'V' => 2027,
            'W' => 2028,
            'X' => 2029,
            'Y' => 2030,
        ];

        return $map[$vin[9]] ?? null;
    }

    /**
     * Rekomendasi ID master harga: cocokkan tahun VIN dengan motorPrices, fallback ke tahun terbaru aktif.
     */
    public function getRecommendedMotorPriceIdAttribute(): ?int
    {
        if (! $this->relationLoaded('motorPrices')) {
            return null;
        }

        $prices = $this->motorPrices;
        if ($prices->isEmpty()) {
            return null;
        }

        $detectedYear = $this->detected_tahun_produksi;
        if ($detectedYear !== null) {
            $matched = $prices->firstWhere('tahun_produksi', $detectedYear);
            if ($matched) {
                return $matched->id;
            }
        }

        return $prices->first()?->id;
    }

    /**
     * Daftar opsi BBN beserta harga OTR yang langsung siap ditampilkan dari data unit.
     *
     * @return array<int, array<string, mixed>>
     */
    public function getBbnOptionsAttribute(): array
    {
        if (! $this->relationLoaded('motorPrices')) {
            return [];
        }

        $price = $this->motor_price;
        if (! $price && $this->recommended_motor_price_id) {
            $price = $this->motorPrices->firstWhere('id', $this->recommended_motor_price_id);
        }

        if (! $price) {
            return [];
        }

        return [
            [
                'jenis_bbn'    => 'HITAM',
                'label'        => 'BBN Hitam (Pribadi)',
                'bbn_amount'   => (float) $price->bbn_tnkb_hitam,
                'harga_kosong' => (float) $price->harga_kosong,
                'harga_otr'    => (float) $price->otr_hitam,
            ],
            [
                'jenis_bbn'    => 'MERAH',
                'label'        => 'BBN Merah (Dinas/Instansi)',
                'bbn_amount'   => (float) $price->bbn_tnkb_merah,
                'harga_kosong' => (float) $price->harga_kosong,
                'harga_otr'    => (float) $price->otr_merah,
            ],
        ];
    }
}
