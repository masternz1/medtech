{{-- Account sub-navigation, used on every customer page --}}
<nav class="account-tabs" aria-label="Account">
    @foreach([
        ['Overview', route('dashboard'), 'dashboard'],
        ['Orders', route('customer.orders.index'), 'customer.orders.*'],
        ['Quotations', route('customer.quotations.index'), 'customer.quotations.*'],
        ['Addresses', route('customer.addresses.index'), 'customer.addresses.*'],
        ['Profile', route('profile.edit'), 'profile.*'],
    ] as [$label, $href, $pattern])
        <a href="{{ $href }}" @if(request()->routeIs($pattern)) aria-current="page" @endif>{{ $label }}</a>
    @endforeach
</nav>
