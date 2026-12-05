@props(['name'])

<svg {{ $attributes }} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    @switch($name)
        @case('logo') <path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z M5 12h4l1.5-3 3 6 1.5-3H19" /> @break
        @case('search') <circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /> @break
        @case('user') <circle cx="12" cy="8" r="3.2" /><path d="M5 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1" /> @break
        @case('cart') <path d="M3 4h2l2.3 11h10.9l2-8H6" /><circle cx="9" cy="20" r="1" /><circle cx="17" cy="20" r="1" /> @break
        @case('menu') <path d="M4 6h16M4 12h16M4 18h16" /> @break
        @case('close') <path d="m6 6 12 12M6 18 18 6" /> @break
    @endswitch
</svg>
