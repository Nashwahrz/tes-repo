<?php

namespace Database\Seeders;

use App\Enums\RoleEnum;
use App\Enums\StatusUser;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class OwnerSeeder extends Seeder
{
    public function run(): void
    {
        $ownerRoleId = Role::query()
            ->where('role_name', RoleEnum::Owner->value)
            ->value('id');

        if (! $ownerRoleId) {
            $this->command?->warn("Role 'Owner' tidak ditemukan, OwnerSeeder dilewati.");
            return;
        }

        User::updateOrCreate(
            ['email' => 'owner@gmail.com'],
            [
                'name'               => 'Owner',
                'password'           => Hash::make('Password-123'),
                'fk_role'            => $ownerRoleId,
                'fk_dealer'          => null,
                'status'             => StatusUser::Aktif->value,
                'email_verification' => true,
            ]
        );
    }
}
