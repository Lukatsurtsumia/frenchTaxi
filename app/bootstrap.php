<?php
/**
 * Tiny app kernel: config, translations, URLs and escaping.
 * No framework on purpose; it maps 1:1 onto Laravel (config(), __(), route(), e()) if the site moves there.
 */
declare(strict_types=1);

const APP_ROOT = __DIR__ . '/..';
const LANGS    = ['en', 'fr'];

/**
 * Read config/site.php, optionally a dotted key: site('contact.phone').
 * config/site.local.php (git-ignored, optional) overrides it on a server, so real
 * addresses and legal details never have to be committed. Same idea as Laravel's .env.
 */
function site(?string $key = null): mixed
{
    static $cfg = null;
    if ($cfg === null) {
        $cfg = require APP_ROOT . '/config/site.php';
        $local = APP_ROOT . '/config/site.local.php';
        if (is_file($local)) $cfg = array_replace_recursive($cfg, require $local);
    }
    return $key === null ? $cfg : dot($cfg, $key);
}

function dot(array $arr, string $key): mixed
{
    foreach (explode('.', $key) as $part) {
        if (!is_array($arr) || !array_key_exists($part, $arr)) return null;
        $arr = $arr[$part];
    }
    return $arr;
}

/** All strings for a language (lang/en.php, lang/fr.php) */
function strings(string $lang): array
{
    static $cache = [];
    // {brand} in any text is replaced by config 'brand', so renaming the business is a one-line change
    return $cache[$lang] ??= fill_brand(require APP_ROOT . "/lang/{$lang}.php");
}

/** The current page language, set once by the front controller */
function lang(?string $set = null): string
{
    static $lang = 'en';
    if ($set !== null && in_array($set, LANGS, true)) $lang = $set;
    return $lang;
}

/**
 * Translate a dotted key, falling back to English, then to the key itself.
 * Translation strings are written by us and may contain markup, so they are NOT escaped.
 * Values passed in $vars ARE escaped unless the key ends with "_html".
 */
function t(string $key, array $vars = [], ?string $lang = null): string
{
    $lang ??= lang();
    $val = dot(strings($lang), $key) ?? dot(strings('en'), $key) ?? $key;
    if (!is_string($val)) return $key;
    foreach ($vars as $k => $v) {
        $val = str_replace('{' . $k . '}', str_ends_with((string) $k, '_html') ? (string) $v : e((string) $v), $val);
    }
    return $val;
}

/** Raw (array) translation value, e.g. a list of reviews */
function tr(string $key, ?string $lang = null): mixed
{
    $lang ??= lang();
    return dot(strings($lang), $key) ?? dot(strings('en'), $key);
}

function e(?string $s): string
{
    return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/** Pages and their URL per language */
const ROUTES = [
    'home'    => ['en' => '',        'fr' => 'fr/'],
    'legal'   => ['en' => 'legal',   'fr' => 'fr/mentions-legales'],
    'privacy' => ['en' => 'privacy', 'fr' => 'fr/confidentialite'],
    'terms'   => ['en' => 'terms',   'fr' => 'fr/conditions'],
];

function route(string $name, ?string $lang = null, bool $absolute = false): string
{
    $path = site('base') . ROUTES[$name][$lang ?? lang()];
    return $absolute ? rtrim(site('url'), '/') . $path : $path;
}

/** Find the page for a request path, e.g. "/fr/conditions" → ['terms', 'fr'] */
function match_route(string $path): ?array
{
    $base = site('base');
    if (str_starts_with($path, $base)) $path = substr($path, strlen($base));
    $path = trim($path, '/');
    if ($path === 'index.php') $path = '';
    foreach (ROUTES as $name => $byLang) {
        foreach ($byLang as $l => $p) {
            if ($path === trim($p, '/')) return [$name, $l];
        }
    }
    return null;
}

function asset(string $path): string
{
    $path = ltrim($path, '/');
    // Cache-busting: a changed file gets a new URL, so browsers and Cloudflare never serve a stale copy
    $file = APP_ROOT . '/public/' . $path;
    $v = is_file($file) ? '?v=' . base_convert((string) filemtime($file), 10, 36) : '';
    return site('base') . $path . $v;
}

/**
 * JSON for the import map. Our modules import each other by plain path (./scene.js); mapping each path to its
 * ?v= URL keeps browsers and Cloudflare (which cache JS for a day) from running an old module with a new page.
 */
function import_map(): string
{
    $imports = ['three' => asset('js/vendor/three/three.module.min.js'), 'three/addons/' => asset('js/vendor/three/addons/')];
    foreach (['booking', 'i18n', 'pricing', 'scene', 'turnstile'] as $module) {
        $imports[site('base') . "js/$module.js"] = asset("js/$module.js");
    }
    return json_encode(['imports' => $imports], JSON_UNESCAPED_SLASHES | JSON_HEX_TAG);
}

/** WhatsApp number as wa.me needs it: digits only, country code first ("+33 6 12…" → "33612…"). '' = WhatsApp is off. */
function whatsapp_number(): string
{
    return ltrim(preg_replace('/\D+/', '', (string) site('contact.whatsapp')), '0');
}

/** Fill {company.legal_name}-style tokens in legal texts with config values */
function fill_site_tokens(string $html): string
{
    return preg_replace_callback('/\{site:([a-z_.]+)\}/', fn ($m) => e((string) site($m[1])), $html);
}

function fill_brand(array $strings): array
{
    array_walk_recursive($strings, function (&$v) {
        if (is_string($v)) $v = str_replace('{brand}', (string) site('brand'), $v);
    });
    return $strings;
}

/** Logo word: "Azelle <em>Taxi</em>" (last word in gold italics) */
function brand_html(): string
{
    $words = preg_split('/\s+/', trim((string) site('brand')));
    $last = array_pop($words);
    return ($words ? e(implode(' ', $words)) : '') . '<em>' . e($last) . '</em>';
}

/** Initials for the loader monogram and favicon, e.g. ['A', 'T'] */
function brand_initials(): array
{
    return array_map(fn ($w) => mb_strtoupper(mb_substr($w, 0, 1)), preg_split('/\s+/', trim((string) site('brand'))));
}

/** Prefix for booking references, e.g. "AT" */
function ref_prefix(): string
{
    return implode('', brand_initials());
}
