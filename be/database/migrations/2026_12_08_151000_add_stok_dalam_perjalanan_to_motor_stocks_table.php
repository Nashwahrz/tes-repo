<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('motor_stocks', 'stok_dalam_perjalanan')) {
            Schema::table('motor_stocks', function (Blueprint $table) {
                $table->integer('stok_dalam_perjalanan')->default(0)->after('stok_dalam_proses');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('motor_stocks', 'stok_dalam_perjalanan')) {
            Schema::table('motor_stocks', function (Blueprint $table) {
                $table->dropColumn('stok_dalam_perjalanan');
            });
        }
    }
};
