<?php

namespace App\Models;

use Filament\Models\Contracts\FilamentUser;
use Filament\Panel;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable implements MustVerifyEmail, FilamentUser
{
    use HasFactory, Notifiable, HasRoles, SoftDeletes;

    protected $fillable = [
        'name',
        'email',
        'password',
        'is_staff',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password'          => 'hashed',
            'is_staff'          => 'boolean',
        ];
    }

    // ─── Relationships ─────────────────────────────────────────────────────────

    public function profile(): HasOne
    {
        return $this->hasOne(CustomerProfile::class);
    }

    public function addresses(): HasMany
    {
        return $this->hasMany(Address::class);
    }

    public function defaultShippingAddress(): HasOne
    {
        return $this->hasOne(Address::class)->where('type', 'shipping')->where('is_default', true);
    }

    public function defaultBillingAddress(): HasOne
    {
        return $this->hasOne(Address::class)->where('type', 'billing')->where('is_default', true);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function quotations(): HasMany
    {
        return $this->hasMany(Quotation::class);
    }

    public function cart(): HasOne
    {
        return $this->hasOne(Cart::class);
    }

    // ─── Helpers ──────────────────────────────────────────────────────────────

    public function isStaff(): bool
    {
        return (bool) $this->is_staff;
    }

    public function getFullNameAttribute(): string
    {
        return $this->name;
    }

    public function canAccessPanel(Panel $panel): bool
    {
        if (!$this->is_staff) {
            return false;
        }

        $oldDemoStaff = ['admin', 'sales', 'inventory', 'orders', 'content'];
        $demoEmails = array_map(fn ($name) => $name.'@medequippro.com', $oldDemoStaff);

        return !app()->isProduction() || !in_array(strtolower($this->email), $demoEmails, true)
            || !Hash::check('password', $this->password);
    }
}
