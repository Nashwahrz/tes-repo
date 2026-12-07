<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('shipping_lists', function (Blueprint $table) {
            $table->id();
            $table->string('file_name', 255)->index();
            $table->string('original_name', 255)->nullable();
            $table->string('file_extension', 20)->default('sl');
            $table->unsignedBigInteger('file_size')->nullable();
            $table->longText('file_content')->nullable();
            $table->integer('total_rows')->default(0);
            $table->integer('success_count')->default(0);
            $table->integer('failed_count')->default(0);
            $table->string('status', 20)->default('PENDING')->index();
            $table->json('errors')->nullable();
            $table->foreignId('uploaded_by')
                ->nullable()
                ->constrained('users')
                ->nullOnDelete();
            $table->timestamp('processed_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('shipping_lists');
    }
};
