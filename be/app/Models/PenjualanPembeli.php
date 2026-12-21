<?php

namespace App\Models;

use App\Enums\SignedUrlLifetime;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Facades\URL;

class PenjualanPembeli extends Model
{
    protected $table = 'penjualan_pembelis';

    protected $appends = [
        'foto_ktp_url',
    ];

    protected $fillable = [
        'fk_konsumen',
        'nik',
        'konsumen_name',
        'fk_temp_lahir',
        'birth_date',
        'gender',
        'ktp_address',
        'domicile_address',
        'latitude',
        'longitude',
        'rt',
        'rw',
        'fk_kelurahan',
        'fk_kecamatan',
        'fk_kabupaten_kota',
        'fk_provinsi',
        'fk_agama',
        'marital_status',
        'fk_pekerjaan',
        'nationality',
        'phone',
        'email',
        'foto_ktp',
    ];

    protected function casts(): array
    {
        return [
            'birth_date' => 'date',
            'latitude'   => 'decimal:7',
            'longitude'  => 'decimal:7',
        ];
    }

    public function konsumen(): BelongsTo
    {
        return $this->belongsTo(Konsumen::class, 'fk_konsumen');
    }

    public function penjualan(): HasOne
    {
        return $this->hasOne(Penjualan::class, 'fk_pembeli');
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

    public function pekerjaan(): BelongsTo
    {
        return $this->belongsTo(Pekerjaan::class, 'fk_pekerjaan', 'pekerjaan_code');
    }

    public function agama(): BelongsTo
    {
        return $this->belongsTo(Agama::class, 'fk_agama', 'agama_code');
    }

    public function tempLahir(): BelongsTo
    {
        return $this->belongsTo(KabupatenKota::class, 'fk_temp_lahir', 'kabupaten_kota_code');
    }

    public function toArray(): array
    {
        $array = parent::toArray();

        $array['fk_temp_lahir']     = $this->fk_temp_lahir ? ($this->tempLahir?->kabupaten_kota_name ?? $this->fk_temp_lahir) : null;
        $array['fk_kelurahan']      = $this->fk_kelurahan ? ($this->kelurahan?->kelurahan_name ?? $this->fk_kelurahan) : null;
        $array['fk_kecamatan']      = $this->fk_kecamatan ? ($this->kecamatan?->kecamatan_name ?? $this->fk_kecamatan) : null;
        $array['fk_kabupaten_kota'] = $this->fk_kabupaten_kota ? ($this->kabupatenKota?->kabupaten_kota_name ?? $this->fk_kabupaten_kota) : null;
        $array['fk_provinsi']       = $this->fk_provinsi ? ($this->provinsi?->provinsi_name ?? $this->fk_provinsi) : null;
        $array['fk_pekerjaan']      = $this->fk_pekerjaan ? ($this->pekerjaan?->pekerjaan_name ?? $this->fk_pekerjaan) : null;
        $array['fk_agama']          = $this->fk_agama ? ($this->agama?->agama_name ?? $this->fk_agama) : null;

        unset($array['temp_lahir'], $array['kelurahan'], $array['kecamatan'], $array['kabupaten_kota'], $array['provinsi'], $array['pekerjaan'], $array['agama']);

        return $array;
    }

    protected function fotoKtpUrl(): Attribute
    {
        return Attribute::get(function (): ?string {
            if (! $this->foto_ktp || ! $this->fk_konsumen) {
                return null;
            }

            return URL::temporarySignedRoute(
                'konsumens.foto-ktp',
                now()->addMinutes(SignedUrlLifetime::FotoKtp->value),
                ['id' => $this->fk_konsumen],
                false
            );
        });
    }
}
