<?php
/**
 * Front controller: every page request that is not a real file comes here.
 * Apache: see .htaccess. Local: php -S localhost:8000 -t public public/index.php
 */
declare(strict_types=1);

// Under the PHP built-in server, let it serve real files (css, js, images, api/*.php) itself.
if (PHP_SAPI === 'cli-server') {
    $file = __DIR__ . parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    if ($file !== __DIR__ . '/' && is_file($file)) {
        return false;
    }
}

require __DIR__ . '/../app/bootstrap.php';

$path = rawurldecode((string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH));

header('Content-Type: text/html; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');

// Machine-readable files
if ($path === site('base') . 'sitemap.xml') {
    header('Content-Type: application/xml; charset=utf-8');
    echo '<?xml version="1.0" encoding="UTF-8"?>', "\n";
    echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">', "\n";
    foreach (array_keys(ROUTES) as $name) {
        foreach (LANGS as $l) {
            echo '  <url><loc>', e(route($name, $l, true)), '</loc>';
            foreach (LANGS as $alt) {
                echo '<xhtml:link rel="alternate" hreflang="', $alt, '" href="', e(route($name, $alt, true)), '"/>';
            }
            echo "</url>\n";
        }
    }
    echo '</urlset>';
    return;
}
if ($path === site('base') . 'robots.txt') {
    header('Content-Type: text/plain; charset=utf-8');
    if (site('demo')) {
        echo "User-agent: *\nDisallow: /\n";   // demo: keep it out of search results
        return;
    }
    echo "User-agent: *\nDisallow: /api/\nSitemap: ", rtrim(site('url'), '/'), site('base'), "sitemap.xml\n";
    return;
}

$match = match_route($path);

if ($match === null) {
    http_response_code(404);
    lang(str_starts_with(trim(substr($path, strlen(site('base'))), '/'), 'fr') ? 'fr' : 'en');
    $page = null;
    $noindex = true;
    $title = t('notfound.title') . ' — ' . site('brand');
    $heading = t('notfound.title');
    $bodyHtml = '<p>' . t('notfound.text') . '</p><p><a class="btn btn--gold" href="' . e(route('home')) . '"><span>' . t('notfound.cta') . '</span></a></p>';
    require APP_ROOT . '/app/views/page.php';
    return;
}

[$page, $l] = $match;
lang($l);

if ($page === 'home') {
    require APP_ROOT . '/app/views/home.php';
    return;
}

// Legal pages share one template; their text lives in lang/*.php
$title    = strip_tags(t("$page.title")) . ' — ' . site('brand');
$heading  = t("$page.title");
$bodyHtml = fill_site_tokens(t("$page.body"));
$updated  = date($l === 'fr' ? 'd/m/Y' : 'j F Y', strtotime((string) site('legal_updated')));
require APP_ROOT . '/app/views/page.php';
