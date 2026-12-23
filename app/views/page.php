<?php
/**
 * Simple text page: legal notice, privacy policy, booking terms and the 404 page.
 * Expects $page (route name or null for 404), $heading, $bodyHtml.
 */
$canonicalPage = $page ?? 'home';
$anchorBase = route('home');   // not based on $page: the 404 page counts as 'home' there
?>
<!doctype html>
<html lang="<?= lang() ?>">
<head>
<?php $page = $canonicalPage; require __DIR__ . '/partials/meta.php'; ?>
</head>
<body class="page-text">
<?php require __DIR__ . '/partials/demo-badge.php'; ?>
  <header class="header header--plain">
    <a href="<?= e(route('home')) ?>" class="brand" aria-label="<?= t('nav.home') ?>">
      <span class="brand__word"><?= brand_html() ?></span>
      <span class="brand__sub mono">Chauffeur Privé</span>
    </a>
    <div class="header__right">
      <?php require __DIR__ . '/partials/lang-switch.php'; ?>
      <a href="<?= e(route('home')) ?>#reserve" class="btn btn--gold btn--sm"><span><?= t('nav.book') ?></span></a>
    </div>
  </header>

  <main id="top" class="prose container">
    <h1 class="h2"><?= $heading ?></h1>
<?php if (!empty($updated)): ?>
    <p class="mono muted"><?= t('legal.updated', ['date' => $updated]) ?></p>
<?php endif; ?>
    <?= $bodyHtml ?>
<?php if ($canonicalPage === 'legal'): require __DIR__ . '/partials/photo-credits.php'; endif; ?>
  </main>

<?php require __DIR__ . '/partials/footer.php'; ?>
</body>
</html>
