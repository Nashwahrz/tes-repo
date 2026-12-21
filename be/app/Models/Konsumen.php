<?php

namespace App\Models;

use App\Enums\JenisKelamin;
use App\Enums\SignedUrlLifetime;
use App\Enums\StatusKonsumen;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\URL;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;

class Konsumen extends Model
{
    // use LogsActivity;

    // public function getActivitylogOptions(): LogOptions
    // {
    //     return LogOptions::defaults()
    //         ->useLogName('konsumen')
    //         ->logOnly([
    //             'nik',
    //             'konsumen_name',
    //             'fk_temp_lahir',
    //             'birth_date',
    //             'gender',
    //             'ktp_address',
    //             'domicile_address',
    //             'latitude',
    //             'longitude',
    //             'rt',
    //             'rw',
    //             'fk_kelurahan',
    //             'fk_kecamatan',
    //             'fk_kabupaten_kota',
    //             'fk_provinsi',
    //             'fk_agama',
    //             'marital_status',
    //             'fk_pekerjaan',
    //             'nationality',
    //             'phone',
    //             'email',
    //             'foto_ktp',
    //         ])
    //         ->logOnlyDirty()
    //         ->dontSubmitEmptyLogs();
    // }

    protected $fillable = [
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

    protected $appends = ['foto_ktp_url', 'status', 'stnk_data'];

    protected function casts(): array
    {
        return [
            'birth_date' => 'date',
            'gender'     => JenisKelamin::class,
            'latitude'   => 'decimal:7',
            'longitude'  => 'decimal:7',
        ];
    }

    protected function stnkData(): Attribute
    {
        return Attribute::get(function (): array {
            /** @var KonsumenStnk|null $stnk */
            $stnk = $this->relationLoaded('activeStnk')
                ? $this->getRelation('activeStnk')
                : $this->activeStnk()->first();

            if (! $stnk) {
                return [
                    'sama_dengan_ktp'   => true,
                    'konsumen_stnk_id'  => null,
                    'nik'               => $this->nik,
                    'nama'              => $this->konsumen_name,
                    'alamat'            => $this->ktp_address,
                    'rt'                => $this->rt,
                    'rw'                => $this->rw,
                    'fk_kelurahan'      => $this->fk_kelurahan ? ($this->kelurahan?->kelurahan_name ?? $this->fk_kelurahan) : null,
                    'fk_kecamatan'      => $this->fk_kecamatan ? ($this->kecamatan?->kecamatan_name ?? $this->fk_kecamatan) : null,
                    'fk_kabupaten_kota' => $this->fk_kabupaten_kota ? ($this->kabupatenKota?->kabupaten_kota_name ?? $this->fk_kabupaten_kota) : null,
                    'fk_provinsi'       => $this->fk_provinsi ? ($this->provinsi?->provinsi_name ?? $this->fk_provinsi) : null,
                    'phone'             => $this->phone,
                    'hubungan'          => 'Diri Sendiri',
                ];
            }

            return [
                'sama_dengan_ktp'   => false,
                'konsumen_stnk_id'  => $stnk->id,
                'nik'               => $stnk->nik,
                'nama'              => $stnk->nama,
                'alamat'            => $stnk->alamat,
                'rt'                => $stnk->rt,
                'rw'                => $stnk->rw,
                'fk_kelurahan'      => $stnk->fk_kelurahan ? ($stnk->kelurahan?->kelurahan_name ?? $stnk->fk_kelurahan) : null,
                'fk_kecamatan'      => $stnk->fk_kecamatan ? ($stnk->kecamatan?->kecamatan_name ?? $stnk->fk_kecamatan) : null,
                'fk_kabupaten_kota' => $stnk->fk_kabupaten_kota ? ($stnk->kabupatenKota?->kabupaten_kota_name ?? $stnk->fk_kabupaten_kota) : null,
                'fk_provinsi'       => $stnk->fk_provinsi ? ($stnk->provinsi?->provinsi_name ?? $stnk->fk_provinsi) : null,
                'phone'             => $stnk->phone,
                'hubungan'          => $stnk->relation,
            ];
        });
    }

    protected function status(): Attribute
    {
        return Attribute::get(fn () => StatusKonsumen::Diterima);
    }

    protected function fotoKtpUrl(): Attribute
    {
        return Attribute::get(function () {
            if (!$this->foto_ktp || !$this->exists) {
                return null;
            }

            return URL::temporarySignedRoute(
                'konsumens.foto-ktp',
                now()->addMinutes(SignedUrlLifetime::FotoKtp->value),
                ['id' => $this->getKey()],
                false
            );
        });
    }

    public function konsumenMes()
    {
        return $this->hasMany(KonsumenMe::class, 'fk_konsumen');
    }

    public function scopeEmpty($query)
    {
        return $query->whereNull('id');
    }

    public function mes()
    {
        return $this->belongsToMany(User::class, (new KonsumenMe())->getTable(), 'fk_konsumen', 'fk_me');
    }

    public function tempKonsumens()
    {
        return $this->hasMany(TempKonsumen::class, 'fk_konsumen');
    }

    public function tempatLahir()
    {
        return $this->belongsTo(KabupatenKota::class, 'fk_temp_lahir', 'kabupaten_kota_code');
    }

    public function kelurahan()
    {
        return $this->belongsTo(Kelurahan::class, 'fk_kelurahan', 'kelurahan_code');
    }

    public function kecamatan()
    {
        return $this->belongsTo(Kecamatan::class, 'fk_kecamatan', 'kecamatan_code');
    }

    public function kabupatenKota()
    {
        return $this->belongsTo(KabupatenKota::class, 'fk_kabupaten_kota', 'kabupaten_kota_code');
    }

    public function provinsi()
    {
        return $this->belongsTo(Provinsi::class, 'fk_provinsi', 'provinsi_code');
    }

    public function agama()
    {
        return $this->belongsTo(Agama::class, 'fk_agama', 'agama_code');
    }

    public function pekerjaan()
    {
        return $this->belongsTo(Pekerjaan::class, 'fk_pekerjaan', 'pekerjaan_code');
    }

    public function stnks()
    {
        return $this->hasMany(KonsumenStnk::class, 'fk_konsumen')->latest('id');
    }

    public function activeStnk()
    {
        return $this->hasOne(KonsumenStnk::class, 'fk_konsumen')->where('is_active', true)->latest('id');
    }

    public function toArray(): array
    {
        $array = parent::toArray();

        $array['fk_temp_lahir']     = $this->fk_temp_lahir ? ($this->tempatLahir?->kabupaten_kota_name ?? $this->fk_temp_lahir) : null;
        $array['fk_kelurahan']      = $this->fk_kelurahan ? ($this->kelurahan?->kelurahan_name ?? $this->fk_kelurahan) : null;
        $array['fk_kecamatan']      = $this->fk_kecamatan ? ($this->kecamatan?->kecamatan_name ?? $this->fk_kecamatan) : null;
        $array['fk_kabupaten_kota'] = $this->fk_kabupaten_kota ? ($this->kabupatenKota?->kabupaten_kota_name ?? $this->fk_kabupaten_kota) : null;
        $array['fk_provinsi']       = $this->fk_provinsi ? ($this->provinsi?->provinsi_name ?? $this->fk_provinsi) : null;
        $array['fk_pekerjaan']      = $this->fk_pekerjaan ? ($this->pekerjaan?->pekerjaan_name ?? $this->fk_pekerjaan) : null;
        $array['fk_agama']          = $this->fk_agama ? ($this->agama?->agama_name ?? $this->fk_agama) : null;

        unset(
            $array['tempat_lahir'],
            $array['kelurahan'],
            $array['kecamatan'],
            $array['kabupaten_kota'],
            $array['provinsi'],
            $array['pekerjaan'],
            $array['agama']
        );

        return $array;
    }
}
