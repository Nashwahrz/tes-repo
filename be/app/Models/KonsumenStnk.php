<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KonsumenStnk extends Model
{
    protected $table = 'konsumen_stnks';

    protected $fillable = [
        'fk_konsumen',
        'nik',
        'nama',
        'alamat',
        'rt',
        'rw',
        'fk_kelurahan',
        'fk_kecamatan',
        'fk_kabupaten_kota',
        'fk_provinsi',
        'phone',
        'relation',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    public function konsumen(): BelongsTo
    {
        return $this->belongsTo(Konsumen::class, 'fk_konsumen');
    }

    public function kelurahan(): BelongsTo
    {
        return $this->belongsTo(Kelurahan::class, 'fk_kelurahan', 'kelurahan_code');
    }

    public function kecamatan(): BelongsTo
    {
        return $this->belongsTo(Kecamatan::class, 'fk_kecamatan', 'kecamatan_code');
    }

    public function kabupatenKota(): BelongsTo
    {
        return $this->belongsTo(KabupatenKota::class, 'fk_kabupaten_kota', 'kabupaten_kota_code');
    }

    public function provinsi(): BelongsTo
    {
        return $this->belongsTo(Provinsi::class, 'fk_provinsi', 'provinsi_code');
    }

    public function toArray(): array
    {
        $array = parent::toArray();

        $array['fk_kelurahan']      = $this->fk_kelurahan ? ($this->kelurahan?->kelurahan_name ?? $this->fk_kelurahan) : null;
        $array['fk_kecamatan']      = $this->fk_kecamatan ? ($this->kecamatan?->kecamatan_name ?? $this->fk_kecamatan) : null;
        $array['fk_kabupaten_kota'] = $this->fk_kabupaten_kota ? ($this->kabupatenKota?->kabupaten_kota_name ?? $this->fk_kabupaten_kota) : null;
        $array['fk_provinsi']       = $this->fk_provinsi ? ($this->provinsi?->provinsi_name ?? $this->fk_provinsi) : null;

        unset($array['kelurahan'], $array['kecamatan'], $array['kabupaten_kota'], $array['provinsi']);

        return $array;
    }
}
