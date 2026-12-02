<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('motor_units', 'motor_price_id')) {
            $foreignKeys = Schema::getForeignKeys('motor_units');

            Schema::table('motor_units', function (Blueprint $table) use ($foreignKeys) {
                foreach ($foreignKeys as $fk) {
                    if (in_array('motor_price_id', $fk['columns'] ?? [], true) && ! empty($fk['name'])) {
                        $table->dropForeign($fk['name']);
                    }
                }

                $table->dropColumn('motor_price_id');
            });
        }

        if (! Schema::hasColumn('motor_units', 'tahun_produksi')) {
            Schema::table('motor_units', function (Blueprint $table) {
                $table->smallInteger('tahun_produksi')->nullable()->after('item_code')->index();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('motor_units', 'tahun_produksi')) {
            Schema::table('motor_units', function (Blueprint $table) {
                $table->dropColumn('tahun_produksi');
            });
        }

        if (! Schema::hasColumn('motor_units', 'motor_price_id')) {
            Schema::table('motor_units', function (Blueprint $table) {
                $table->foreignId('motor_price_id')
                    ->nullable()
                    ->constrained('master.motor_prices')
                    ->cascadeOnUpdate()
                    ->restrictOnDelete();
            });
        }
    }
};
