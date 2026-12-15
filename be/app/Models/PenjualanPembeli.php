<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class PenjualanPembeli extends Model
{
    protected $table = 'penjualan_pembelis';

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
}
