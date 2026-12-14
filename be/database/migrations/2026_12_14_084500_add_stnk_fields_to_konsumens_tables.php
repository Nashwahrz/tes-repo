<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('konsumen_stnks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('fk_konsumen')->constrained('konsumens')->cascadeOnDelete();
            $table->string('nik', 16);
            $table->string('nama');
            $table->string('alamat');
            $table->string('rt', 3)->nullable();
            $table->string('rw', 3)->nullable();
            $table->string('fk_kelurahan')->nullable();
            $table->string('fk_kecamatan')->nullable();
            $table->string('fk_kabupaten_kota')->nullable();
            $table->string('fk_provinsi')->nullable();
            $table->string('phone', 20)->nullable();
            $table->string('relation', 50)->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->foreign('fk_kelurahan')
                ->references('kelurahan_code')
                ->on('master.kelurahans')
                ->nullOnDelete();
            $table->foreign('fk_kecamatan')
                ->references('kecamatan_code')
                ->on('master.kecamatans')
                ->nullOnDelete();
            $table->foreign('fk_kabupaten_kota')
                ->references('kabupaten_kota_code')
                ->on('master.kabupaten_kotas')
                ->nullOnDelete();
            $table->foreign('fk_provinsi')
                ->references('provinsi_code')
                ->on('master.provinsis')
                ->nullOnDelete();
        });

        Schema::table('temp.temp_konsumens', function (Blueprint $table) {
            $table->json('stnk_payload')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('temp.temp_konsumens', function (Blueprint $table) {
            $table->dropColumn('stnk_payload');
        });

        Schema::dropIfExists('konsumen_stnks');
    }
};
