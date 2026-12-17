<?php

use App\Models\User;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('storefront:grant-admin {email}', function () {
    $user = User::where('email', $this->argument('email'))->first();
    if (!$user) {
        $this->error('Create that account before granting administrator access.');

        return 1;
    }

    $user->update(['is_staff' => true]);
    $user->assignRole('super_admin');
    $this->info('Administrator access granted.');

    return 0;
})->purpose('Grant administrator access to an existing user');
