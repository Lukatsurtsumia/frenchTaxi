<?php /** Links to the same page in the other language(s). Expects $page. */ ?>
<nav class="langs mono" aria-label="<?= t('nav.language') ?>">
<?php foreach (LANGS as $l): ?>
  <a href="<?= e(route($page, $l)) ?>" hreflang="<?= $l ?>" lang="<?= $l ?>"<?= $l === lang() ? ' aria-current="true"' : '' ?> data-cursor="hover"><?= strtoupper($l) ?></a>
<?php endforeach; ?>
</nav>
