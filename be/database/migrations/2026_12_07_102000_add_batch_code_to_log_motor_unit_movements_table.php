<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('log.log_motor_unit_movements', 'batch_code')) {
            Schema::table('log.log_motor_unit_movements', function (Blueprint $table) {
                $table->string('batch_code', 40)->nullable()->index()->after('jenis_pergerakan');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('log.log_motor_unit_movements', 'batch_code')) {
            Schema::table('log.log_motor_unit_movements', function (Blueprint $table) {
                $table->dropColumn('batch_code');
            });
        }
    }
};
