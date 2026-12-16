<?php

namespace App\Models;

use App\Models\Scopes\DealerModelScope;
use Illuminate\Database\Eloquent\Attributes\ScopedBy;
use Illuminate\Database\Eloquent\Model;

#[ScopedBy([DealerModelScope::class])]
class Dealer extends Model
{
    protected $table = 'master.dealers';

    protected $fillable = [
        'dealer_name',
        'dealer_code',
        'address',
        'latitude',
        'longitude',
    ];

    protected static function booted(): void
    {
        static::creating(function (Dealer $dealer): void {
            if (empty($dealer->dealer_code) && ! empty($dealer->dealer_name)) {
                $dealer->dealer_code = self::generateUniqueCode($dealer->dealer_name);
            }
        });
    }

    public static function generateUniqueCode(string $dealerName, ?int $ignoreDealerId = null): string
    {
        $words = preg_split('/\s+/', trim($dealerName)) ?: [];
        $alphaWords = array_values(array_filter(array_map(
            fn (string $w) => strtoupper((string) preg_replace('/[^A-Za-z]/', '', $w)),
            $words
        )));

        $base = '';
        if (count($alphaWords) >= 3) {
            $base = $alphaWords[0][0] . $alphaWords[1][0] . $alphaWords[2][0];
        } elseif (count($alphaWords) === 2) {
            $base = $alphaWords[0][0] . substr($alphaWords[1], 0, 2);
        } elseif (count($alphaWords) === 1) {
            $base = substr($alphaWords[0], 0, 3);
        }

        $allLetters = strtoupper((string) preg_replace('/[^A-Za-z]/', '', $dealerName));
        if (strlen($base) < 3 && $allLetters !== '') {
            $base = substr(str_pad($base . $allLetters, 3, 'X'), 0, 3);
        }
        if (strlen($base) < 3) {
            $base = str_pad($base, 3, 'X');
        }

        $exists = fn (string $code): bool => self::withoutGlobalScopes()
            ->where('dealer_code', $code)
            ->when($ignoreDealerId !== null, fn ($q) => $q->where('id', '!=', $ignoreDealerId))
            ->exists();

        if (! $exists($base)) {
            return $base;
        }

        $prefix2 = substr($base, 0, 2);
        $pool = array_unique(array_merge(str_split($allLetters), range('A', 'Z'), range('1', '9')));
        foreach ($pool as $char) {
            if ($char === '') {
                continue;
            }
            $candidate = $prefix2 . $char;
            if (! $exists($candidate)) {
                return $candidate;
            }
        }

        return $base;
    }
}
