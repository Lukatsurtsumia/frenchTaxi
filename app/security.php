<?php
/**
 * Request-level security helpers for the API endpoints: real client IP and Cloudflare Turnstile.
 * Kept out of bootstrap.php because only the API needs them.
 */
declare(strict_types=1);

/**
 * The visitor's IP. Behind Cloudflare, REMOTE_ADDR is the proxy, so every visitor would share one
 * rate-limit bucket. CF-Connecting-IP is only trusted when security.behind_cloudflare is on,
 * because anyone can send that header to a server that is reachable without Cloudflare.
 */
function client_ip(): string
{
    $cf = $_SERVER['HTTP_CF_CONNECTING_IP'] ?? '';
    if (site('security.behind_cloudflare') && filter_var($cf, FILTER_VALIDATE_IP)) return $cf;
    return $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
}

/** Turnstile is on only when both keys are set (config/site.local.php on the server). */
function turnstile_enabled(): bool
{
    return (string) site('security.turnstile_site_key') !== '' && (string) site('security.turnstile_secret') !== '';
}

/**
 * Check a Turnstile token with Cloudflare. Tokens are single use and expire after 5 minutes.
 * If Cloudflare can't be reached we let the request through and log it: losing a real booking
 * during an outage costs more than one spam request, and the rate limit still applies.
 */
function turnstile_verify(string $token, string $ip): bool
{
    if ($token === '' || strlen($token) > 2048) return false;

    $ch = curl_init('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => http_build_query([
            'secret'   => (string) site('security.turnstile_secret'),
            'response' => $token,
            'remoteip' => $ip,
        ]),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 3,
        CURLOPT_TIMEOUT        => 5,
    ]);
    $raw = curl_exec($ch);
    $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($raw === false || $status >= 500) {
        error_log('turnstile: siteverify unreachable, request allowed');
        return true;
    }
    $res = json_decode((string) $raw, true);
    if (!empty($res['success'])) return true;
    error_log('turnstile: rejected ' . implode(',', (array) ($res['error-codes'] ?? [])));
    return false;
}
