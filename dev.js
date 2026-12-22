/**
 * Live dev server:  npm run dev  →  http://localhost:3000
 *
 * PHP built-in server (API + pages) on 127.0.0.1:8091, fronted by BrowserSync:
 *  - CSS edits are injected instantly (no refresh)
 *  - HTML / JS / PHP / pricing.json edits reload the page automatically
 *
 * PHP binary: $PHP env var → "php" on PATH → C:\xampp\php\php.exe
 */
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const browserSync = require('browser-sync').create();

const PHP_PORT = 8091;
const PORT = 3000;
const root = __dirname;

function findPhp() {
  const candidates = [process.env.PHP, 'php', 'C:\\xampp\\php\\php.exe'].filter(Boolean);
  for (const bin of candidates) {
    if (bin.includes('\\') && !fs.existsSync(bin)) continue;
    if (spawnSync(bin, ['-v'], { stdio: 'ignore' }).status === 0) return bin;
  }
  console.error('PHP not found. Install PHP 8.1+ or set PHP=/path/to/php');
  process.exit(1);
}

const php = spawn(findPhp(), ['-S', `127.0.0.1:${PHP_PORT}`, '-t', 'public', 'public/index.php'], {
  cwd: root,
  stdio: ['ignore', 'ignore', 'pipe'],
});
php.stderr.on('data', (d) => {
  // php -S logs every request to stderr; only surface real problems
  const s = d.toString();
  if (/(Fatal|Parse error|Warning|Failed to listen)/i.test(s)) process.stderr.write(s);
});
php.on('exit', (code) => { if (code) { console.error(`PHP server exited (${code})`); process.exit(code); } });

const stop = () => { php.kill(); browserSync.exit(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

browserSync.init({
  proxy: `http://127.0.0.1:${PHP_PORT}`,
  port: PORT,
  ui: false,
  open: true,
  notify: false,
  ghostMode: false,
  logPrefix: 'Noir Azur',
  files: [
    path.join(root, 'public/**/*.css'),                         // injected, no reload
    path.join(root, 'public/**/*.{html,js,php}'),               // full reload
    path.join(root, 'config/*.json'),                           // prices → reload
    '!' + path.join(root, 'public/js/vendor/**'),
  ],
  watchOptions: { ignoreInitial: true, awaitWriteFinish: { stabilityThreshold: 120 } },
});
