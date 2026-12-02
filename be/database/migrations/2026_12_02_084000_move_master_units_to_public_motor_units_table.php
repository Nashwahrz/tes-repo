<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('master.master_units')) {
            DB::statement('ALTER TABLE master.master_units SET SCHEMA public');
            DB::statement('ALTER TABLE public.master_units RENAME TO motor_units');
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('motor_units')) {
            DB::statement('ALTER TABLE public.motor_units RENAME TO master_units');
            DB::statement('ALTER TABLE public.master_units SET SCHEMA master');
        }
    }
};
