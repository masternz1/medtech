<?php

namespace App\Services;

use App\Models\Order;
use App\Models\Quotation;
use Illuminate\Http\Request;

class CustomerRecordAccess
{
    public static function rememberGuest(Request $request, Order|Quotation $record): void
    {
        if ($record->user_id !== null) {
            return;
        }

        $key = 'guest_records.'.$record->getTable();
        $ids = $request->session()->get($key, []);
        $ids[] = (string) $record->getKey();
        $request->session()->put($key, array_slice(array_unique($ids), -30));
    }

    public static function canView(Request $request, Order|Quotation $record): bool
    {
        if ($record->user_id !== null) {
            $user = $request->user();

            return $user !== null && (string) $user->getAuthIdentifier() === (string) $record->user_id;
        }

        return in_array(
            (string) $record->getKey(),
            $request->session()->get('guest_records.'.$record->getTable(), []),
            true,
        );
    }
}
