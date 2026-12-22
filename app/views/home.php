<!doctype html>
<html lang="<?= lang() ?>" data-base="<?= e(site('base')) ?>">
<head>
<?php require __DIR__ . '/partials/meta.php'; ?>
  <link rel="preload" href="<?= asset('assets/models/tucson.car') ?>" as="fetch" crossorigin>
  <link rel="stylesheet" href="<?= asset('js/vendor/lenis.css') ?>">

  <script type="importmap">
  { "imports": {
      "three": "<?= asset('js/vendor/three/three.module.min.js') ?>",
      "three/addons/": "<?= asset('js/vendor/three/addons/') ?>"
  } }
  </script>

  <script type="application/ld+json"><?= json_encode([
    '@context' => 'https://schema.org',
    '@type' => 'TaxiService',
    'name' => site('brand'),
    'description' => t('meta.ld_description'),
    'url' => route('home', null, true),
    'telephone' => site('contact.phone_e164'),
    'areaServed' => ['Nice', 'Cannes', 'Monaco', 'Antibes', 'Saint-Tropez', 'Èze', 'Menton'],
    'provider' => ['@type' => 'LocalBusiness', 'name' => site('brand'), 'address' => ['@type' => 'PostalAddress', 'addressLocality' => 'Nice', 'addressCountry' => 'FR']],
  ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) ?></script>

  <script>window.APP = <?= json_encode(['base' => site('base'), 'lang' => lang(), 'ref' => ref_prefix(), 'models' => ['hero' => ['src' => asset('assets/models/tucson.car'), 'shadow' => asset('assets/models/tucson_ao.png')], 'gt' => ['src' => asset('assets/models/mercedes-s.car'), 'shadow' => asset('assets/models/mercedes-s_ao.png')]], 't' => tr('js'), 'whatsapp' => site('contact.whatsapp'), 'turnstile' => (string) site('security.turnstile_site_key')], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) ?>;</script>
</head>
<body class="is-loading">
<?php require __DIR__ . '/partials/demo-badge.php'; ?>

  <!-- ░░ Preloader ░░ -->
  <div class="loader" aria-hidden="true">
    <div class="loader__inner">
      <div class="loader__mark"><?= implode('<i>&amp;</i>', array_map(fn ($c) => '<span>' . e($c) . '</span>', brand_initials())) ?></div>
      <div class="loader__line"><span></span></div>
      <div class="loader__meta">
        <span class="mono">Côte d'Azur</span>
        <span class="mono loader__count">000</span>
      </div>
    </div>
    <div class="loader__panel loader__panel--top"></div>
    <div class="loader__panel loader__panel--bottom"></div>
  </div>

  <!-- ░░ Persistent WebGL stage (hero + Grand Tourisme) ░░ -->
  <div class="stage" aria-hidden="true">
    <canvas id="gl"></canvas>
    <div class="stage__vignette"></div>
  </div>

  <div class="grain" aria-hidden="true"></div>
  <div class="cursor" aria-hidden="true"><div class="cursor__dot"></div><div class="cursor__ring"><span class="cursor__label"></span></div></div>

  <!-- ░░ Header ░░ -->
  <header class="header">
    <a href="#top" class="brand" data-cursor="hover" aria-label="<?= t('nav.home') ?>">
      <span class="brand__word"><?= brand_html() ?></span>
      <span class="brand__sub mono">Chauffeur Privé</span>
    </a>
    <nav class="header__nav" aria-label="Primary">
      <a href="#destinations" data-cursor="hover"><?= t('nav.destinations') ?></a>
      <a href="#fleet" data-cursor="hover"><?= t('nav.fleet') ?></a>
      <a href="#services" data-cursor="hover"><?= t('nav.services') ?></a>
      <a href="#reserve" data-cursor="hover"><?= t('nav.reserve') ?></a>
    </nav>
    <div class="header__right">
      <span class="clock mono" title="<?= t('nav.clock') ?>"><i class="dot-live"></i><span data-clock>--:--</span> Nice</span>
      <?php require __DIR__ . '/partials/lang-switch.php'; ?>
      <a href="#reserve" class="btn btn--gold btn--sm magnetic" data-cursor="hover"><span><?= t('nav.book') ?></span></a>
      <button class="burger" aria-label="<?= t('nav.open_menu') ?>" aria-expanded="false" data-cursor="hover"><span></span><span></span></button>
    </div>
  </header>

  <!-- ░░ Fullscreen menu ░░ -->
  <div class="menu" aria-hidden="true">
    <div class="menu__media">
      <img data-src="<?= asset('assets/img/nice-castle-hill-sm.webp') ?>" alt="" data-menu-img="destinations" class="is-active">
      <img data-src="<?= asset('assets/img/casino-dusk-sm.webp') ?>" alt="" data-menu-img="fleet">
      <img data-src="<?= asset('assets/img/monaco-night-sm.webp') ?>" alt="" data-menu-img="services">
      <img data-src="<?= asset('assets/img/cannes-suquet-sm.webp') ?>" alt="" data-menu-img="reserve">
    </div>
    <nav class="menu__links" aria-label="Menu">
      <a href="#destinations" data-menu="destinations"><span class="mono">01</span><?= t('nav.destinations') ?><i aria-hidden="true">→</i></a>
      <a href="#fleet" data-menu="fleet"><span class="mono">02</span><?= t('nav.fleet_long') ?><i aria-hidden="true">→</i></a>
      <a href="#services" data-menu="services"><span class="mono">03</span><?= t('nav.services') ?><i aria-hidden="true">→</i></a>
      <a href="#reserve" data-menu="reserve"><span class="mono">04</span><?= t('nav.reserve') ?><i aria-hidden="true">→</i></a>
    </nav>
    <div class="menu__foot">
      <a href="#reserve" class="btn btn--gold menu__book"><span><?= t('nav.book') ?></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
      <div class="menu__contact">
        <a href="tel:<?= e(site('contact.phone_e164')) ?>" class="btn btn--ghost"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 3.5h3l1.6 4.2-2 1.3a11 11 0 0 0 5.8 5.8l1.3-2 4.2 1.6v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z"/></svg><span><?= t('nav.call') ?></span></a>
        <a href="https://wa.me/<?= e(site('contact.whatsapp')) ?>" class="btn btn--ghost" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-4A8 8 0 1 1 8 18.8z"/></svg><span>WhatsApp</span></a>
      </div>
      <p class="menu__meta mono">
        <a href="mailto:<?= e(site('contact.email')) ?>"><?= e(site('contact.email')) ?></a>
        <span><?= t('nav.menu_foot') ?></span>
      </p>
    </div>
  </div>

  <div id="smooth">
  <main>

    <!-- ░░ 01 · Hero ░░ -->
    <section class="hero" id="top" data-stage="hero">
      <div class="hero__coords mono" aria-hidden="true">43.7384° N — 7.4246° E</div>

      <div class="hero__content">
        <p class="eyebrow mono"><span class="eyebrow__line"></span><?= t('hero.eyebrow') ?></p>
        <h1 class="hero__title">
          <span class="line"><span class="word"><?= t('hero.line1') ?></span></span>
          <span class="line"><em class="word"><?= t('hero.line2_em') ?></em><span class="word"><?= t('hero.line2') ?></span></span>
        </h1>
        <div class="hero__foot">
          <p class="hero__lede"><?= t('hero.lede') ?></p>
          <div class="hero__ctas">
            <a href="#reserve" class="btn btn--gold magnetic" data-cursor="hover"><span><?= t('hero.cta') ?></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
            <a href="#fleet" class="btn btn--ghost magnetic" data-cursor="hover"><span><?= t('hero.cta2') ?></span></a>
          </div>
        </div>
      </div>

      <form class="hero__route hero__quote glass" aria-label="<?= t('hero.quote_label') ?>" novalidate>
        <div class="mono hero__route-k"><?= t('hero.quote_label') ?></div>
        <div class="field"><label for="q-from"><?= t('hero.from') ?></label><div class="select"><select id="q-from"></select></div></div>
        <div class="field"><label for="q-to"><?= t('hero.to') ?></label><div class="select"><select id="q-to"></select></div></div>
        <div class="hero__route-meta"><span data-q="time">≈ 40 min</span><span>Business <b data-q="price">€120</b></span></div>
        <button type="submit" class="btn btn--gold btn--sm hero__quote-go" data-cursor="hover"><span><?= t('hero.book_ride') ?></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>
      </form>

      <div class="hero__scroll mono" aria-hidden="true"><span><?= t('hero.scroll') ?></span><i></i></div>
    </section>

    <!-- ░░ Marquee ░░ -->
    <div class="marquee" aria-hidden="true">
      <div class="marquee__track">
        <span>Nice</span><i>✦</i><span><em>Cannes</em></span><i>✦</i><span>Monaco</span><i>✦</i><span><em>Saint-Tropez</em></span><i>✦</i><span>Èze</span><i>✦</i><span><em>Antibes</em></span><i>✦</i><span>Cap-Ferrat</span><i>✦</i><span><em>Menton</em></span><i>✦</i>
        <span>Nice</span><i>✦</i><span><em>Cannes</em></span><i>✦</i><span>Monaco</span><i>✦</i><span><em>Saint-Tropez</em></span><i>✦</i><span>Èze</span><i>✦</i><span><em>Antibes</em></span><i>✦</i><span>Cap-Ferrat</span><i>✦</i><span><em>Menton</em></span><i>✦</i>
      </div>
    </div>

    <!-- ░░ 02 · Manifesto ░░ -->
    <section class="coast section" id="manifesto">
      <div class="container coast__wrap">
        <figure class="coast__map" aria-label="<?= t('coast.aria') ?>">
          <!-- Desktop / tablet: Cannes (left) to Monaco (right), sea below -->
          <svg class="coast__svg coast__svg--h" viewBox="0 0 1000 180" aria-hidden="true">
            <defs>
              <linearGradient id="coast-line-h" gradientUnits="userSpaceOnUse" x1="40" y1="0" x2="960" y2="0">
                <stop offset="0" stop-color="#a98a55"/><stop offset=".45" stop-color="#f1dcae"/><stop offset=".7" stop-color="#d4b47a"/><stop offset="1" stop-color="#e8cf9c"/>
              </linearGradient>
              <linearGradient id="coast-sea-h" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stop-color="#8fb3d6" stop-opacity=".16"/><stop offset="1" stop-color="#8fb3d6" stop-opacity="0"/>
              </linearGradient>
              <radialGradient id="coast-car-h">
                <stop offset="0" stop-color="#fff8e6"/><stop offset=".25" stop-color="#f1dcae" stop-opacity=".9"/><stop offset="1" stop-color="#d4b47a" stop-opacity="0"/>
              </radialGradient>
              <linearGradient id="coast-fadeg-h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000"/><stop offset=".14" stop-color="#fff"/><stop offset=".86" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
              <mask id="coast-fade-h" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#coast-fadeg-h)"/></mask>
              <filter id="coast-glow-h" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="5"/></filter>
            </defs>
            <path class="coast__sea" d="M0 128 L40 120 C 140 88, 220 138, 330 106 S 450 52, 500 95 S 640 148, 760 102 S 900 34, 960 60 L1000 52 L1000 180 L0 180 Z" fill="url(#coast-sea-h)" mask="url(#coast-fade-h)"/>
            <path class="coast__ghost" d="M40 120 C 140 88, 220 138, 330 106 S 450 52, 500 95 S 640 148, 760 102 S 900 34, 960 60"/>
            <path class="coast__glow" d="M40 120 C 140 88, 220 138, 330 106 S 450 52, 500 95 S 640 148, 760 102 S 900 34, 960 60" stroke="url(#coast-line-h)" filter="url(#coast-glow-h)"/>
            <path class="coast__path" d="M40 120 C 140 88, 220 138, 330 106 S 450 52, 500 95 S 640 148, 760 102 S 900 34, 960 60" stroke="url(#coast-line-h)"/>
            <circle class="coast__ring" cx="40" cy="120" r="6"/>
            <circle class="coast__ring" cx="500" cy="95" r="6"/>
            <circle class="coast__ring" cx="960" cy="60" r="8"/>
            <circle class="coast__pt" cx="40" cy="120" r="5"/>
            <circle class="coast__pt" cx="500" cy="95" r="5"/>
            <circle class="coast__pt coast__pt--end" cx="960" cy="60" r="7"/>
            <g class="coast__car"><circle r="16" fill="url(#coast-car-h)"/><circle r="2.4" fill="#fffaf0"/></g>
            <text class="coast__lbl" x="40" y="158">CANNES</text>
            <text class="coast__lbl" x="500" y="132" text-anchor="middle">NICE</text>
            <text class="coast__lbl" x="960" y="30" text-anchor="end">MONACO</text>
            <text class="coast__lbl coast__lbl--gold" x="300" y="58" text-anchor="middle"><?= t('coast.km') ?></text>
          </svg>
          <!-- Phones: Cannes (top) to Monaco (bottom), sea to the right -->
          <svg class="coast__svg coast__svg--v" viewBox="0 0 240 480" aria-hidden="true">
            <defs>
              <linearGradient id="coast-line-v" gradientUnits="userSpaceOnUse" x1="0" y1="24" x2="0" y2="456">
                <stop offset="0" stop-color="#a98a55"/><stop offset=".45" stop-color="#f1dcae"/><stop offset=".7" stop-color="#d4b47a"/><stop offset="1" stop-color="#e8cf9c"/>
              </linearGradient>
              <linearGradient id="coast-sea-v" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stop-color="#8fb3d6" stop-opacity=".16"/><stop offset="1" stop-color="#8fb3d6" stop-opacity="0"/>
              </linearGradient>
              <radialGradient id="coast-car-v">
                <stop offset="0" stop-color="#fff8e6"/><stop offset=".25" stop-color="#f1dcae" stop-opacity=".9"/><stop offset="1" stop-color="#d4b47a" stop-opacity="0"/>
              </radialGradient>
              <linearGradient id="coast-fadeg-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset=".14" stop-color="#fff"/><stop offset=".86" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
              <mask id="coast-fade-v" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#coast-fadeg-v)"/></mask>
              <filter id="coast-glow-v" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="5"/></filter>
            </defs>
            <path class="coast__sea" d="M110 0 L110 24 C 180 100, 50 160, 100 240 S 190 380, 120 456 L120 480 L240 480 L240 0 Z" fill="url(#coast-sea-v)" mask="url(#coast-fade-v)"/>
            <path class="coast__ghost" d="M110 24 C 180 100, 50 160, 100 240 S 190 380, 120 456"/>
            <path class="coast__glow" d="M110 24 C 180 100, 50 160, 100 240 S 190 380, 120 456" stroke="url(#coast-line-v)" filter="url(#coast-glow-v)"/>
            <path class="coast__path" d="M110 24 C 180 100, 50 160, 100 240 S 190 380, 120 456" stroke="url(#coast-line-v)"/>
            <circle class="coast__ring" cx="110" cy="24" r="6"/>
            <circle class="coast__ring" cx="100" cy="240" r="6"/>
            <circle class="coast__ring" cx="120" cy="456" r="8"/>
            <circle class="coast__pt" cx="110" cy="24" r="6"/>
            <circle class="coast__pt" cx="100" cy="240" r="6"/>
            <circle class="coast__pt coast__pt--end" cx="120" cy="456" r="8"/>
            <g class="coast__car"><circle r="16" fill="url(#coast-car-v)"/><circle r="2.4" fill="#fffaf0"/></g>
            <text class="coast__lbl" x="132" y="30">CANNES</text>
            <text class="coast__lbl" x="78" y="246" text-anchor="end">NICE</text>
            <text class="coast__lbl" x="144" y="462">MONACO</text>
            <text class="coast__lbl coast__lbl--gold" x="150" y="150">40 KM</text>
          </svg>
        </figure>
        <h2 class="coast__quote"><span><?= t('coast.line1') ?></span><br><em><?= t('coast.line2') ?></em></h2>
      </div>
    </section>

    <!-- ░░ 03 · Destinations (horizontal) ░░ -->
    <section class="dest" id="destinations">
      <div class="dest__pin">
        <div class="dest__head container">
          <p class="eyebrow mono"><span class="eyebrow__line"></span><?= t('dest.eyebrow') ?></p>
          <h2 class="h2"><?= t('dest.title') ?></h2>
          <div class="dest__progress"><span></span></div>
        </div>
        <div class="dest__track">
          <article class="dcard" data-cursor="view" data-cursor-label="<?= t('dest.cursor') ?>">
            <div class="dcard__img"><img src="<?= asset('assets/img/nice-castle-hill-1400.webp') ?>" srcset="<?= asset('assets/img/nice-castle-hill-800.webp') ?> 800w, <?= asset('assets/img/nice-castle-hill-1400.webp') ?> 1400w, <?= asset('assets/img/nice-castle-hill.webp') ?> 2000w" sizes="(max-width: 760px) 150vw, min(77vw, 1215px)" decoding="async" alt="<?= t('dest.nice_alt') ?>" loading="lazy"></div>
            <div class="dcard__body">
              <span class="mono dcard__n"><?= t('dest.nice_n') ?></span>
              <h3><?= t('dest.nice_title') ?></h3>
              <p><?= t('dest.nice_text') ?></p>
              <dl class="dcard__meta"><div><dt class="mono"><?= t('dest.from_nce') ?></dt><dd>12 min</dd></div><div><dt class="mono"><?= t('dest.fixed_fare') ?></dt><dd data-fare="nce:nice:business">€80</dd></div></dl>
              <a href="#reserve" class="dcard__link" data-route="nce:nice"><?= t('dest.reserve_route') ?> <span>→</span></a>
            </div>
          </article>
          <article class="dcard" data-cursor="view" data-cursor-label="<?= t('dest.cursor') ?>">
            <div class="dcard__img"><img src="<?= asset('assets/img/cannes-croisette-1400.webp') ?>" srcset="<?= asset('assets/img/cannes-croisette-800.webp') ?> 800w, <?= asset('assets/img/cannes-croisette-1400.webp') ?> 1400w, <?= asset('assets/img/cannes-croisette.webp') ?> 2000w" sizes="(max-width: 760px) 150vw, min(77vw, 1215px)" decoding="async" alt="<?= t('dest.cannes_alt') ?>" loading="lazy"></div>
            <div class="dcard__body">
              <span class="mono dcard__n"><?= t('dest.cannes_n') ?></span>
              <h3><?= t('dest.cannes_title') ?></h3>
              <p><?= t('dest.cannes_text') ?></p>
              <dl class="dcard__meta"><div><dt class="mono"><?= t('dest.from_nce') ?></dt><dd>35 min</dd></div><div><dt class="mono"><?= t('dest.fixed_fare') ?></dt><dd data-fare="nce:cannes:business">€120</dd></div></dl>
              <a href="#reserve" class="dcard__link" data-route="nce:cannes"><?= t('dest.reserve_route') ?> <span>→</span></a>
            </div>
          </article>
          <article class="dcard" data-cursor="view" data-cursor-label="<?= t('dest.cursor') ?>">
            <div class="dcard__img"><img src="<?= asset('assets/img/monaco-la-turbie-1400.webp') ?>" srcset="<?= asset('assets/img/monaco-la-turbie-800.webp') ?> 800w, <?= asset('assets/img/monaco-la-turbie-1400.webp') ?> 1400w, <?= asset('assets/img/monaco-la-turbie.webp') ?> 2000w" sizes="(max-width: 760px) 150vw, min(77vw, 1215px)" decoding="async" alt="<?= t('dest.monaco_alt') ?>" loading="lazy"></div>
            <div class="dcard__body">
              <span class="mono dcard__n"><?= t('dest.monaco_n') ?></span>
              <h3><?= t('dest.monaco_title') ?></h3>
              <p><?= t('dest.monaco_text') ?></p>
              <dl class="dcard__meta"><div><dt class="mono"><?= t('dest.from_nce') ?></dt><dd>28 min</dd></div><div><dt class="mono"><?= t('dest.fixed_fare') ?></dt><dd data-fare="nce:monaco:business">€120</dd></div></dl>
              <a href="#reserve" class="dcard__link" data-route="nce:monaco"><?= t('dest.reserve_route') ?> <span>→</span></a>
            </div>
          </article>
          <article class="dcard" data-cursor="view" data-cursor-label="<?= t('dest.cursor') ?>">
            <div class="dcard__img"><img src="<?= asset('assets/img/cannes-suquet-1400.webp') ?>" srcset="<?= asset('assets/img/cannes-suquet-800.webp') ?> 800w, <?= asset('assets/img/cannes-suquet-1400.webp') ?> 1400w, <?= asset('assets/img/cannes-suquet.webp') ?> 2000w" sizes="(max-width: 760px) 150vw, min(77vw, 1215px)" decoding="async" alt="<?= t('dest.further_alt') ?>" loading="lazy"></div>
            <div class="dcard__body">
              <span class="mono dcard__n"><?= t('dest.further_n') ?></span>
              <h3><?= t('dest.further_title') ?></h3>
              <p><?= t('dest.further_text') ?></p>
              <dl class="dcard__meta"><div><dt class="mono"><?= t('dest.from_nce') ?></dt><dd>1 h 40</dd></div><div><dt class="mono"><?= t('dest.fixed_fare') ?></dt><dd data-fare="nce:sttropez:business">€385</dd></div></dl>
              <a href="#reserve" class="dcard__link" data-route="nce:sttropez"><?= t('dest.reserve_route') ?> <span>→</span></a>
            </div>
          </article>
          <div class="dcard dcard--end">
            <p class="h3"><?= t('dest.else') ?></p>
            <a href="#reserve" class="btn btn--ghost magnetic" data-cursor="hover"><span><?= t('dest.quote') ?></span></a>
          </div>
        </div>
      </div>
    </section>

    <!-- ░░ 04 · Fleet ░░ -->
    <section class="fleet section" id="fleet">
      <div class="container">
        <div class="section-head">
          <p class="eyebrow mono"><span class="eyebrow__line"></span><?= t('fleet.eyebrow') ?></p>
          <h2 class="h2"><?= t('fleet.title') ?></h2>
          <p class="section-head__lede"><?= t('fleet.lede') ?></p>
        </div>

        <div class="fleet__list">
          <article class="fcar" data-class="business" data-cursor="hover">
            <div class="fcar__n mono">01</div>
            <div class="fcar__name"><h3>Business</h3><p class="mono muted"><?= t('fleet.business_model') ?></p></div>
            <svg class="fcar__svg" viewBox="0 0 400 120" aria-hidden="true"><path class="draw" d="M382 92 L327 92 A22 22 0 0 0 283 92 L117 92 A22 22 0 0 0 73 92 L24 92 Q16 92 16 84 L17 74 Q18 64 32 61 L96 55 Q140 30 188 28 L240 28 Q276 30 304 52 L364 59 Q382 62 384 76 L384 88 Q384 92 382 92 Z M128 54 Q156 38 188 36 L212 36 L212 54 Z M220 36 L238 36 Q266 38 290 54 L220 54 Z"/><circle class="draw" cx="95" cy="92" r="17"/><circle class="draw" cx="305" cy="92" r="17"/></svg>
            <ul class="fcar__specs mono"><li><b>3</b> <?= t('fleet.guests') ?></li><li><b>3</b> <?= t('fleet.bags') ?></li><li><?= t('fleet.from') ?> <b data-class-from="business">€80</b></li></ul>
          </article>
          <article class="fcar" data-class="first" data-cursor="hover">
            <div class="fcar__n mono">02</div>
            <div class="fcar__name"><h3>First</h3><p class="mono muted"><?= t('fleet.first_model') ?></p></div>
            <svg class="fcar__svg" viewBox="0 0 400 120" aria-hidden="true"><path class="draw" d="M386 92 L333 92 A22 22 0 0 0 289 92 L113 92 A22 22 0 0 0 69 92 L20 92 Q12 92 12 84 L13 74 Q14 64 28 61 L92 54 Q136 27 190 25 L246 25 Q286 27 314 51 L368 58 Q386 61 388 76 L388 88 Q388 92 386 92 Z M122 53 Q154 35 190 33 L216 33 L216 53 Z M224 33 L244 33 Q276 35 300 53 L224 53 Z"/><circle class="draw" cx="91" cy="92" r="17"/><circle class="draw" cx="311" cy="92" r="17"/></svg>
            <ul class="fcar__specs mono"><li><b>3</b> <?= t('fleet.guests') ?></li><li><b>3</b> <?= t('fleet.bags') ?></li><li><?= t('fleet.from') ?> <b data-class-from="first">€120</b></li></ul>
          </article>
          <article class="fcar" data-class="van" data-cursor="hover">
            <div class="fcar__n mono">03</div>
            <div class="fcar__name"><h3>Van Privé</h3><p class="mono muted"><?= t('fleet.van_model') ?></p></div>
            <svg class="fcar__svg" viewBox="0 0 400 120" aria-hidden="true"><path class="draw" d="M380 92 L331 92 A22 22 0 0 0 287 92 L117 92 A22 22 0 0 0 73 92 L22 92 Q16 92 16 86 L16 62 Q16 50 30 46 L64 34 Q78 18 104 16 L366 16 Q382 16 382 30 L382 88 Q382 92 380 92 Z M76 44 Q88 26 106 24 L150 24 L150 44 Z M160 24 L230 24 L230 44 L160 44 Z M240 24 L310 24 L310 44 L240 44 Z M320 24 L370 24 L370 44 L320 44 Z"/><circle class="draw" cx="95" cy="92" r="17"/><circle class="draw" cx="309" cy="92" r="17"/></svg>
            <ul class="fcar__specs mono"><li><b>7</b> <?= t('fleet.guests') ?></li><li><b>7</b> <?= t('fleet.bags') ?></li><li><?= t('fleet.from') ?> <b data-class-from="van">€100</b></li></ul>
          </article>
          <article class="fcar" data-class="gt" data-cursor="hover">
            <div class="fcar__n mono">04</div>
            <div class="fcar__name"><h3>Grand Tourisme</h3><p class="mono muted"><?= t('fleet.gt_model') ?></p></div>
            <svg class="fcar__svg" viewBox="0 0 400 120" aria-hidden="true"><path class="draw" d="M384 92 L335 92 A22 22 0 0 0 291 92 L111 92 A22 22 0 0 0 67 92 L22 92 Q12 92 12 84 Q12 74 26 70 L96 62 Q150 36 206 34 Q252 34 290 54 L362 64 Q386 68 388 82 L388 88 Q388 92 384 92 Z M140 60 Q172 42 206 41 Q234 41 256 54 L240 60 Z"/><circle class="draw" cx="89" cy="92" r="17"/><circle class="draw" cx="313" cy="92" r="17"/></svg>
            <ul class="fcar__specs mono"><li><b>1</b> <?= t('fleet.guest') ?></li><li><b>1</b> <?= t('fleet.bag') ?></li><li><?= t('fleet.from') ?> <b data-class-from="gt">€490</b></li></ul>
          </article>
        </div>
      </div>
    </section>

    <!-- ░░ 05 · Grand Tourisme — 3D showcase (stage visible) ░░ -->
    <section class="gt" id="grand-tourisme" data-stage="gt">
      <div class="gt__pin">
        <div class="gt__copy">
          <p class="eyebrow mono"><span class="eyebrow__line"></span>Signature · Grand Tourisme</p>
          <h2 class="h2"><?= t('gt.title') ?></h2>
          <p class="gt__lede"><?= t('gt.lede') ?></p>
          <a href="#reserve" class="btn btn--gold magnetic" data-cursor="hover" data-pick-class="gt"><span><?= t('gt.cta') ?></span></a>
        </div>
        <div class="gt__specs mono" aria-label="<?= t('gt.specs') ?>">
          <div><span><?= t('gt.engine') ?></span><b>6.0 L V12</b></div>
          <div><span>0–100</span><b>4.3 s</b></div>
          <div><span><?= t('gt.hourly') ?></span><b data-class-hourly="gt">€290</b></div>
        </div>
        <div class="gt__hint mono" aria-hidden="true"><span class="gt__hint-ico"></span><?= t('gt.drag') ?></div>
      </div>
    </section>

    <!-- ░░ 06 · After dark — video reveal ░░ -->
    <section class="night" id="after-dark">
      <div class="night__pin">
        <div class="night__frame">
          <video class="night__video" src="<?= asset('assets/video/monaco-casino-night.mp4') ?>" poster="<?= asset('assets/img/monaco-casino-night.webp') ?>"
                 data-src-phone="<?= asset('assets/video/monaco-casino-night-m.mp4') ?>" data-poster-phone="<?= asset('assets/img/monaco-casino-night-m.webp') ?>"
                 muted loop playsinline preload="none"></video>
          <div class="night__shade"></div>
        </div>
        <div class="night__copy">
          <p class="eyebrow mono"><span class="eyebrow__line"></span><?= t('night.eyebrow') ?></p>
          <h2 class="night__title"><span><?= t('night.a') ?></span> <em><?= t('night.em') ?></em><span><?= t('night.b') ?></span></h2>
        </div>
      </div>
    </section>

    <!-- ░░ 07 · Services ░░ -->
    <section class="services section" id="services">
      <div class="container">
        <div class="section-head section-head--row">
          <div>
            <p class="eyebrow mono"><span class="eyebrow__line"></span><?= t('services.eyebrow') ?></p>
            <h2 class="h2"><?= t('services.title') ?></h2>
          </div>
          <p class="section-head__lede"><?= t('services.lede') ?></p>
        </div>

        <div class="svc-grid">
          <article class="svc" data-cursor="hover">
            <div class="svc__ico"><svg viewBox="0 0 48 48"><path d="M6 30l36-12M14 27l-6-9 4-1 9 6M24 24l4 14 4-1-1-15"/></svg></div>
            <h3><?= t('services.airport') ?></h3>
            <p><?= t('services.airport_text') ?></p>
            <span class="mono svc__k">NCE · CEQ</span>
          </article>
          <article class="svc" data-cursor="hover">
            <div class="svc__ico"><svg viewBox="0 0 48 48"><path d="M8 34h32M12 34l3-10h18l3 10M18 24l2-8h8l2 8M24 8v8"/></svg></div>
            <h3><?= t('services.yachts') ?></h3>
            <p><?= t('services.yachts_text') ?></p>
            <span class="mono svc__k">Port Hercule · Fontvieille</span>
          </article>
          <article class="svc" data-cursor="hover">
            <div class="svc__ico"><svg viewBox="0 0 48 48"><path d="M10 40V14l14-6 14 6v26M18 40V26h12v14M10 20h28"/></svg></div>
            <h3><?= t('services.events') ?></h3>
            <p><?= t('services.events_text') ?></p>
            <span class="mono svc__k">Cannes · Monaco</span>
          </article>
          <article class="svc" data-cursor="hover">
            <div class="svc__ico"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="16"/><path d="M24 14v10l7 5"/></svg></div>
            <h3><?= t('services.hourly') ?></h3>
            <p><?= t('services.hourly_text') ?></p>
            <span class="mono svc__k"><?= t('services.hourly_k', ['price_html' => '<b data-class-hourly="business">€85</b>']) ?></span>
          </article>
          <article class="svc" data-cursor="hover">
            <div class="svc__ico"><svg viewBox="0 0 48 48"><path d="M6 36c8-2 12-10 18-10s10 8 18 10M10 26l6-10 6 6 6-12 10 16"/></svg></div>
            <h3><?= t('services.excursions') ?></h3>
            <p><?= t('services.excursions_text') ?></p>
            <span class="mono svc__k"><?= t('services.excursions_k') ?></span>
          </article>
          <article class="svc" data-cursor="hover">
            <div class="svc__ico"><svg viewBox="0 0 48 48"><path d="M24 6l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z"/></svg></div>
            <h3><?= t('services.galas') ?></h3>
            <p><?= t('services.galas_text') ?></p>
            <span class="mono svc__k"><?= t('services.galas_k') ?></span>
          </article>
        </div>
      </div>
    </section>

    <!-- ░░ 08 · Numbers ░░ -->
    <section class="numbers">
      <div class="container numbers__grid">
        <div class="num"><span class="num__v"><span data-count="24">0</span>/7</span><span class="mono"><?= t('numbers.concierge') ?></span></div>
        <div class="num"><span class="num__v"><span data-count="60">0</span>′</span><span class="mono"><?= t('numbers.waiting') ?></span></div>
        <div class="num"><span class="num__v"><span data-count="<?= (int) site('languages_spoken') ?>">0</span></span><span class="mono"><?= t('numbers.languages') ?></span></div>
        <div class="num"><span class="num__v"><span data-count="0">0</span>€</span><span class="mono"><?= t('numbers.surprises') ?></span></div>
      </div>
    </section>

    <!-- ░░ 09 · Reserve ░░ -->
    <section class="reserve section" id="reserve">
      <div class="reserve__bg"><img src="<?= asset('assets/img/monaco-night-2-1400.webp') ?>" srcset="<?= asset('assets/img/monaco-night-2-800.webp') ?> 800w, <?= asset('assets/img/monaco-night-2-1400.webp') ?> 1400w, <?= asset('assets/img/monaco-night-2.webp') ?> 2000w" sizes="100vw" decoding="async" alt="" loading="lazy"></div>
      <div class="container reserve__wrap">
        <div class="reserve__intro">
          <p class="eyebrow mono"><span class="eyebrow__line"></span><?= t('reserve.eyebrow') ?></p>
          <h2 class="h2"><?= t('reserve.title') ?></h2>
          <p class="section-head__lede"><?= t('reserve.lede') ?></p>
          <ul class="reserve__assure mono">
            <li><?= t('reserve.assure1') ?></li>
            <li><?= t('reserve.assure2') ?></li>
            <li><?= t('reserve.assure3') ?></li>
          </ul>
        </div>

        <form class="book glass" id="book" novalidate>
          <ol class="book__steps mono" aria-hidden="true">
            <li class="is-active"><?= t('reserve.step_route') ?></li><li><?= t('reserve.step_when') ?></li><li><?= t('reserve.step_car') ?></li><li><?= t('reserve.step_you') ?></li>
          </ol>

          <div class="book__viewport">
            <!-- Step 1 — Route -->
            <fieldset class="book__step is-active" data-step="1">
              <legend class="sr-only"><?= t('reserve.step_route') ?></legend>
              <div class="seg" role="tablist" aria-label="<?= t('reserve.service_type') ?>">
                <button type="button" class="seg__btn is-active" data-mode="transfer" role="tab" aria-selected="true"><?= t('reserve.transfer') ?></button>
                <button type="button" class="seg__btn" data-mode="hourly" role="tab" aria-selected="false"><?= t('reserve.by_hour') ?></button>
                <span class="seg__thumb"></span>
              </div>
              <div class="field">
                <label for="b-from"><?= t('reserve.pickup') ?></label>
                <div class="select"><select id="b-from" name="from" required></select></div>
              </div>
              <button type="button" class="swap" aria-label="<?= t('reserve.swap') ?>" data-cursor="hover"><svg viewBox="0 0 24 24"><path d="M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3"/></svg></button>
              <div class="field" data-only="transfer">
                <label for="b-to"><?= t('reserve.destination') ?></label>
                <div class="select"><select id="b-to" name="to" required></select></div>
              </div>
              <div class="field" data-only="hourly" hidden>
                <label for="b-hours"><?= t('reserve.duration') ?></label>
                <div class="range"><input type="range" id="b-hours" name="hours" min="3" max="12" step="1" value="4"><output for="b-hours"><?= t('reserve.hours_html') ?></output></div>
              </div>
              <div class="book__route-meta mono"><span data-out="distance">—</span><span data-out="duration">—</span></div>
            </fieldset>

            <!-- Step 2 — When -->
            <fieldset class="book__step" data-step="2">
              <legend class="sr-only"><?= t('reserve.legend_when') ?></legend>
              <div class="grid-2">
                <div class="field"><label for="b-date"><?= t('reserve.date') ?></label><input type="date" id="b-date" name="date" required></div>
                <div class="field"><label for="b-time"><?= t('reserve.time') ?></label><div class="select"><select id="b-time" name="time" required></select></div></div>
              </div>
              <div class="grid-2">
                <div class="field"><label><?= t('reserve.guests') ?></label><div class="stepper" data-stepper="pax"><button type="button" aria-label="<?= t('reserve.fewer_guests') ?>">−</button><input type="number" name="pax" value="2" min="1" max="7" readonly><button type="button" aria-label="<?= t('reserve.more_guests') ?>">+</button></div></div>
                <div class="field"><label><?= t('reserve.bags') ?></label><div class="stepper" data-stepper="bags"><button type="button" aria-label="<?= t('reserve.fewer_bags') ?>">−</button><input type="number" name="bags" value="2" min="0" max="7" readonly><button type="button" aria-label="<?= t('reserve.more_bags') ?>">+</button></div></div>
              </div>
              <div class="field"><label for="b-flight"><?= t('reserve.flight') ?></label><input type="text" id="b-flight" name="flight" placeholder="<?= t('reserve.flight_ph') ?>" autocomplete="off"></div>
              <p class="book__note mono" data-out="night" hidden><?= t('reserve.night') ?></p>
            </fieldset>

            <!-- Step 3 — Car -->
            <fieldset class="book__step" data-step="3">
              <legend class="sr-only"><?= t('reserve.legend_car') ?></legend>
              <div class="cars" data-out="cars"></div>
              <div class="extras" data-out="extras"></div>
            </fieldset>

            <!-- Step 4 — You -->
            <fieldset class="book__step" data-step="4">
              <legend class="sr-only"><?= t('reserve.legend_you') ?></legend>
              <div class="field"><label for="b-name"><?= t('reserve.name') ?></label><input type="text" id="b-name" name="name" autocomplete="name" required></div>
              <div class="grid-2">
                <div class="field"><label for="b-phone"><?= t('reserve.mobile') ?></label><input type="tel" id="b-phone" name="phone" autocomplete="tel" placeholder="+33 …" required></div>
                <div class="field"><label for="b-email"><?= t('reserve.email') ?></label><input type="email" id="b-email" name="email" autocomplete="email" required></div>
              </div>
              <div class="field"><label for="b-notes"><?= t('reserve.notes') ?></label><textarea id="b-notes" name="notes" rows="2" placeholder="<?= t('reserve.notes_ph') ?>"></textarea></div>
              <input type="text" name="company_website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
              <div class="book__turnstile" data-turnstile></div>
              <label class="check"><input type="checkbox" name="terms" required><span></span><span class="check__text"><?= t('reserve.terms_html', ['terms' => route('terms'), 'privacy' => route('privacy')]) ?></span></label>
            </fieldset>

            <!-- Done -->
            <div class="book__step book__done" data-step="5" aria-live="polite">
              <div class="done__seal"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="36"/><path d="M26 41l9 9 19-20"/></svg></div>
              <p class="mono muted"><?= t('reserve.received') ?></p>
              <h3 class="done__ref" data-out="ref">NA-000000</h3>
              <p class="done__text" data-out="doneText"><?= t('reserve.done_text') ?></p>
              <a class="btn btn--ghost" data-out="whatsapp" href="#" target="_blank" rel="noopener" hidden><span><?= t('reserve.whatsapp') ?></span></a>
              <button type="button" class="btn btn--ghost" data-action="new"><span><?= t('reserve.new') ?></span></button>
            </div>
          </div>

          <div class="book__bar">
            <div class="book__total">
              <span class="mono muted" data-out="summary">NCE Airport → Monte-Carlo</span>
              <span class="book__price" data-out="price">€120</span>
            </div>
            <div class="book__nav">
              <button type="button" class="btn btn--ghost btn--sm" data-action="back" hidden><span><?= t('reserve.back') ?></span></button>
              <button type="button" class="btn btn--gold" data-action="next" data-cursor="hover"><span><?= t('reserve.continue') ?></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>
            </div>
          </div>
          <p class="book__err mono" role="alert"></p>
        </form>
      </div>
    </section>

    <!-- ░░ 10 · Voices (only shown when config/site.php show_reviews is true) ░░ -->
<?php if (site('show_reviews')): $voices = tr('voices.items'); ?>
    <section class="voices section">
      <div class="container">
        <p class="eyebrow mono"><span class="eyebrow__line"></span><?= t('voices.eyebrow') ?></p>
        <div class="voices__slider">
<?php foreach ($voices as $i => $v): ?>
          <blockquote class="voice<?= $i === 0 ? ' is-active' : '' ?>">
            <p><?= $v['text'] ?></p>
            <footer class="mono"><?= $v['by'] ?></footer>
          </blockquote>
<?php endforeach; ?>
        </div>
        <div class="voices__nav">
          <button type="button" class="voices__btn" data-voice="prev" aria-label="<?= t('voices.prev') ?>" data-cursor="hover">←</button>
          <span class="mono voices__count"><b>01</b> / <?= sprintf('%02d', count($voices)) ?></span>
          <button type="button" class="voices__btn" data-voice="next" aria-label="<?= t('voices.next') ?>" data-cursor="hover">→</button>
        </div>
      </div>
    </section>
<?php endif; ?>

    <!-- ░░ 11 · Final ░░ -->
    <section class="final" id="final">
      <video class="final__video" src="<?= asset('assets/video/yacht-dusk.mp4') ?>" poster="<?= asset('assets/img/yacht-dusk.webp') ?>"
             data-src-phone="<?= asset('assets/video/yacht-dusk-m.mp4') ?>" data-poster-phone="<?= asset('assets/img/yacht-dusk-m.webp') ?>" muted loop playsinline preload="none"></video>
      <div class="final__shade"></div>
      <div class="final__copy container">
        <p class="eyebrow mono"><span class="eyebrow__line"></span><?= t('final.eyebrow') ?></p>
        <h2 class="final__title"><?= t('final.title') ?></h2>
        <div class="final__ctas">
          <a href="#reserve" class="btn btn--gold magnetic" data-cursor="hover"><span><?= t('final.cta') ?></span></a>
          <a href="tel:<?= e(site('contact.phone_e164')) ?>" class="btn btn--ghost magnetic" data-cursor="hover"><span><?= e(site('contact.phone')) ?></span></a>
        </div>
      </div>
    </section>

  </main>

  <!-- ░░ Mobile booking bar (phones only) ░░ -->
  <div class="mbar" aria-label="<?= t('mbar.aria') ?>">
    <a href="#reserve" class="btn btn--gold mbar__book"><span><?= t('nav.book') ?></span></a>
    <a href="tel:<?= e(site('contact.phone_e164')) ?>" class="btn btn--ghost mbar__call" aria-label="<?= t('mbar.call') ?>"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg></a>
  </div>

  <!-- ░░ Footer ░░ -->
<?php require __DIR__ . '/partials/footer.php'; ?>
  </div>

  <noscript><style>.loader{display:none}body.is-loading{overflow:auto}</style></noscript>

  <script src="<?= asset('js/vendor/gsap.min.js') ?>"></script>
  <script src="<?= asset('js/vendor/ScrollTrigger.min.js') ?>"></script>
  <script src="<?= asset('js/vendor/lenis.min.js') ?>"></script>
  <script type="module" src="<?= asset('js/main.js') ?>"></script>
</body>
</html>
