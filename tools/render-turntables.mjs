/* Renders the turning cars shown on phones, from the same 3D models and lighting as the desktop stage.
   Phones play these pictures instead of running three.js (see public/js/turntable.js). Run it again
   whenever a car, its materials or the studio lights change:

     php -S localhost:8000 -t public public/index.php
     node tools/render-turntables.mjs            # needs Playwright (Chromium) and ffmpeg

   Writes public/assets/turntable/<car>/00.webp … */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE ?? 'http://localhost:8000/';
const OUT = new URL('../public/assets/turntable/', import.meta.url).pathname;
const W = 1080, H = 660;   // about 2.8 × a phone's width, drawn at twice that and scaled down for clean edges

// az: camera angle around the car (rad), h: camera height (m), from the first picture to the last
const CARS = {
  hero: { frames: 14, az: [2.4, 1.55], h: [1.35, 1.0] },
  van:  { frames: 24, az: [2.7, 1.3], h: [1.5, 1.05] },
};
const VIEW = { r: 9.4, fov: 19.9, lift: 0.045 };

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
await page.goto(BASE);
await page.evaluate(async () => {
  const { createStage } = await import('./js/scene.js');
  window.stage = await createStage(document.createElement('canvas'));
});

const tmp = mkdtempSync(join(tmpdir(), 'turntable-'));
const only = process.argv[2];
for (const [car, { frames, az, h }] of Object.entries(CARS)) {
  if (only && only !== car) continue;
  rmSync(join(OUT, car), { recursive: true, force: true });
  mkdirSync(join(OUT, car), { recursive: true });
  for (let i = 0; i < frames; i++) {
    const t = i / (frames - 1), mix = ([a, b]) => a + (b - a) * t;
    const png = await page.evaluate(([c, o]) => window.stage.renderStill(c, o), [car, { ...VIEW, az: mix(az), h: mix(h), width: W * 2, height: H * 2 }]);
    const name = String(i).padStart(2, '0'), file = join(tmp, `${car}-${name}.png`);
    writeFileSync(file, Buffer.from(png.split(',')[1], 'base64'));
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-vf', `scale=${W}:${H}:flags=lanczos`, '-c:v', 'libwebp', '-quality', '80', '-compression_level', '6', join(OUT, car, `${name}.webp`)]);
  }
}
rmSync(tmp, { recursive: true });
await browser.close();
