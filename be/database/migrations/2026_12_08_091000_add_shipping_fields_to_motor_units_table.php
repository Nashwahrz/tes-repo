<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('motor_units', function (Blueprint $table) {
            if (! Schema::hasColumn('motor_units', 'kode_do')) {
                $table->string('kode_do', 50)->nullable()->index()->after('tahun_produksi');
            }
            if (! Schema::hasColumn('motor_units', 'no_surat_jalan')) {
                $table->string('no_surat_jalan', 100)->nullable()->index()->after('kode_do');
            }
            if (! Schema::hasColumn('motor_units', 'tgl_surat_jalan')) {
                $table->date('tgl_surat_jalan')->nullable()->index()->after('no_surat_jalan');
            }
            if (! Schema::hasColumn('motor_units', 'no_polisi')) {
                $table->string('no_polisi', 30)->nullable()->after('tgl_surat_jalan');
            }
            if (! Schema::hasColumn('motor_units', 'kode_negara')) {
                $table->string('kode_negara', 20)->nullable()->after('no_polisi');
            }
        });
    }

    public function down(): void
    {
        Schema::table('motor_units', function (Blueprint $table) {
            $columns = array_values(array_filter([
                'kode_do',
                'no_surat_jalan',
                'tgl_surat_jalan',
                'no_polisi',
                'kode_negara',
            ], fn (string $col) => Schema::hasColumn('motor_units', $col)));

            if (! empty($columns)) {
                $table->dropColumn($columns);
            }
        });
    }
};
