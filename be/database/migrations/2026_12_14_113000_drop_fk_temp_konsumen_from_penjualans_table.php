<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('penjualans', 'fk_temp_konsumen')) {
            Schema::table('penjualans', function (Blueprint $table) {
                $table->dropForeign(['fk_temp_konsumen']);
                $table->dropColumn('fk_temp_konsumen');
            });
        }
    }

    public function down(): void
    {
        Schema::table('penjualans', function (Blueprint $table) {
            $table->foreignId('fk_temp_konsumen')->nullable()->constrained('temp.temp_konsumens')->nullOnDelete();
        });
    }
};
