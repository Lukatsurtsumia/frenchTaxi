<?php
/**
 * Outgoing email for the booking API.
 *
 * Production sends through the Cloudflare Email Service REST API (plain HTTPS, so it works on
 * Hetzner where outgoing port 25 is blocked, and needs no mail server in the container).
 * Without Cloudflare credentials it falls back to PHP mail(), which is fine for local testing.
 *
 * Laravel equivalent: a Mailable + a custom mail transport; kept as one function on purpose.
 */
declare(strict_types=1);

/** Plain-text UTF-8 email. Addresses are validated by the caller. Returns true when accepted. */
function send_mail(string $to, string $subject, string $body, string $replyTo): bool
{
    $account = (string) site('mail.cloudflare_account_id');
    $token   = (string) site('mail.cloudflare_api_token');

    return $account !== '' && $token !== ''
        ? send_mail_cloudflare($account, $token, $to, $subject, $body, $replyTo)
        : send_mail_php($to, $subject, $body, $replyTo);
}

function send_mail_cloudflare(string $account, string $token, string $to, string $subject, string $body, string $replyTo): bool
{
    $payload = [
        'to'      => $to,
        'from'    => ['address' => (string) site('mail.from'), 'name' => (string) site('mail.from_name')],
        'subject' => $subject,
        'text'    => $body,
    ];
    if ($replyTo !== '') $payload['reply_to'] = $replyTo;

    $ch = curl_init('https://api.cloudflare.com/client/v4/accounts/' . rawurlencode($account) . '/email/sending/send');
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_HTTPHEADER     => ["Authorization: Bearer $token", 'Content-Type: application/json'],
        CURLOPT_POSTFIELDS     => json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 3,
        CURLOPT_TIMEOUT        => 8,
    ]);
    $raw    = curl_exec($ch);
    $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    $res = is_string($raw) ? json_decode($raw, true) : null;
    if ($status === 200 && !empty($res['success'])) return true;

    // Log the reason (codes only, no message content) so a failed send is visible in the server logs
    $why = $raw === false ? 'network error' : json_encode($res['errors'] ?? $status);
    error_log("mailer: Cloudflare send failed ($why)");
    return false;
}

function send_mail_php(string $to, string $subject, string $body, string $replyTo): bool
{
    $fromName = mb_encode_mimeheader((string) site('mail.from_name'), 'UTF-8');
    $headers = [
        'From'                      => "$fromName <" . site('mail.from') . '>',
        'Reply-To'                  => $replyTo,
        'MIME-Version'              => '1.0',
        'Content-Type'              => 'text/plain; charset=utf-8',
        'Content-Transfer-Encoding' => '8bit',
    ];
    $ok = mail($to, mb_encode_mimeheader($subject, 'UTF-8'), $body, $headers);
    if (!$ok) error_log('mailer: mail() failed');
    return $ok;
}
