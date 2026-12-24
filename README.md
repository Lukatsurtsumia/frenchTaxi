# French Taxi — Private Chauffeur · Nice · Cannes · Monaco

A luxury chauffeur website for the Côte d'Azur. It has a real-time 3D car stage, cinematic scroll choreography and a 4-step booking flow with fixed fares that the server re-prices.

## Requirements

- PHP 8.1+ (8.4 in Docker). No Composer packages, no build step.
- Optional: Node 18+ for `npm run dev` (live reload), Docker for the Apache image.

## Run it

```bash
cd "private taxi service"
php -S localhost:8000 -t public public/index.php
# English: http://localhost:8000/   French: http://localhost:8000/fr/
```

Or with Docker (PHP 8.4 + Apache, port 8090):

```bash
docker compose up -d --build      # http://localhost:8090
docker compose down               # stop (bookings are kept in the "bookings" volume)
```

Only `public/` is web-facing. `config/` (fares) and `storage/` (bookings) live outside the web root, as in Laravel.

## Tests

```bash
bash tests/smoke.sh   # PHP lint, EN/FR key parity, every page in both languages, one booking
```

The same script runs on GitHub Actions for every push (`.github/workflows/ci.yml`).

## Configuration and secrets

`config/site.php` is committed with placeholders. For real values, copy `config/site.local.example.php` to `config/site.local.php`: it is git-ignored and overrides `site.php` key by key, so your addresses and company details never end up in the repository. Bookings in `storage/` are personal data and are git-ignored too.

## Structure

```
config/site.php           ← business details: phone, email, legal info, mail settings (placeholders)
config/site.local.php     ← your real values (git-ignored; start from site.local.example.php)
config/pricing.json       ← locations, vehicle classes, rates, extras (single source of truth, with "fr" names)
app/bootstrap.php         ← tiny kernel: site(), t(), route(), asset(), e()
app/views/home.php        ← the page (one template, both languages)
app/views/page.php        ← legal notice, privacy policy, booking terms, 404
app/views/partials/       ← <head> meta + hreflang, language switch, footer
lang/en.php, lang/fr.php  ← every visible string, incl. legal texts and booking emails
storage/                  ← bookings.jsonl + rate-limit state (not web-accessible, git-ignored)
tests/smoke.sh            ← end-to-end smoke test (also run by CI)
public/
  index.php               ← front controller: routes /, /fr/, /legal, /fr/mentions-legales…, sitemap.xml, robots.txt
  fonts/                  ← self-hosted web fonts (no Google Fonts request, GDPR-friendly)
  css/style.css           ← design tokens → components → sections → responsive
  js/main.js              ← Lenis smooth scroll + GSAP ScrollTrigger choreography, cursor, menu…
  js/scene.js             ← Three.js stage: car, HDR studio lighting, reflections, camera rig
  js/booking.js           ← reservation flow
  js/i18n.js              ← t(), url(), plural() for the browser (strings come from lang/*.php)
  js/pricing.js           ← fare engine (mirrored 1:1 in api/book.php)
  js/vendor/              ← three r171, GSAP 3, Lenis, Draco decoder (self-hosted, no CDN)
  api/book.php            ← validates, re-prices, rate-limits, stores, optional email
  api/pricing.php         ← serves config/pricing.json to the browser
  assets/                 ← photos (WebP), videos (MP4), 3D models (Draco, packed)
```

## What's in it

- **One persistent WebGL stage.** The Hyundai Tucson appears in the hero, then the Mercedes van in its own section, so the page reads as one continuous scene. Opaque sections pass over the stage like curtains. Rendering pauses when the stage isn't visible.
- **Studio lighting without HDR files.** Emissive softboxes are baked into a PMREM environment, which gives the crisp highlight lines on the paint. The floor has a mirrored-twin reflection, a gold turntable ring and drifting dust particles.
- **Interaction.** Drag to orbit, an instant fixed-fare quote in the hero that hands the route to the booking form, a sticky "Book" bar on phones, and a scroll-driven camera path (front ¾ → nose → side profile → rear ¾).
- **Phones.** The same live 3D cars. For the van section the canvas moves into the page next to the text, so the two always scroll as one, and a sideways swipe turns the van all the way round.
- **Adaptive quality.** If a device can't hold about 26 fps, the renderer steps its resolution down. Without WebGL the page falls back to a static photo.
- **Motion design.** A preloader with a "lights on" exposure reveal, a manifesto that lights up word by word, horizontal destination travel with image parallax, fleet silhouettes drawn in gold line, the Monte-Carlo film expanding from a framed window to full screen, a magnetic cursor and buttons, and grain.
- **Booking.**
  - Live fixed-fare quote with a night surcharge.
  - Vehicles that can't fit the party are disabled automatically.
  - Extras, validation and a reference number.
  - After booking, "Send on WhatsApp" opens the guest's own WhatsApp with the booking already written, addressed to `contact.whatsapp`. It is free (no API), but the guest has to press send; every booking is also saved on the server. No number set = no WhatsApp buttons.
  - If the server can't be reached, the same WhatsApp message is offered instead, or the phone number when WhatsApp is off.
- **Accessibility.** Supports `prefers-reduced-motion` (no smooth scroll or scrubbing), keyboard focus styles and semantic form controls.

## Languages (English / French)

| Page | English | French |
|---|---|---|
| Home | `/` | `/fr/` |
| Legal notice | `/legal` | `/fr/mentions-legales` |
| Privacy policy | `/privacy` | `/fr/confidentialite` |
| Booking terms | `/terms` | `/fr/conditions` |

Pages are rendered on the server, so search engines see real French and English pages. Each page has `hreflang`, `canonical` and `og:locale` tags, and `sitemap.xml` lists both languages. To change a text, edit the same key in `lang/en.php` and `lang/fr.php`. The browser receives only the `js` section of the strings (`window.APP`).

The booking request carries the language, so validation errors and the customer's confirmation email come back in that language. The concierge email is always in English and says which language the customer used.

## Prices

All prices are in `config/pricing.json`. The fare formula is `max(min, base + km × perKm)`, where km is the great-circle distance × 1.42 road factor plus any detour. The result is rounded up to €5, then the night surcharge (22:00–06:00, +15%) and extras are added.

Example Business-class fares:

| Route | Fare |
|---|---|
| NCE → Nice | €80 |
| NCE → Cannes | €120 |
| NCE → Monaco | €120 |
| NCE → Saint-Tropez | €385 |

Change a number in the JSON and both the browser and the server pick it up.

## Before going live — replace the placeholders

Almost everything is in **`config/site.php`** (every placeholder there is marked `TODO`). Put the real values in `config/site.local.php`, not in `site.php`:

| What | Where |
|---|---|
| Domain, phone, WhatsApp, public email | `config/site.php` → `url`, `contact` |
| Booking emails (where requests go, sender address) | `config/site.php` → `mail`. The sender must be on your own domain with SPF/DKIM, or emails land in spam. |
| Company legal details, VTC register number, publication director, consumer mediator, host | `config/site.php` → `company`, `host` (shown in the legal notice) |
| Late-cancellation fee | `config/site.php` → `policy` |
| Number of languages the chauffeurs speak | `config/site.php` → `languages_spoken` |
| Guest reviews | Hidden (`show_reviews => false`). Put **real** reviews in `lang/*.php` → `voices.items`, then switch it on. Invented reviews are illegal in France. |
| Legal texts | `lang/*.php` → `legal`, `privacy`, `terms`. Have a lawyer check them. |
| **3D car models** | Hero: `tucson.car` (Hyundai Tucson GT). free on CGTrader, Royalty Free licence (no AI use), packed with `tools/pack-model.mjs`; keep the repository private. Van: `van.glb` (Mercedes-Benz V-Class by "Mona x Supercars" on Sketchfab, CC BY 4.0, shown as the Vito); keep its entry in `config/credits.php`. |
| Photo credits | Wikimedia Commons, CC BY / CC BY-SA. Attribution is on the legal notice page, generated from `config/credits.php`; keep an entry for every CC photo you use. Videos are Mixkit (free licence). |

## Recommended next step: Laravel

The front end is framework-free on purpose, so it drops straight into Laravel:

1. `app/views/*.php` → Blade views, `lang/*.php` → `lang/en/site.php` / `lang/fr/site.php` (`t()` becomes `__()`), `config/site.php` stays as a config file. Move `css/`, `js/` and `assets/` into Laravel's `public/` (or Vite).
2. `config/pricing.json` → `config/pricing.php` (or a `pricing` table editable in the admin).
3. `api/book.php` → `POST /api/bookings`, using a `StoreBookingRequest` (FormRequest), a `Booking` model and migration, a `FareCalculator` service (port of `pricing.js`) and a `BookingReceived` notification by mail and SMS.
4. Admin with **Filament**: bookings, statuses, chauffeur assignment, fare table.
5. Worth adding:
   - **Stripe Checkout** deposit or pre-authorisation.
   - **Google Places Autocomplete** for any address, not just the preset locations.
   - **IT / RU** next to FR / EN (add `lang/it.php` and a route prefix).
   - **AeroDataBox / FlightAware** for real flight tracking.

## Production notes

- **Apache:** point the DocumentRoot at `public/`; `.htaccess` routes pages to `index.php` (needs `mod_rewrite`) and sets caching, compression and security headers.
- **Nginx:** use `root …/public;`, `try_files $uri $uri/ /index.php?$query_string;`, with `location ~ \.php$` passed to php-fpm, and serve `.wasm` as `application/wasm`.
- The whole site is about 12 MB of assets. Videos load lazily and play only while visible; the hero car is about 0.5 MB, and the second car (0.6 MB) loads only near its section.

## Before pushing to GitHub

- The Wikimedia photos (CC BY / BY-SA) and Mixkit videos may be redistributed with their attribution, which is on the legal notice page (`config/credits.php`).
- `_to_delete/` holds the old static `index.html`; it is git-ignored and can be deleted.
