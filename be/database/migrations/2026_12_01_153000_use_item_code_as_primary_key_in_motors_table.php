<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('master.motors', 'id')) {
            Schema::table('master.motors', function (Blueprint $table) {
                $table->dropPrimary('motors_pkey');
                $table->dropColumn('id');
                $table->primary('item_code');
            });
        }
    }

    public function down(): void
    {
        if (! Schema::hasColumn('master.motors', 'id')) {
            Schema::table('master.motors', function (Blueprint $table) {
                $table->dropPrimary('motors_pkey');
            });

            Schema::table('master.motors', function (Blueprint $table) {
                $table->id()->first();
            });
        }
    }
};
