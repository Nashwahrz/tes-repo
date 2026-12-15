<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('penjualan_pembelis', function (Blueprint $table) {
            $table->id();
            $table->foreignId('fk_konsumen')->nullable()->constrained('konsumens')->nullOnDelete();
            $table->string('nik', 16)->index();
            $table->string('konsumen_name');
            $table->string('fk_temp_lahir')->nullable();
            $table->date('birth_date')->nullable();
            $table->string('gender')->nullable();
            $table->string('ktp_address');
            $table->string('domicile_address')->nullable();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->string('rt', 3)->nullable();
            $table->string('rw', 3)->nullable();
            $table->string('fk_kelurahan')->nullable();
            $table->string('fk_kecamatan')->nullable();
            $table->string('fk_kabupaten_kota')->nullable();
            $table->string('fk_provinsi')->nullable();
            $table->string('fk_agama')->nullable();
            $table->string('marital_status')->nullable();
            $table->string('fk_pekerjaan')->nullable();
            $table->string('nationality')->nullable();
            $table->string('phone', 20);
            $table->string('email')->nullable();
            $table->string('foto_ktp')->nullable();
            $table->timestamps();
        });

        Schema::table('penjualans', function (Blueprint $table) {
            $table->foreignId('fk_pembeli')->nullable()->after('fk_me')->constrained('penjualan_pembelis')->restrictOnDelete();
        });

        $existingSales = DB::table('penjualans')->whereNotNull('fk_konsumen')->get(['id', 'fk_konsumen']);
        foreach ($existingSales as $sale) {
            $konsumen = DB::table('konsumens')->where('id', $sale->fk_konsumen)->first();
            if ($konsumen) {
                $pembeliId = DB::table('penjualan_pembelis')->insertGetId([
                    'fk_konsumen'       => $konsumen->id,
                    'nik'               => $konsumen->nik,
                    'konsumen_name'     => $konsumen->konsumen_name,
                    'fk_temp_lahir'     => $konsumen->fk_temp_lahir,
                    'birth_date'        => $konsumen->birth_date,
                    'gender'            => $konsumen->gender,
                    'ktp_address'       => $konsumen->ktp_address,
                    'domicile_address'  => $konsumen->domicile_address,
                    'latitude'          => $konsumen->latitude,
                    'longitude'         => $konsumen->longitude,
                    'rt'                => $konsumen->rt,
                    'rw'                => $konsumen->rw,
                    'fk_kelurahan'      => $konsumen->fk_kelurahan,
                    'fk_kecamatan'      => $konsumen->fk_kecamatan,
                    'fk_kabupaten_kota' => $konsumen->fk_kabupaten_kota,
                    'fk_provinsi'       => $konsumen->fk_provinsi,
                    'fk_agama'          => $konsumen->fk_agama,
                    'marital_status'    => $konsumen->marital_status,
                    'fk_pekerjaan'      => $konsumen->fk_pekerjaan,
                    'nationality'       => $konsumen->nationality,
                    'phone'             => $konsumen->phone,
                    'email'             => $konsumen->email,
                    'foto_ktp'          => $konsumen->foto_ktp,
                    'created_at'        => now(),
                    'updated_at'        => now(),
                ]);

                DB::table('penjualans')->where('id', $sale->id)->update(['fk_pembeli' => $pembeliId]);
            }
        }

        if (Schema::hasColumn('penjualans', 'fk_konsumen')) {
            Schema::table('penjualans', function (Blueprint $table) {
                $table->dropForeign(['fk_konsumen']);
                $table->dropColumn('fk_konsumen');
            });
        }
    }

    public function down(): void
    {
        Schema::table('penjualans', function (Blueprint $table) {
            $table->foreignId('fk_konsumen')->nullable()->after('fk_me')->constrained('konsumens')->nullOnDelete();
        });

        $sales = DB::table('penjualans')->whereNotNull('fk_pembeli')->get(['id', 'fk_pembeli']);
        foreach ($sales as $sale) {
            $pembeli = DB::table('penjualan_pembelis')->where('id', $sale->fk_pembeli)->first();
            if ($pembeli?->fk_konsumen) {
                DB::table('penjualans')->where('id', $sale->id)->update(['fk_konsumen' => $pembeli->fk_konsumen]);
            }
        }

        Schema::table('penjualans', function (Blueprint $table) {
            $table->dropForeign(['fk_pembeli']);
            $table->dropColumn('fk_pembeli');
        });

        Schema::dropIfExists('penjualan_pembelis');
    }
};
