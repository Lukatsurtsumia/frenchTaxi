<?php
/** <head> contents shared by every page. Expects $page (route name) and optional $title / $description. */
$title       ??= t('meta.title');
$description ??= strip_tags(t('meta.description'));
?>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title><?= e(strip_tags($title)) ?></title>
  <meta name="description" content="<?= e($description) ?>">
  <meta name="theme-color" content="#08090b">
<?php if (!empty($noindex) || site('demo')): ?>
  <meta name="robots" content="noindex">
<?php endif; ?>
  <link rel="canonical" href="<?= e(route($page, null, true)) ?>">
<?php foreach (LANGS as $l): ?>
  <link rel="alternate" hreflang="<?= $l ?>" href="<?= e(route($page, $l, true)) ?>">
<?php endforeach; ?>
  <link rel="alternate" hreflang="x-default" href="<?= e(route($page, 'en', true)) ?>">
  <meta property="og:type" content="website">
  <meta property="og:url" content="<?= e(route($page, null, true)) ?>">
  <meta property="og:locale" content="<?= e(t('locale')) ?>">
<?php foreach (LANGS as $l): if ($l !== lang()): ?>
  <meta property="og:locale:alternate" content="<?= e(t('locale', [], $l)) ?>">
<?php endif; endforeach; ?>
  <meta property="og:title" content="<?= e(strip_tags(t('meta.og_title'))) ?>">
  <meta property="og:description" content="<?= e(strip_tags(t('meta.og_description'))) ?>">
  <meta property="og:image" content="<?= e(rtrim(site('url'), '/') . asset('assets/img/monaco-night.webp')) ?>">
  <link rel="icon" href="data:image/svg+xml,<?= rawurlencode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#08090b"/><text x="32" y="43" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="30" fill="#d4b47a">' . e(implode('', brand_initials())) . '</text></svg>') ?>">
  <link rel="preload" href="<?= site('base') ?>fonts/manrope-normal-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="<?= asset('fonts/fonts.css') ?>">
  <link rel="stylesheet" href="<?= asset('css/style.css') ?>">
