<?php
/**
 * Copy this file to config/site.local.php on your computer or server and fill in the real values.
 * site.local.php is git-ignored and overrides config/site.php key by key,
 * so the repository can stay public without your addresses or company details.
 */
declare(strict_types=1);

return [
    'url' => 'https://www.your-domain.fr',

    'contact' => [
        'phone'      => '+33 4 00 00 00 00',
        'phone_e164' => '+33400000000',
        'whatsapp'   => '+33 6 00 00 00 00',   // receives the bookings customers send
        'email'      => 'concierge@your-domain.fr',
    ],

    'mail' => [
        'to'   => 'bookings@your-domain.fr',
        'from' => 'no-reply@your-domain.fr',
        'cloudflare_account_id' => '0123456789abcdef0123456789abcdef',
        'cloudflare_api_token'  => 'your-email-sending-api-token',
    ],

    'security' => [
        'turnstile_site_key' => '0x4AAAAAAA…',
        'turnstile_secret'   => '0x4AAAAAAA…',
        'behind_cloudflare'  => true,
    ],

    'company' => [
        'legal_name' => 'Azelle Taxi SAS',
        // … any other key from config/site.php
    ],
];
