<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\Quotation;
use App\Services\CustomerRecordAccess;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class PdfController extends Controller
{
    public function quotation(Request $request, string $quotationNumber): Response
    {
        $quotation = Quotation::where('quotation_number', $quotationNumber)
            ->with(['items.product'])
            ->firstOrFail();
        abort_unless(CustomerRecordAccess::canView($request, $quotation), 404);

        $pdf = Pdf::loadView('pdf.quotation', compact('quotation'))
            ->setPaper('a4', 'portrait');

        return $pdf->stream("Quotation_{$quotationNumber}.pdf")->header('Cache-Control', 'private, no-store');
    }

    public function invoice(Request $request, string $orderNumber): Response
    {
        $order = Order::where('order_number', $orderNumber)
            ->with(['items.product', 'shippingMethod', 'payments'])
            ->firstOrFail();
        abort_unless(CustomerRecordAccess::canView($request, $order), 404);

        $pdf = Pdf::loadView('pdf.invoice', compact('order'))
            ->setPaper('a4', 'portrait');

        return $pdf->stream("Invoice_{$orderNumber}.pdf")->header('Cache-Control', 'private, no-store');
    }
}

