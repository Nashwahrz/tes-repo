<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $columns = array_values(array_filter(
            ['uang_muka', 'nama_leasing', 'tenor', 'angsuran'],
            fn (string $col) => Schema::hasColumn('penjualans', $col)
        ));

        if (! empty($columns)) {
            Schema::table('penjualans', function (Blueprint $table) use ($columns) {
                $table->dropColumn($columns);
            });
        }
    }

    public function down(): void
    {
        Schema::table('penjualans', function (Blueprint $table) {
            $table->decimal('uang_muka', 15, 2)->default(0);
            $table->string('nama_leasing', 100)->nullable();
            $table->unsignedSmallInteger('tenor')->nullable();
            $table->decimal('angsuran', 15, 2)->nullable();
        });
    }
};
