<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('temp.temp_konsumens', 'stnk_payload')) {
            Schema::table('temp.temp_konsumens', function (Blueprint $table) {
                $table->dropColumn('stnk_payload');
            });
        }
    }

    public function down(): void
    {
        Schema::table('temp.temp_konsumens', function (Blueprint $table) {
            $table->json('stnk_payload')->nullable();
        });
    }
};
