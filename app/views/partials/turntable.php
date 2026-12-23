<?php
/**
 * A turning car for phones (≤ 760 px), hidden on larger screens where the WebGL stage runs.
 * Expects $car: a folder in public/assets/turntable/. Driven by js/turntable.js.
 * loading="lazy" on a hidden image means larger screens never download it.
 */
$first = "assets/turntable/$car/00.webp";
?>
<div class="turntable" aria-hidden="true" data-frames="<?= count(glob(APP_ROOT . "/public/assets/turntable/$car/*.webp")) ?>" data-src="<?= str_replace('00.webp', '{n}.webp', asset($first)) ?>">
  <div class="turntable__car">
    <img src="<?= asset($first) ?>" width="1080" height="660" alt="" loading="lazy" decoding="async">
    <canvas width="1080" height="660"></canvas>
  </div>
</div>
