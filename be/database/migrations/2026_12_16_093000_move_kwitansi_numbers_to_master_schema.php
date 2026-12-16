<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement('CREATE SCHEMA IF NOT EXISTS master');
        DB::statement('ALTER TABLE public.kwitansi_numbers SET SCHEMA master');
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE master.kwitansi_numbers SET SCHEMA public');
    }
};
