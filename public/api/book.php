<?php
/**
 * Reservation endpoint
 *
 * POST application/json → { ok: true, ref, total } | { ok: false, error }
 *
 * The fare is ALWAYS recomputed here from config/pricing.json (same formula as
 * js/pricing.js); the client's quotedTotal is only used to detect a mismatch.
 * Bookings are appended to storage/bookings.jsonl (denied from the web) and,
 * when mail.to is set in config/site.php, emailed to the concierge, with a copy
 * to the customer in their language (en/fr).
 */
declare(strict_types=1);

require dirname(__DIR__, 2) . '/app/bootstrap.php';
require dirname(__DIR__, 2) . '/app/security.php';
require dirname(__DIR__, 2) . '/app/mailer.php';

const RATE_LIMIT   = 6;                  // requests per IP …
const RATE_WINDOW  = 600;                // … per 10 minutes
const MIN_LEAD_SEC = 2 * 3600;           // must book ≥ 2 h ahead
const TIMEZONE     = 'Europe/Paris';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function respond(int $code, array $body): never {
    http_response_code($code);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/** Customer-facing message in the request's language (lang/*.php "api" section) */
function msg(string $key): string {
    return t("api.$key");
}

/** Plain-text translation for emails: like t() but without HTML escaping */
function txt(string $key, array $vars = []): string {
    $s = (string) tr($key);
    foreach ($vars as $k => $v) $s = str_replace('{' . $k . '}', (string) $v, $s);
    return $s;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    respond(405, ['ok' => false, 'error' => msg('method')]);
}

$raw = file_get_contents('php://input', false, null, 0, 20_000) ?: '';
$in  = json_decode($raw, true);
if (!is_array($in)) respond(400, ['ok' => false, 'error' => msg('invalid')]);
lang(is_string($in['lang'] ?? null) ? $in['lang'] : 'en');   // unknown values keep English

// Honeypot — bots fill every field. Pretend success, store nothing.
if (!empty($in['company_website'])) respond(200, ['ok' => true, 'ref' => ref_prefix() . '-' . strtoupper(bin2hex(random_bytes(3))), 'total' => 0]);

$ip = client_ip();

// Cloudflare Turnstile — only when keys are configured, so local development needs nothing
if (turnstile_enabled() && !turnstile_verify((string) ($in['turnstile'] ?? ''), $ip)) {
    respond(403, ['ok' => false, 'error' => msg('bot'), 'retry' => 'turnstile']);
}

$root    = dirname(__DIR__, 2);   // project root — storage/ and config/ are NOT web-accessible
$storage = $root . '/storage';
if (!is_dir($storage)) @mkdir($storage, 0750, true);

/* ---------- Rate limit (file based, per IP) ---------- */
$rlFile = $storage . '/ratelimit.json';
$fh = fopen($rlFile, 'c+');
if ($fh && flock($fh, LOCK_EX)) {
    $rl  = json_decode(stream_get_contents($fh) ?: '{}', true) ?: [];
    $now = time();
    $key = hash('sha256', $ip);
    $rl[$key] = array_values(array_filter($rl[$key] ?? [], fn($t) => $t > $now - RATE_WINDOW));
    if (count($rl[$key]) >= RATE_LIMIT) {
        flock($fh, LOCK_UN); fclose($fh);
        respond(429, ['ok' => false, 'error' => msg('rate')]);
    }
    $rl[$key][] = $now;
    foreach ($rl as $k => $v) if (!$v || max($v) < $now - RATE_WINDOW) unset($rl[$k]);
    ftruncate($fh, 0); rewind($fh); fwrite($fh, json_encode($rl)); fflush($fh);
    flock($fh, LOCK_UN); fclose($fh);
}

/* ---------- Pricing ---------- */
$cfg = json_decode((string) file_get_contents($root . '/config/pricing.json'), true);
if (!$cfg) respond(500, ['ok' => false, 'error' => msg('pricing')]);
$loc = array_column($cfg['locations'], null, 'id');
$cls = array_column($cfg['classes'], null, 'id');
$ext = array_column($cfg['extras'], null, 'id');

function str(array $in, string $k, int $max = 200): string {
    return mb_substr(trim((string) ($in[$k] ?? '')), 0, $max);
}

$mode   = ($in['mode'] ?? '') === 'hourly' ? 'hourly' : 'transfer';
$from   = str($in, 'from', 32);
$to     = str($in, 'to', 32);
$hours  = (int) ($in['hours'] ?? 0);
$class  = str($in, 'cls', 32);
$date   = str($in, 'date', 10);
$time   = str($in, 'time', 5);
$pax    = (int) ($in['pax'] ?? 0);
$bags   = (int) ($in['bags'] ?? 0);
$extras = array_values(array_unique(array_filter((array) ($in['extras'] ?? []), fn($e) => is_string($e) && isset($ext[$e]))));
$name   = str($in, 'name', 120);
$phone  = str($in, 'phone', 30);
$email  = str($in, 'email', 160);
$flight = str($in, 'flight', 60);
$notes  = str($in, 'notes', 600);

/* ---------- Validation ---------- */
$fail = fn(string $m) => respond(422, ['ok' => false, 'error' => $m]);
// Names in the customer's language for the email ({ name, fr: { name } } in pricing.json)
$local = fn(array $item, string $field) => $item[lang()][$field] ?? $item[$field];

if (!isset($loc[$from]))                                   $fail(msg('pickup'));
if ($mode === 'transfer' && (!isset($loc[$to]) || $to === $from)) $fail(msg('dest'));
if (!isset($cls[$class]))                                  $fail(msg('class'));
if ($pax < 1 || $pax > $cls[$class]['pax'])                $fail(msg('pax'));
if ($bags < 0 || $bags > $cls[$class]['bags'])             $fail(msg('bags'));
if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) || !preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $time)) $fail(msg('datetime'));
$tz   = new DateTimeZone(TIMEZONE);
$when = DateTimeImmutable::createFromFormat('Y-m-d H:i', "$date $time", $tz);
if (!$when || $when->getTimestamp() < time() + MIN_LEAD_SEC) $fail(msg('lead'));
if (mb_strlen($name) < 2)                                  $fail(msg('name'));
if (!preg_match('/^[+()\d\s.-]{7,20}$/', $phone))          $fail(msg('phone'));
if (!filter_var($email, FILTER_VALIDATE_EMAIL))            $fail(msg('email'));
if (empty($in['terms']))                                   $fail(msg('terms'));

/* ---------- Quote (mirror of js/pricing.js) ---------- */
function haversine(array $a, array $b): float {
    $r = fn($x) => $x * M_PI / 180;
    $dLat = $r($b['lat'] - $a['lat']); $dLng = $r($b['lng'] - $a['lng']);
    $h = sin($dLat / 2) ** 2 + cos($r($a['lat'])) * cos($r($b['lat'])) * sin($dLng / 2) ** 2;
    return 2 * 6371 * asin(sqrt($h));
}
$c = $cls[$class];
$km = 0.0;
if ($mode === 'hourly') {
    $h    = max($cfg['hourly']['minHours'], min($cfg['hourly']['maxHours'], $hours ?: $cfg['hourly']['minHours']));
    $fare = $c['hourly'] * $h;
    $hours = $h;
} else {
    $km   = haversine($loc[$from], $loc[$to]) * $cfg['roadFactor'] + ($loc[$from]['detour'] ?? 0) + ($loc[$to]['detour'] ?? 0);
    $fare = max($c['min'], $c['base'] + $km * $c['perKm']);
}
$hr    = (int) substr($time, 0, 2);
$ns    = $cfg['nightSurcharge'];
$night = ($hr >= $ns['from'] || $hr < $ns['to']) ? $fare * $ns['rate'] : 0;
$step  = $cfg['roundTo'];
$total = (int) (ceil(($fare + $night) / $step) * $step) + array_sum(array_map(fn($e) => $ext[$e]['price'], $extras));

$ref = ref_prefix() . '-' . strtoupper(substr(base_convert((string) time(), 10, 36), -4) . bin2hex(random_bytes(1)));

$booking = [
    'ref' => $ref, 'createdAt' => date(DATE_ATOM), 'status' => 'requested',
    'mode' => $mode, 'from' => $loc[$from]['name'], 'to' => $mode === 'transfer' ? $loc[$to]['name'] : null,
    'hours' => $mode === 'hourly' ? $hours : null, 'pickupAt' => $when->format(DATE_ATOM),
    'class' => $c['name'], 'pax' => $pax, 'bags' => $bags, 'extras' => $extras,
    'km' => round($km), 'total' => $total, 'currency' => $cfg['currency'],
    'clientQuoted' => (int) ($in['quotedTotal'] ?? 0),
    'name' => $name, 'phone' => $phone, 'email' => $email, 'flight' => $flight, 'notes' => $notes,
    'lang' => lang(),
    'ipHash' => hash('sha256', $ip),
];

$ok = file_put_contents($storage . '/bookings.jsonl', json_encode($booking, JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX);
if ($ok === false) {
    error_log('book.php: could not write storage/bookings.jsonl');
    respond(500, ['ok' => false, 'error' => msg('save')]);
}

/* ---------- Emails (only when config/site.php mail.to is set) ---------- */
$emailed = false;
if (site('mail.to')) {
    // Concierge copy: always English, all details, Reply-To = customer
    $route = $mode === 'hourly' ? "{$booking['from']} · {$hours} h" : "{$booking['from']} → {$booking['to']}";
    $body  = "New reservation $ref (" . strtoupper(lang()) . ")\n\n$route\n{$when->format('D d M Y, H:i')}\n{$c['name']} · {$pax} guests · {$bags} bags\n"
           . 'Extras: ' . ($extras ? implode(', ', $extras) : '—') . "\nTotal: €$total\n\n$name\n$phone\n$email\nFlight/yacht: $flight\nNotes: $notes\n";
    send_mail((string) site('mail.to'), "Reservation $ref — $route", $body, $email);

    // Customer copy, in their language, Reply-To = concierge
    if (site('mail.customer_copy') && !site('demo')) {   // demo: never email strangers
        $fmt = lang() === 'fr' ? 'd/m/Y à H:i' : 'D j M Y, H:i';
        $routeL = $mode === 'hourly'
            ? $local($loc[$from], 'name') . " · {$hours} h"
            : $local($loc[$from], 'name') . ' → ' . $local($loc[$to], 'name');
        $none = txt('email.none');
        $sep  = lang() === 'fr' ? ' : ' : ': ';   // French puts a space before the colon
        $lines = [
            txt('email.hello', ['name' => $name]), '',
            txt('email.intro'), '',
            txt('email.route') . $sep . $routeL,
            txt('email.when') . $sep . $when->format($fmt),
            txt('email.car') . $sep . $c['name'] . ' (' . $local($c, 'model') . ')',
            txt('email.party') . $sep . txt('email.party_v', ['pax' => $pax, 'bags' => $bags]),
            txt('email.extras') . $sep . ($extras ? implode(', ', array_map(fn($e) => $local($ext[$e], 'name'), $extras)) : $none),
            txt('email.flight') . $sep . ($flight !== '' ? $flight : $none),
            txt('email.total') . $sep . (lang() === 'fr' ? "$total €" : "€$total"),
            '', txt('email.change', ['hours' => site('policy.free_cancel_hours'), 'phone' => site('contact.phone')]),
            '', txt('email.sign'), site('url'),
        ];
        $emailed = send_mail($email, txt('email.subject', ['ref' => $ref]), implode("\n", $lines), (string) site('contact.email'));
    }
}

respond(200, ['ok' => true, 'ref' => $ref, 'total' => $total, 'emailed' => $emailed]);
