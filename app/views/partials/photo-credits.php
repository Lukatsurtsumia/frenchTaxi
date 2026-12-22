<?php
/** Photo and 3D model credits required by the Creative Commons licences (data in config/credits.php). */
const CC_LICENCES = [
    'CC BY-SA 4.0' => 'https://creativecommons.org/licenses/by-sa/4.0/',
    'CC BY-SA 3.0' => 'https://creativecommons.org/licenses/by-sa/3.0/',
    'CC BY 4.0'    => 'https://creativecommons.org/licenses/by/4.0/',
    'CC BY 2.0'    => 'https://creativecommons.org/licenses/by/2.0/',
];
$credits = require APP_ROOT . '/config/credits.php';
?>
    <h2><?= t('credits.title') ?></h2>
    <p><?= t('credits.intro') ?></p>
    <ul class="credits-list">
<?php foreach ($credits as $c): ?>
      <li>“<?= e($c['title']) ?>”, <?= e($c['author']) ?> —
        <a href="<?= e(CC_LICENCES[$c['licence']] ?? '#') ?>" target="_blank" rel="noopener license"><?= e($c['licence']) ?></a> ·
        <a href="<?= e($c['source']) ?>" target="_blank" rel="noopener"><?= t('credits.source') ?></a></li>
<?php endforeach; ?>
    </ul>
