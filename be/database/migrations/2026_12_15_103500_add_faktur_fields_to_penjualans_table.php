<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('penjualans', function (Blueprint $table) {
            $table->string('no_faktur', 50)->nullable()->unique();
            $table->timestamp('tanggal_faktur')->nullable();
            $table->foreignId('diambil_oleh')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('diambil_pada')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('penjualans', function (Blueprint $table) {
            $table->dropForeign(['diambil_oleh']);
            $table->dropColumn(['no_faktur', 'tanggal_faktur', 'diambil_oleh', 'diambil_pada']);
        });
    }
};
