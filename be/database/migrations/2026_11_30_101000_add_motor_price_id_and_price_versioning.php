<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Price versioning di master.motor_prices: hanya 1 harga aktif (status = true) per item_code + tahun_produksi
        Schema::table('master.motor_prices', function (Blueprint $table) {
            $table->dropUnique('motor_prices_item_tahun_unique');
        });

        DB::statement('CREATE UNIQUE INDEX IF NOT EXISTS motor_prices_item_tahun_active_unique ON master.motor_prices (item_code, tahun_produksi) WHERE status = true');

        // 2. Tambahkan kembali motor_price_id di master.master_units
        if (! Schema::hasColumn('master.master_units', 'motor_price_id')) {
            Schema::table('master.master_units', function (Blueprint $table) {
                $table->foreignId('motor_price_id')
                    ->nullable()
                    ->after('item_code')
                    ->constrained('master.motor_prices')
                    ->cascadeOnUpdate()
                    ->restrictOnDelete();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('master.master_units', 'motor_price_id')) {
            $foreignKeys = Schema::getForeignKeys('master.master_units');

            Schema::table('master.master_units', function (Blueprint $table) use ($foreignKeys) {
                foreach ($foreignKeys as $fk) {
                    if (in_array('motor_price_id', $fk['columns'] ?? [], true) && ! empty($fk['name'])) {
                        $table->dropForeign($fk['name']);
                    }
                }

                $table->dropColumn('motor_price_id');
            });
        }

        DB::statement('DROP INDEX IF EXISTS motor_prices_item_tahun_active_unique');
    }
};
