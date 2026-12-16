<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('kwitansi_numbers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('fk_dealer')->constrained('master.dealers')->cascadeOnDelete();
            $table->string('kode_dealer', 20);
            $table->unsignedInteger('nomor_urut');
            $table->string('no_kwitansi', 60)->unique();
            $table->string('status', 20)->default('TERSEDIA');
            $table->foreignId('fk_pembayaran')->nullable()->constrained('pembayarans')->nullOnDelete();
            $table->foreignId('generated_by')->constrained('users');
            $table->foreignId('used_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('used_at')->nullable();
            $table->timestamps();

            $table->unique(['fk_dealer', 'nomor_urut']);
            $table->index(['fk_dealer', 'status', 'nomor_urut']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('kwitansi_numbers');
    }
};
