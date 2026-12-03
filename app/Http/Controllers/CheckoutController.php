<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Inventory;
use App\Models\Payment;
use App\Models\ShippingMethod;
use App\Models\StockMovement;
use App\Services\CartService;
use App\Services\CustomerRecordAccess;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Illuminate\View\View;

class CheckoutController extends Controller
{
    public function __construct(
        protected CartService $cartService
    ) {}

    public function index(): View|RedirectResponse
    {
        $cart = $this->cartService->getCart();

        if ($cart->items->isEmpty()) {
            return redirect()->route('cart.index')->with('info', 'Your cart is empty. Add equipment before checkout.');
        }

        $subtotal = $this->cartService->getSubtotal();
        $shippingMethods = ShippingMethod::active()->get();
        if ($shippingMethods->isEmpty()) {
            return redirect()->route('cart.index')->with('error', 'Delivery options are temporarily unavailable. Contact us for a quotation.');
        }

        $defaultShipping = $shippingMethods->first();
        $shippingCost = $defaultShipping ? $defaultShipping->getCostForOrder($subtotal) : 0;
        $vatRate = (float) config('env.VAT_RATE', 0);
        $taxAmount = $subtotal * ($vatRate / 100);
        $total = $subtotal + $shippingCost + $taxAmount;

        $user = Auth::user();
        $defaultAddress = $user?->defaultShippingAddress;
        $paymentMethods = $this->paymentMethods();

        return view('checkout.index', compact(
            'cart',
            'subtotal',
            'shippingMethods',
            'defaultShipping',
            'shippingCost',
            'vatRate',
            'taxAmount',
            'total',
            'user',
            'defaultAddress',
            'paymentMethods'
        ));
    }

    public function store(Request $request): RedirectResponse
    {
        $cart = $this->cartService->getCart();

        if ($cart->items->isEmpty()) {
            return redirect()->route('cart.index')->with('error', 'Cart is empty.');
        }

        $validated = $request->validate([
            'guest_name'          => ['required', 'string', 'max:255'],
            'guest_email'         => ['required', 'email', 'max:255'],
            'guest_phone'         => ['required', 'string', 'max:50'],
            'organization_name'   => ['nullable', 'string', 'max:255'],
            'shipping_method_id'  => ['required', Rule::exists('shipping_methods', 'id')->where('is_active', true)],
            'payment_method'      => ['required', Rule::in($this->paymentMethods())],
            'customer_note'       => ['nullable', 'string', 'max:1000'],

            // Shipping Address
            'shipping_address'    => ['required', 'string', 'max:255'],
            'shipping_city'       => ['required', 'string', 'max:100'],
            'shipping_state'      => ['required', 'string', 'max:100'],
            'shipping_country'    => ['required', 'string', 'max:100'],
            'shipping_postal_code'=> ['nullable', 'string', 'max:20'],

            // Billing Address
            'same_billing'        => ['nullable', 'boolean'],
            'billing_address'     => ['nullable', 'string', 'max:255'],
            'billing_city'        => ['nullable', 'string', 'max:100'],
            'billing_state'       => ['nullable', 'string', 'max:100'],
            'billing_country'     => ['nullable', 'string', 'max:100'],
        ]);

        $shippingMethod = ShippingMethod::active()->findOrFail($validated['shipping_method_id']);

        $orderNumber = 'ORD-' . date('Ymd') . '-' . strtoupper(Str::random(5));

        $shippingSnapshot = [
            'name'         => $validated['guest_name'],
            'organization' => $validated['organization_name'] ?? null,
            'email'        => $validated['guest_email'],
            'phone'        => $validated['guest_phone'],
            'address'      => $validated['shipping_address'],
            'city'         => $validated['shipping_city'],
            'state'        => $validated['shipping_state'],
            'country'      => $validated['shipping_country'],
            'postal_code'  => $validated['shipping_postal_code'] ?? null,
            'method'       => $shippingMethod->name,
        ];

        $billingSnapshot = !empty($validated['same_billing']) ? $shippingSnapshot : [
            'name'         => $validated['guest_name'],
            'address'      => $validated['billing_address'] ?? $validated['shipping_address'],
            'city'         => $validated['billing_city'] ?? $validated['shipping_city'],
            'state'        => $validated['billing_state'] ?? $validated['shipping_state'],
            'country'      => $validated['billing_country'] ?? $validated['shipping_country'],
        ];

        DB::beginTransaction();
        try {
            $lockedCart = $cart->newQuery()->lockForUpdate()->findOrFail($cart->id);
            $items = $lockedCart->items()->with('product')->orderBy('product_id')->lockForUpdate()->get();
            if ($items->isEmpty()) {
                throw ValidationException::withMessages(['cart' => 'Your cart is empty.']);
            }

            $inventory = Inventory::whereIn('product_id', $items->pluck('product_id'))
                ->orderBy('product_id')->lockForUpdate()->get()->keyBy('product_id');
            foreach ($items as $item) {
                $product = $item->product;
                $stock = $inventory->get($item->product_id);
                if (!$product || $product->status !== 'active' || $product->isQuoteOnly()
                    || (float) $product->price !== (float) $item->unit_price
                    || ($stock && !$stock->allow_backorder && $item->quantity > $stock->quantity - $stock->reserved_quantity)) {
                    throw ValidationException::withMessages(['cart' => 'A price or stock level changed. Review your cart before checking out again.']);
                }
            }

            $subtotal = $items->sum(fn ($item) => (float) $item->unit_price * $item->quantity);
            $shippingCost = $shippingMethod->getCostForOrder($subtotal);
            $taxAmount = round($subtotal * ((float) config('env.VAT_RATE', 0) / 100), 2);
            $total = round($subtotal + $shippingCost + $taxAmount, 2);

            $order = Order::create([
                'user_id'            => Auth::id(),
                'order_number'       => $orderNumber,
                'status'             => Order::STATUS_PENDING,
                'payment_status'     => Order::PAYMENT_PENDING,
                'subtotal'           => $subtotal,
                'shipping_cost'      => $shippingCost,
                'tax_amount'         => $taxAmount,
                'discount_amount'    => 0,
                'total'              => $total,
                'currency'           => config('env.DEFAULT_CURRENCY', 'NGN'),
                'shipping_method_id' => $shippingMethod->id,
                'customer_note'      => $validated['customer_note'] ?? null,
                'billing_snapshot'   => $billingSnapshot,
                'shipping_snapshot'  => $shippingSnapshot,
                'guest_name'         => $validated['guest_name'],
                'guest_email'        => $validated['guest_email'],
                'guest_phone'        => $validated['guest_phone'],
            ]);

            // Create order items & adjust inventory
            foreach ($items as $item) {
                $product = $item->product;

                OrderItem::create([
                    'order_id'     => $order->id,
                    'product_id'   => $item->product_id,
                    'product_name' => $product ? $product->name : 'Equipment Item',
                    'product_sku'  => $product ? $product->sku : null,
                    'quantity'     => $item->quantity,
                    'unit_price'   => $item->unit_price,
                    'subtotal'     => $item->unit_price * $item->quantity,
                ]);

                // Inventory decrement and log
                if ($inv = $inventory->get($item->product_id)) {
                    $qtyBefore = $inv->quantity;
                    $qtyAfter = max(0, $qtyBefore - $item->quantity);
                    $inv->update(['quantity' => $qtyAfter]);

                    StockMovement::create([
                        'product_id'      => $product->id,
                        'type'            => 'sale',
                        'quantity'        => $qtyAfter - $qtyBefore,
                        'quantity_before' => $qtyBefore,
                        'quantity_after'  => $qtyAfter,
                        'reference_type'  => 'order',
                        'reference_id'    => $order->id,
                        'notes'           => "Order #{$orderNumber}",
                        'performed_by'    => Auth::id(),
                    ]);
                }
            }

            // Create initial payment record
            $payment = Payment::create([
                'order_id'  => $order->id,
                'provider'  => $validated['payment_method'],
                'reference' => 'PAY-' . strtoupper(Str::random(12)),
                'amount'    => $total,
                'currency'  => $order->currency,
                'status'    => 'pending',
            ]);

            $lockedCart->items()->whereIn('id', $items->modelKeys())->delete();
            DB::commit();
        } catch (ValidationException $e) {
            DB::rollBack();

            return redirect()->route('cart.index')->with('error', $e->getMessage());
        } catch (\Throwable $e) {
            DB::rollBack();
            report($e);

            return back()->withInput()->with('error', 'We could not create your order. Please try again.');
        }

        CustomerRecordAccess::rememberGuest($request, $order);

        return match ($payment->provider) {
            'paystack' => $this->initializePaystack($order, $payment),
            'flutterwave' => $this->initializeFlutterwave($order, $payment),
            default => redirect()->route('checkout.success', ['orderNumber' => $order->order_number])
                ->with('info', 'Please complete payment using the bank transfer details below.'),
        };
    }

    /**
     * Initialize Paystack transaction.
     */
    protected function initializePaystack(Order $order, Payment $payment): RedirectResponse
    {
        $secretKey = config('paystack.secret_key');
        if (!$secretKey || $secretKey === 'YOUR_PAYSTACK_SECRET_KEY') {
            // Local dev fallback when real API key is pending
            return redirect()->route('checkout.success', ['orderNumber' => $order->order_number])
                ->with('warning', 'Paystack sandbox mode (keys not set). Order recorded successfully.');
        }

        try {
            $response = Http::withToken($secretKey)->timeout(12)
                ->post('https://api.paystack.co/transaction/initialize', [
                    'email'        => $order->guest_email,
                    'amount'       => (int) round($payment->amount * 100),
                    'currency'     => $payment->currency,
                    'reference'    => $payment->reference,
                    'callback_url' => route('checkout.callback.paystack', ['reference' => $payment->reference]),
                    'metadata'     => [
                        'order_id'     => $order->id,
                        'order_number' => $order->order_number,
                    ],
                ]);

            if ($response->successful() && $response->json('status')) {
                return redirect()->away($response->json('data.authorization_url'));
            }
        } catch (\Throwable $e) {
            Log::error('Paystack initialization error: ' . $e->getMessage());
        }

        return redirect()->route('checkout.success', ['orderNumber' => $order->order_number])
            ->with('warning', 'The payment gateway could not be reached. Your order was saved. Contact us to arrange payment.');
    }

    /**
     * Initialize Flutterwave transaction.
     */
    protected function initializeFlutterwave(Order $order, Payment $payment): RedirectResponse
    {
        $secretKey = config('flutterwave.secret_key');
        if (!$secretKey || $secretKey === 'YOUR_FLUTTERWAVE_SECRET_KEY') {
            return redirect()->route('checkout.success', ['orderNumber' => $order->order_number])
                ->with('warning', 'Flutterwave sandbox mode. Order recorded successfully.');
        }

        try {
            $response = Http::withToken($secretKey)->timeout(12)
                ->post('https://api.flutterwave.com/v3/payments', [
                    'tx_ref'          => $payment->reference,
                    'amount'          => $order->total,
                    'currency'        => $order->currency,
                    'redirect_url'    => route('checkout.callback.flutterwave'),
                    'customer'        => [
                        'email'        => $order->guest_email,
                        'phonenumber'  => $order->guest_phone,
                        'name'         => $order->guest_name,
                    ],
                    'customizations'  => [
                        'title'        => 'MedEquip Pro Order ' . $order->order_number,
                        'description'  => 'Payment for medical equipment',
                    ],
                ]);

            if ($response->successful() && $response->json('status') === 'success') {
                return redirect()->away($response->json('data.link'));
            }
        } catch (\Throwable $e) {
            Log::error('Flutterwave initialization error: ' . $e->getMessage());
        }

        return redirect()->route('checkout.success', ['orderNumber' => $order->order_number])
            ->with('warning', 'Payment gateway could not be reached. Order saved.');
    }

    /**
     * Paystack return callback.
     */
    public function paystackCallback(Request $request): RedirectResponse
    {
        $reference = $request->query('reference');
        abort_unless(is_string($reference) && preg_match('/\A[A-Za-z0-9.=-]{1,100}\z/', $reference), 404);
        $payment = Payment::where('provider', 'paystack')->where('reference', $reference)->with('order')->firstOrFail();

        if (!$payment->isSuccessful() && ($secret = config('paystack.secret_key'))) {
            $verify = $this->verifyAtGateway($secret, 'https://api.paystack.co/transaction/verify/'.rawurlencode($reference));
            if (($verify['status'] ?? null) === 'success'
                && ($verify['reference'] ?? null) === $payment->reference
                && ($verify['currency'] ?? null) === $payment->currency
                && is_numeric($verify['amount'] ?? null)
                && (float) $verify['amount'] === round($payment->amount * 100)) {
                $this->markVerified($payment, $verify);
            }
        }

        return $this->paymentReturn($request, $payment);
    }

    /**
     * Flutterwave return callback.
     */
    public function flutterwaveCallback(Request $request): RedirectResponse
    {
        $txRef = $request->query('tx_ref');
        abort_unless(is_string($txRef) && preg_match('/\A[A-Za-z0-9.=-]{1,100}\z/', $txRef), 404);
        $payment = Payment::where('provider', 'flutterwave')->where('reference', $txRef)->with('order')->firstOrFail();
        $transactionId = $request->query('transaction_id');

        if (!$payment->isSuccessful() && ($secret = config('flutterwave.secret_key'))
            && is_string($transactionId) && ctype_digit($transactionId) && strlen($transactionId) <= 20) {
            $verify = $this->verifyAtGateway($secret, "https://api.flutterwave.com/v3/transactions/{$transactionId}/verify");
            if (($verify['status'] ?? null) === 'successful'
                && ($verify['tx_ref'] ?? null) === $payment->reference
                && ($verify['currency'] ?? null) === $payment->currency
                && is_numeric($verify['amount'] ?? null)
                && (float) $verify['amount'] === (float) $payment->amount) {
                $this->markVerified($payment, $verify);
            }
        }

        return $this->paymentReturn($request, $payment);
    }

    private function verifyAtGateway(string $secret, string $url): array
    {
        try {
            $response = Http::withToken($secret)->acceptJson()->timeout(12)->get($url);
        } catch (ConnectionException $e) {
            report($e);

            return [];
        }

        $data = $response->json('data');

        return $response->successful() && is_array($data) ? $data : [];
    }

    private function paymentMethods(): array
    {
        $available = [];
        foreach (['paystack', 'flutterwave'] as $provider) {
            $key = trim((string) config($provider.'.secret_key'));
            if (!in_array($key, ['', 'sk_test_', 'FLWSECK_TEST-', 'YOUR_PAYSTACK_SECRET_KEY', 'YOUR_FLUTTERWAVE_SECRET_KEY'], true)) {
                $available[] = $provider;
            }
        }

        return [...$available, 'bank_transfer'];
    }

    private function markVerified(Payment $payment, array $verification): void
    {
        DB::transaction(function () use ($payment, $verification) {
            $lockedPayment = Payment::lockForUpdate()->findOrFail($payment->id);
            $order = Order::lockForUpdate()->findOrFail($payment->order_id);
            if (!in_array($lockedPayment->status, ['pending', 'failed'], true)
                || !in_array($order->payment_status, [Order::PAYMENT_PENDING, Order::PAYMENT_FAILED], true)) {
                return;
            }

            $lockedPayment->update([
                'status' => 'successful',
                'provider_response' => array_intersect_key($verification, array_flip(['id', 'reference', 'tx_ref', 'status', 'amount', 'currency'])),
                'verified_at' => now(),
            ]);
            $order->update([
                'status' => $order->status === Order::STATUS_PENDING ? Order::STATUS_CONFIRMED : $order->status,
                'payment_status' => Order::PAYMENT_PAID,
            ]);
        });
    }

    private function paymentReturn(Request $request, Payment $payment): RedirectResponse
    {
        $order = $payment->order;
        if (!$order || !CustomerRecordAccess::canView($request, $order)) {
            return redirect()->route('orders.track');
        }

        $payment->refresh();

        return redirect()->route('checkout.success', ['orderNumber' => $order->order_number])
            ->with($payment->isSuccessful() ? 'success' : 'info',
                $payment->isSuccessful() ? 'Payment verified successfully.' : 'Payment status is pending verification.');
    }

    /**
     * Order success page.
     */
    public function success(Request $request, string $orderNumber): View
    {
        $order = Order::where('order_number', $orderNumber)
            ->with(['items.product', 'shippingMethod', 'payments'])
            ->firstOrFail();
        abort_unless(CustomerRecordAccess::canView($request, $order), 404);

        return view('checkout.success', compact('order'));
    }

    /**
     * Track Order page.
     */
    public function track(Request $request): View
    {
        $order = null;
        $orderNumber = $email = null;
        $canDownload = false;
        if ($request->isMethod('POST')) {
            $credentials = $request->validate([
                'order_number' => ['required', 'string', 'max:64'],
                'email' => ['required', 'email', 'max:255'],
            ]);
            $orderNumber = $credentials['order_number'];
            $email = $credentials['email'];
            $order = Order::where('order_number', $orderNumber)
                ->whereRaw('LOWER(guest_email) = ?', [strtolower($email)])
                ->with(['items.product', 'shippingMethod'])
                ->first();
            if ($order) {
                CustomerRecordAccess::rememberGuest($request, $order);
                $canDownload = CustomerRecordAccess::canView($request, $order);
            }
        }

        return view('orders.track', compact('order', 'orderNumber', 'email', 'canDownload'));
    }
}

