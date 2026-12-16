<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('penjualans', 'metode_pembayaran')) {
            Schema::table('penjualans', function (Blueprint $table) {
                $table->dropColumn('metode_pembayaran');
            });
        }
    }

    public function down(): void
    {
        if (! Schema::hasColumn('penjualans', 'metode_pembayaran')) {
            Schema::table('penjualans', function (Blueprint $table) {
                $table->string('metode_pembayaran', 20)->default('CASH')->after('jenis_bbn');
            });
        }
    }
};
