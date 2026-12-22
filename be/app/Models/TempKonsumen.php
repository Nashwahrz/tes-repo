<?php

namespace App\Models;

use App\Enums\JenisKelamin;
use App\Enums\SignedUrlLifetime;
use App\Enums\StatusKonsumen;
use App\Enums\TypeTempKonsumen;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\URL;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;

class TempKonsumen extends Model
{
    // use LogsActivity;

    protected $table = 'temp.temp_konsumens';

    protected $fillable = [
        'fk_me',
        'fk_konsumen',
        'type',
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
        'status',
        'note',
        'old_data',
        'verified_by',
        'verified_at',
    ];

    protected $appends = ['foto_ktp_url'];

    protected function casts(): array
    {
        return [
            'type'         => TypeTempKonsumen::class,
            'birth_date'   => 'date',
            'gender'       => JenisKelamin::class,
            'status'       => StatusKonsumen::class,
            'latitude'     => 'decimal:7',
            'longitude'    => 'decimal:7',
            'old_data'     => 'array',
            'verified_at'  => 'datetime',
        ];
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->useLogName('temp konsumen')
            ->logOnly(['fk_me', 'fk_konsumen', 'type', 'nik', 'konsumen_name', 'status', 'note', 'verified_by'])
            ->logOnlyDirty()
            ->dontSubmitEmptyLogs();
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
                ['id' => $this->getKey(), 'type' => 'temp'],
                false
            );
        });
    }

    protected function catatanPenolakan(): Attribute
    {
        return Attribute::get(fn () => $this->catatan);
    }

    public function me()
    {
        return $this->belongsTo(User::class, 'fk_me');
    }

    public function konsumen()
    {
        return $this->belongsTo(Konsumen::class, 'fk_konsumen');
    }

    public function verifiedBy()
    {
        return $this->belongsTo(User::class, 'verified_by');
    }

    public function verifikator()
    {
        return $this->verifiedBy();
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
