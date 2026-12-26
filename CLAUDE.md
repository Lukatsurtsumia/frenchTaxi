# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Noir Azur: a single-page luxury chauffeur site (Nice / Cannes / Monaco) with a Three.js car stage, GSAP scroll choreography, and a booking flow backed by two small PHP endpoints. No framework, no build step, no Composer. `bash tests/smoke.sh` is the test suite (PHP lint, EN/FR key parity, every route, one booking); CI runs it.

## Running

```bash
php -S localhost:8000 -t public public/index.php   # from the project root; EN http://localhost:8000/, FR http://localhost:8000/fr/
```

The router argument (`public/index.php`) is required: pages are rendered by the front controller, and it hands real files back to the built-in server. `npm run dev` (dev.js) already passes it. PHP 8.1+ is required (`never` return type, `strict_types`).

Exercise the booking endpoint directly:

```bash
curl -s -X POST localhost:8000/api/book.php -H 'Content-Type: application/json' \
  -d '{"from":"nce","to":"monaco","cls":"business","date":"2027-06-01","time":"10:00","pax":2,"bags":1,"name":"Test","phone":"+33600000000","email":"t@example.com","terms":true}'
```

Successful requests append to `storage/bookings.jsonl`; repeated testing will hit the file-based rate limit (6 requests / 10 min per IP, state in `storage/ratelimit.json`; delete it to reset).

## Layout and boundaries

- Only `public/` is web-facing. `config/` and `storage/` sit outside the web root (Laravel-style). `storage/.htaccess` denies access as a second guard, and `storage/.gitignore` ignores everything except itself and `.htaccess`.
- `public/js/vendor/` holds self-hosted, pinned third-party code (three r171, GSAP 3 + ScrollTrigger, Lenis, Draco decoder). Do not edit it, and do not switch to CDNs.

## Pages and languages

`public/index.php` maps the URL to a page and language with `match_route()` (routes in `ROUTES`, `app/bootstrap.php`) and renders `app/views/home.php` or `app/views/page.php`. Every visible string is a key in `lang/en.php` and `lang/fr.php`; keep the two files' keys identical. `t()` does not escape the string itself (it's ours and may contain markup) but does escape `{vars}` unless the var name ends in `_html`. Business details (contact, legal, mail) come from `config/site.php` via `site()`; never hard-code them in views or JS. Front-end JS gets `window.APP = {base, lang, t, whatsapp, phone, …}` and uses `js/i18n.js` (`t()`, `url()` for root-relative paths so `/fr/` works). Localised names in `pricing.json` sit in an `fr` object per item; `localize()` / `$local()` pick them.

## Architecture

**Pricing has one source of truth and two implementations.** `config/pricing.json` defines locations (lat/lng, optional `detour` km), vehicle classes, rates, extras, night surcharge and rounding. The browser fetches it via `public/api/pricing.php`. The fare formula is implemented twice and must stay identical:
- `public/js/pricing.js` `quote()` gives the live client quote.
- `public/api/book.php` re-computes the fare authoritatively on submit. The client's `quotedTotal` is only stored as `clientQuoted` for mismatch detection.

Formula: km = haversine × `roadFactor` + detours; fare = `max(min, base + km × perKm)`; night surcharge applies when the pickup hour is ≥ `from` or < `to`; `(fare + night)` is rounded up to `roundTo`, then extras are added. Any change to one implementation must be mirrored in the other.

**Phones: how the canvas follows the page.** For the hero, `#gl` sits fixed behind the page, as on desktop. For the van section `initStageScroll()` in `main.js` moves `#gl` into `.van__stage`, inside the pinned block next to the text, about three screens before the section, and `stage.settle()` draws the van ready before it scrolls in. Never position the van from JavaScript on scroll instead: scripts lag behind native scrolling on a real iPhone, so van and text slide over each other, and emulators don't show it. Sideways swipes turn the van all the way round, vertical ones scroll (`touch-action: pan-y` on `.van`). Keep `backdrop-filter`, `filter`, animated `clip-path` and full-screen overlays out of the phone layout; they made scrolling slow on older phones.

**Front-end module graph.** `app/views/home.php` loads GSAP, ScrollTrigger and Lenis as globals (classic scripts), defines an import map for `three` / `three/addons/`, then loads `js/main.js` as a module.
- `main.js` orchestrates: Lenis smooth scroll feeds ScrollTrigger; it boots the preloader, creates the stage, loads pricing, and drives all section animations. It honours `prefers-reduced-motion` (no Lenis, no scrubbing).
- `scene.js` `createStage(canvas)` returns a controller (`start/stop/running`, `setExposure`, `setMode('hero'|'van', progress)`, `setFrames()` for the room the phone layout leaves, `settle()`, `bindDrag(el)`). One persistent WebGL canvas (`#gl`) sits behind the page; `main.js` switches pose by scroll position and stops rendering when the stage is hidden or the tab is backgrounded. Without WebGL2 or on load failure, `main.js` adds `no-webgl` to `<html>` and CSS shows a static photo.
- `scene.js` shows one of two cars, described in its `CARS` map: `hero` (Hyundai Tucson, `tucson.car`, loads with the page) and `van` (Mercedes V-Class shown as the Vito, `van.glb`, downloaded by `loadVan()` only when the visitor scrolls towards the van section). The Tucson is a free CGTrader model under its Royalty Free (no AI) licence; the van is CC BY 4.0 from Sketchfab (credit in `config/credits.php`). Both are simplified, Draco-compressed (decoder in `js/vendor/draco/`), each with a baked contact shadow `*_ao.png`. `CARS[x].materials` maps the model's material names to the shared materials in `createMaterials()`; wheels are the nodes `wheel_fl/fr/rl/rr`. Model noses point to +Z and are turned 180° and scaled to `CARS[x].length` in code.
- `.car` files are scrambled `.glb` files, because the Tucson's licence asks us to keep visitors from saving the raw model. Make one with `node tools/pack-model.mjs in.glb public/assets/models/out.car`; `unpack()` in `scene.js` uses the same key. The van stays a plain `.glb`: CC BY does not allow locking the file. Never commit the raw Tucson `.glb`/`.blend`, and keep the repository private.
- `booking.js` `initBooking(form, cfg)` runs the 4-step form with a local `state` object, re-quoting on each change, disabling classes whose `pax`/`bags` capacity is exceeded, and POSTing to `api/book.php`. After a booking, and also when the request fails, it offers a pre-filled `wa.me` link to `contact.whatsapp`; with no number set, every WhatsApp button is hidden and a failed request shows the phone number.

**book.php pipeline.** Method check, then a 20 KB JSON body cap, then a honeypot (`company_website` returns fake success), then a flock-based rate limit, then validation (known ids, capacity, ≥ 2 h lead time in Europe/Paris, contact fields, `terms`), then pricing, then an append to `bookings.jsonl`, then, when `mail.to` is set in `config/site.php`, a concierge email (English) and a customer copy in the request's `lang`. Responses are `{ok, ref, total, emailed}` or `{ok:false, error}` with appropriate HTTP status codes. Error strings come from `lang/*.php` (`api` section) and are shown to users.

## Placeholders

Placeholders live in `config/site.php` (marked `TODO`, legal ones as `[[...]]`). `fill_site_tokens()` leaves the `[[...]]` ones out of the legal pages and shows a "details to be added" note until they are filled in. Real values go in the git-ignored `config/site.local.php`, merged over it by `site()`. Reviews are hidden by `show_reviews`; never enable it with invented reviews. The photo credits on the legal notice page (`config/credits.php`, Wikimedia CC BY/BY-SA) must stay as long as those photos are used.

## Deployment

Apache: DocumentRoot = `public/` (`public/.htaccess` rewrites non-file requests to `index.php` and sets MIME types for `.car`/`.wasm`, caching, compression and security headers). Nginx: `root …/public`, `try_files $uri $uri/ /index.php?$query_string`, PHP via php-fpm, and serve `.wasm` as `application/wasm`. The README describes a planned Laravel migration path.
