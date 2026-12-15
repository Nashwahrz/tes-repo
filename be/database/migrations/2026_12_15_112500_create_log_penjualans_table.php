<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement('CREATE SCHEMA IF NOT EXISTS log');

        Schema::create('log.log_penjualans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('fk_penjualan')->constrained('penjualans')->cascadeOnDelete();
            $table->foreignId('fk_dealer')->nullable()->constrained('dealers')->nullOnDelete();
            $table->string('no_spk', 50)->index();
            $table->string('no_faktur', 50)->nullable();
            $table->string('aksi', 30)->index();
            $table->string('status_awal', 30)->nullable();
            $table->string('status_akhir', 30);
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('catatan')->nullable();
            $table->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('log.log_penjualans');
    }
};
