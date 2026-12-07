<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('shipping_lists', 'file_content')) {
            Schema::table('shipping_lists', function (Blueprint $table) {
                $table->dropColumn('file_content');
            });
        }
    }

    public function down(): void
    {
        if (!Schema::hasColumn('shipping_lists', 'file_content')) {
            Schema::table('shipping_lists', function (Blueprint $table) {
                $table->longText('file_content')->nullable()->after('file_size');
            });
        }
    }
};
