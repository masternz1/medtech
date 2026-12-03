<?php

namespace App\Filament\Resources\OrderResource\Pages;

use App\Filament\Resources\OrderResource;
use Filament\Actions;
use Filament\Resources\Pages\EditRecord;
use Illuminate\Validation\ValidationException;

class EditOrder extends EditRecord
{
    protected static string $resource = OrderResource::class;

    protected function mutateFormDataBeforeSave(array $data): array
    {
        $user = auth()->user();
        if (!$user->can('manage_payments')) {
            unset($data['payment_status']);
        }

        if (in_array($data['status'] ?? null, ['cancelled', 'refunded'], true)
            && $data['status'] !== $this->record->status && !$user->can('cancel_orders')) {
            throw ValidationException::withMessages(['data.status' => 'You do not have permission to cancel or refund orders.']);
        }

        return $data;
    }

    protected function getHeaderActions(): array
    {
        return [
            Actions\DeleteAction::make(),
        ];
    }
}

