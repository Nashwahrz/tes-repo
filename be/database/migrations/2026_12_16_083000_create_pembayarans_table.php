<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pembayarans', function (Blueprint $table) {
            $table->id();
            $table->string('no_kwitansi', 60)->unique();
            $table->foreignId('fk_penjualan')->unique()->constrained('penjualans')->cascadeOnDelete();
            $table->foreignId('fk_dealer')->constrained('dealers');
            $table->foreignId('fk_kasir')->constrained('users');
            $table->string('metode_pembayaran', 20);
            $table->decimal('total_tagihan', 15, 2);
            $table->decimal('jumlah_bayar', 15, 2);
            $table->decimal('kembalian', 15, 2)->default(0);
            $table->string('bukti_transfer')->nullable();
            $table->timestamp('tanggal_bayar');
            $table->text('catatan')->nullable();
            $table->timestamps();

            $table->index(['fk_dealer', 'tanggal_bayar']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pembayarans');
    }
};
