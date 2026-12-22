<?php /** "Demo version" badge, shown while config 'demo' is true. */ ?>
<?php if (site('demo') && site('demo_badge')): ?>
  <div class="demo-badge" role="note">
    <span class="demo-badge__dot" aria-hidden="true"></span>
    <strong><?= t('demo.badge') ?></strong><span class="demo-badge__note"> · <?= t('demo.note') ?></span>
  </div>
<?php endif; ?>
