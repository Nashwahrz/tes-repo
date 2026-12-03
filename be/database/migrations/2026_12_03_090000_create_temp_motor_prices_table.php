<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement('CREATE SCHEMA IF NOT EXISTS temp');

        Schema::create('temp.temp_motor_prices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('motor_price_id')
                ->nullable()
                ->constrained('motor_prices')
                ->nullOnDelete();
            $table->string('item_code', 6)->index();
            $table->integer('tahun_produksi');
            $table->decimal('harga_kosong_lama', 15, 2)->nullable();
            $table->decimal('bbn_tnkb_hitam_lama', 15, 2)->nullable();
            $table->decimal('bbn_tnkb_merah_lama', 15, 2)->nullable();
            $table->decimal('harga_kosong_baru', 15, 2);
            $table->decimal('bbn_tnkb_hitam_baru', 15, 2);
            $table->decimal('bbn_tnkb_merah_baru', 15, 2);
            $table->string('status', 20)->default('PENDING')->index();
            $table->foreignId('requested_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->foreignId('approved_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->text('catatan')->nullable();
            $table->timestamps();

            $table->foreign('item_code')
                ->references('item_code')
                ->on('motors')
                ->cascadeOnUpdate()
                ->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('temp.temp_motor_prices');
    }
};
