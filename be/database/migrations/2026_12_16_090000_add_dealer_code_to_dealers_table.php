<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('master.dealers', function (Blueprint $table) {
            $table->string('dealer_code', 20)->nullable()->unique()->after('dealer_name');
        });
    }

    public function down(): void
    {
        Schema::table('master.dealers', function (Blueprint $table) {
            $table->dropColumn('dealer_code');
        });
    }
};
