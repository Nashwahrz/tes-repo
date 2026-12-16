<?php

use App\Models\Dealer;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        $dealers = Dealer::withoutGlobalScopes()
            ->whereNull('dealer_code')
            ->orWhere('dealer_code', '')
            ->orderBy('id')
            ->get();

        foreach ($dealers as $dealer) {
            $dealer->update([
                'dealer_code' => Dealer::generateUniqueCode($dealer->dealer_name, $dealer->id),
            ]);
        }
    }

    public function down(): void
    {
        // Tidak perlu menghapus dealer_code saat rollback backfill.
    }
};
