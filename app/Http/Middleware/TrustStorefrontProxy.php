<?php

namespace App\Http\Middleware;

use Illuminate\Http\Middleware\TrustProxies;
use Illuminate\Http\Request;

class TrustStorefrontProxy extends TrustProxies
{
    protected function proxies()
    {
        return config('storefront.trusted_proxies') ?: (app()->environment('local') ? ['127.0.0.1', '::1'] : []);
    }

    protected function setTrustedProxyIpAddresses(Request $request)
    {
        $token = config('storefront.proxy_token');
        if (!$token || !hash_equals($token, (string) $request->headers->get('x-medtech-proxy'))) {
            parent::setTrustedProxyIpAddresses($request);

            return;
        }

        $public = parse_url(config('app.url'));
        $request->headers->set('x-forwarded-host', $public['host']);
        $request->headers->set('x-forwarded-proto', $public['scheme']);
        $request->headers->set('x-forwarded-port', (string) ($public['port'] ?? ($public['scheme'] === 'https' ? 443 : 80)));
        $request::setTrustedProxies(
            [$request->server->get('REMOTE_ADDR')],
            Request::HEADER_X_FORWARDED_HOST | Request::HEADER_X_FORWARDED_PROTO | Request::HEADER_X_FORWARDED_PORT,
        );
    }
}
