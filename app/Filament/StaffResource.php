<?php

namespace App\Filament;

use Filament\Resources\Resource;
use Illuminate\Database\Eloquent\Model;

abstract class StaffResource extends Resource
{
    protected static array $permissions = [];

    public static function can(string $action, ?Model $record = null): bool
    {
        $user = auth()->user();
        if (!$user?->is_staff) {
            return false;
        }

        $permission = static::$permissions[$action] ?? null;

        return $user->hasRole('super_admin')
            || ($permission !== null && $user->can($permission));
    }
}
