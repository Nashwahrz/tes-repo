<?php

namespace Database\Seeders;

use App\Models\MotorImportEmailSetting;
use Illuminate\Database\Seeder;

class MotorImportEmailSettingSeeder extends Seeder
{
    public function run(): void
    {
        MotorImportEmailSetting::firstOrCreate(
            ['email' => 'nadinefiora85@gmail.com'],
            [
                'name'      => 'Default Recipient',
                'is_active' => true,
            ]
        );
    }
}
