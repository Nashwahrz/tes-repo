<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('penjualans', function (Blueprint $table) {
            $table->string('status_adh', 30)->default('BELUM_DIVERIFIKASI_ADH')->after('status')->index();
            $table->foreignId('diverifikasi_adh_oleh')->nullable()->after('diambil_pada')->constrained('users')->nullOnDelete();
            $table->timestamp('diverifikasi_adh_pada')->nullable()->after('diverifikasi_adh_oleh');
            $table->text('catatan_adh')->nullable()->after('diverifikasi_adh_pada');
        });
    }

    public function down(): void
    {
        Schema::table('penjualans', function (Blueprint $table) {
            $table->dropForeign(['diverifikasi_adh_oleh']);
            $table->dropIndex(['status_adh']);
            $table->dropColumn([
                'status_adh',
                'diverifikasi_adh_oleh',
                'diverifikasi_adh_pada',
                'catatan_adh',
            ]);
        });
    }
};
