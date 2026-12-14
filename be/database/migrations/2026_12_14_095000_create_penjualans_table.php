<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('penjualans', function (Blueprint $table) {
            $table->id();
            $table->string('no_spk', 50)->unique();
            $table->foreignId('fk_dealer')->constrained('dealers')->restrictOnDelete();
            $table->foreignId('fk_me')->constrained('users')->restrictOnDelete();
            $table->foreignId('fk_konsumen')->nullable()->constrained('konsumens')->nullOnDelete();
            $table->foreignId('fk_temp_konsumen')->nullable()->constrained('temp.temp_konsumens')->nullOnDelete();
            $table->foreignId('fk_konsumen_stnk')->nullable()->constrained('konsumen_stnks')->nullOnDelete();
            $table->boolean('stnk_sama_dengan_ktp')->default(true);

            $table->foreignId('fk_motor_unit')->constrained('motor_units')->restrictOnDelete();
            $table->foreignId('fk_motor_price')->nullable()->constrained('motor_prices')->nullOnDelete();
            $table->string('jenis_bbn', 10)->default('HITAM');

            $table->string('metode_pembayaran', 20)->default('CASH');
            $table->decimal('harga_otr', 15, 2)->default(0);
            $table->decimal('diskon', 15, 2)->default(0);
            $table->decimal('uang_muka', 15, 2)->default(0);
            $table->decimal('total_bayar', 15, 2)->default(0);

            $table->string('nama_leasing', 100)->nullable();
            $table->unsignedSmallInteger('tenor')->nullable();
            $table->decimal('angsuran', 15, 2)->nullable();

            $table->string('status', 30)->default('MENUNGGU_VERIFIKASI')->index();
            $table->text('catatan')->nullable();
            $table->timestamp('tanggal_penjualan')->useCurrent();

            $table->foreignId('disetujui_oleh')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('disetujui_pada')->nullable();
            $table->foreignId('dibatalkan_oleh')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('dibatalkan_pada')->nullable();
            $table->text('alasan_batal')->nullable();

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('penjualans');
    }
};
