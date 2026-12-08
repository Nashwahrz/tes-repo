<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('motor_distributions', function (Blueprint $table) {
            $table->id();
            $table->string('batch_code', 40)->unique();
            $table->foreignId('dealer_id')->constrained('master.dealers')->cascadeOnUpdate()->restrictOnDelete();
            $table->foreignId('distributed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('distributed_at')->useCurrent();
            $table->string('status', 30)->default('IN_TRANSIT')->index();
            $table->foreignId('confirmed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('confirmed_at')->nullable();
            $table->string('catatan', 255)->nullable();
            $table->timestamps();

            $table->index(['dealer_id', 'status'], 'motor_distributions_dealer_status_idx');
        });

        Schema::create('motor_distribution_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('motor_distribution_id')->constrained('motor_distributions')->cascadeOnDelete();
            $table->foreignId('motor_unit_id')->constrained('motor_units')->cascadeOnDelete();
            $table->string('status', 30)->default('IN_TRANSIT')->index();
            $table->string('return_reason', 255)->nullable();
            $table->timestamp('confirmed_at')->nullable();
            $table->timestamps();

            $table->unique(['motor_distribution_id', 'motor_unit_id'], 'motor_dist_items_dist_unit_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('motor_distribution_items');
        Schema::dropIfExists('motor_distributions');
    }
};
