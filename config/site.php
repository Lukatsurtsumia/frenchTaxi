<?php
/**
 * Business details — the ONE place to edit before going live.
 *
 * Everything marked TODO is a placeholder that only the business owner can supply.
 * The site, the booking emails and the legal pages all read from here.
 */
declare(strict_types=1);

return [
    // Public URL of the live site, no trailing slash (used for canonical/hreflang tags and the sitemap)
    'url'  => 'https://frenchtaxi.boxeros.app',          // TODO real domain
    // Path the site is served from: '/' at the domain root
    'base' => '/',

    // Brand name: shown everywhere (logo, loader initials, titles, texts, emails). Last word is set in gold italics.
    'brand' => 'Azelle Taxi',

    // Demo mode: shows a "Demo version" badge, hides the site from search engines and never emails
    // customers. Set to false in config/site.local.php when the business goes live for real.
    'demo' => true,
    // Show the small "Demo version" badge on every page (luka: hidden for now)
    'demo_badge' => false,

    'contact' => [
        'phone'         => '+33 4 93 00 00 00',          // TODO real concierge number (display format)
        'phone_e164'    => '+33493000000',               // TODO same number, digits only with +
        // TODO WhatsApp number that receives bookings, with country code, e.g. '+33 6 12 34 56 78'.
        // Empty = no WhatsApp buttons. Set it in config/site.local.php on the server.
        'whatsapp'      => '',
        'email'         => 'concierge@azelle-taxi.example', // TODO public contact email
    ],

    'mail' => [
        // Where new booking requests are sent. Leave empty to only store them in storage/bookings.jsonl.
        'to'   => '',                                    // TODO e.g. bookings@your-domain.com
        // Sender of the emails. Must be an address on your own domain (with SPF/DKIM set up) or they land in spam.
        'from' => 'no-reply@azelle-taxi.example',          // TODO
        'from_name' => 'Azelle Taxi',
        // Also email the customer a copy of their request (in their language)
        'customer_copy' => true,
        // Cloudflare Email Service (dashboard → Email Service → Email Sending). Set both in
        // config/site.local.php on the server. Empty = PHP mail(), only useful for local testing.
        // API token permission needed: Account → Email Sending → Edit.
        'cloudflare_account_id' => '',
        'cloudflare_api_token'  => '',
    ],

    'security' => [
        // Cloudflare Turnstile keys (Cloudflare dashboard → Turnstile). Empty = no check (local development).
        // Set them in config/site.local.php on the server, never here.
        'turnstile_site_key' => '',
        'turnstile_secret'   => '',
        // true only when the server accepts web traffic from Cloudflare IPs alone (Hetzner firewall);
        // then the visitor IP is read from the CF-Connecting-IP header for rate limiting.
        'behind_cloudflare'  => false,
    ],

    // Legal details for the "Mentions légales" and privacy pages (required by French law)
    'company' => [
        'legal_name'   => '[[Company legal name]]',      // TODO e.g. Azelle Taxi SAS
        'legal_form'   => '[[Legal form and share capital]]', // TODO e.g. SAS au capital de 5 000 €
        'address'      => '[[Registered office address]]',    // TODO
        'rcs'          => '[[RCS city and number]]',     // TODO e.g. RCS Nice 123 456 789
        'siret'        => '[[SIRET]]',                   // TODO
        'vat'          => '[[EU VAT number]]',           // TODO
        'vtc_register' => '[[EVTC registration number]]', // TODO number in the Registre des exploitants VTC
        'publisher'    => '[[Name of the publication director]]', // TODO
        'mediator'     => '[[Consumer mediator name and website]]', // TODO mandatory for consumer sales in France
    ],

    'host' => [
        'name'    => '[[Hosting provider name]]',        // TODO e.g. OVHcloud
        'address' => '[[Hosting provider address]]',     // TODO
        'phone'   => '[[Hosting provider phone]]',       // TODO
    ],

    // Shown in the "numbers" strip. Keep only claims that are true.
    'languages_spoken' => 3,                             // TODO how many languages your chauffeurs really speak

    // Guest reviews are hidden until you have real ones. Publishing invented reviews is illegal in France/EU.
    'show_reviews' => false,                             // TODO set to true once lang/*.php holds real reviews

    // Date shown on the legal pages: change it whenever you edit those texts
    'legal_updated' => '2026-12-24',

    // Cancellation policy used in the booking terms
    'policy' => [
        'free_cancel_hours'  => 24,
        'late_cancel_fee'    => '[[50 %]]',              // TODO fee for later cancellations / no-shows
        'airport_wait_min'   => 60,
        'other_wait_min'     => 15,
    ],
];
