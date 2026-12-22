<?php
/** Serves the fare table to the browser. Source of truth lives outside the web root. */
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: public, max-age=300');
readfile(dirname(__DIR__, 2) . '/config/pricing.json');
