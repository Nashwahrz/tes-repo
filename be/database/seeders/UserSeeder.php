<?php

namespace Database\Seeders;

use App\Enums\StatusUser;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    public function run(): void
    {
        $users = [
            [
                'email'              => 'tugasakhircolabpro@gmail.com',
                'name'               => 'meja bundar',
                'password'           => Hash::make('Meme-123'),
                'fk_role'            => 2,
                'fk_dealer'          => null,
                'status'             => StatusUser::Pending->value,
                'email_verification' => true,
            ],
            [
                'email'              => 'nadinefiora85@gmail.com',
                'name'               => 'nadin test',
                'password'           => Hash::make('Kacab-123'),
                'fk_role'            => 3,
                'fk_dealer'          => null,
                'status'             => StatusUser::Aktif->value,
                'email_verification' => true,
            ],
            [
                'email'              => 'ujigagal1@gmail.com',
                'name'               => 'email gagal 1',
                'password'           => Hash::make('Kacab-123'),
                'fk_role'            => 3,
                'fk_dealer'          => null,
                'status'             => StatusUser::Aktif->value,
                'email_verification' => true,
            ],
            [
                'email'              => 'ujigagal2@gmail.com',
                'name'               => 'email gagal 2',
                'password'           => Hash::make('Kacab-123'),
                'fk_role'            => 3,
                'fk_dealer'          => null,
                'status'             => StatusUser::Aktif->value,
                'email_verification' => true,
            ],
        ];

        foreach ($users as $user) {
            User::updateOrCreate(
                ['email' => $user['email']],
                $user
            );
        }

        $this->command?->info(count($users) . ' data user berhasil di-seed.');
    }
}
