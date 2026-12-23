<?php
/** Site footer. Expects $page. Pages other than home set $anchorBase, so the section links lead back to the home page. */
$h = $anchorBase ?? '';
?>
  <footer class="footer">
    <div class="container">
      <div class="footer__grid">
        <div>
          <p class="mono muted"><?= t('footer.concierge') ?></p>
          <a href="tel:<?= e(site('contact.phone_e164')) ?>"><?= e(site('contact.phone')) ?></a>
          <a href="mailto:<?= e(site('contact.email')) ?>"><?= e(site('contact.email')) ?></a>
        </div>
        <div>
          <p class="mono muted"><?= t('footer.bases') ?></p>
          <span>Nice — Aéroport Côte d'Azur</span>
          <span>Cannes — La Croisette</span>
          <span>Monaco — Port Hercule</span>
        </div>
        <div>
          <p class="mono muted"><?= t('footer.explore') ?></p>
          <a href="<?= $h ?>#destinations"><?= t('nav.destinations') ?></a>
          <a href="<?= $h ?>#fleet"><?= t('nav.fleet') ?></a>
          <a href="<?= $h ?>#services"><?= t('nav.services') ?></a>
          <a href="<?= $h ?>#reserve"><?= t('nav.reserve') ?></a>
        </div>
        <div>
          <p class="mono muted"><?= t('footer.legal') ?></p>
          <a href="<?= e(route('legal')) ?>"><?= t('footer.legal_notice') ?></a>
          <a href="<?= e(route('privacy')) ?>"><?= t('footer.privacy') ?></a>
          <a href="<?= e(route('terms')) ?>"><?= t('footer.terms') ?></a>
        </div>
      </div>
      <div class="footer__word" aria-hidden="true"><?= brand_html() ?></div>
      <div class="footer__base mono muted">
        <span>© <span data-year><?= date('Y') ?></span> <?= e(site('brand')) ?> — <?= t('footer.rights') ?></span>
        <?php require __DIR__ . '/lang-switch.php'; ?>
        <a href="#top" data-cursor="hover"><?= t('footer.back_top') ?></a>
      </div>
    </div>
  </footer>
