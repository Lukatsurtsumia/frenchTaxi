/* ==========================================================================
   Noir Azur — reservation flow (4 steps + confirmation)
   Live fixed-fare quote on every change; the server re-prices on submit.
   ========================================================================== */
import { quote, routeKm, routeMinutes, isNight, euro } from './pricing.js';
import { t, url, lang, plural, whatsapp, phone, turnstileKey } from './i18n.js';
import { createTurnstile } from './turnstile.js';

/** onDone: called once the confirmation is on screen, so the page can bring it into view */
export function initBooking(form, cfg, { onDone } = {}) {
  const $ = (s) => form.querySelector(s);
  const $$ = (s) => [...form.querySelectorAll(s)];
  const out = (k) => form.querySelector(`[data-out="${k}"]`);

  const state = {
    step: 1, from: 'nce', to: 'monaco',
    date: '', time: '10:00', pax: 2, bags: 2, cls: 'business', extras: [],
  };

  /* ---------- Populate selects ---------- */
  const groups = [...new Set(cfg.locations.map((l) => l.group))];
  const optionsHtml = groups.map((g) =>
    `<optgroup label="${t('groups')[g] ?? g}">${cfg.locations.filter((l) => l.group === g).map((l) => `<option value="${l.id}">${l.name}</option>`).join('')}</optgroup>`
  ).join('');
  $('#b-from').innerHTML = optionsHtml;
  $('#b-to').innerHTML = optionsHtml;
  $('#b-from').value = state.from;
  $('#b-to').value = state.to;

  const times = [];
  for (let h = 0; h < 24; h++) for (let m = 0; m < 60; m += 15) times.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
  $('#b-time').innerHTML = times.map((t) => `<option>${t}</option>`).join('');
  $('#b-time').value = state.time;

  const todayISO = () => {
    const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  };
  const tomorrow = new Date(Date.now() + 864e5); tomorrow.setMinutes(tomorrow.getMinutes() - tomorrow.getTimezoneOffset());
  state.date = tomorrow.toISOString().slice(0, 10);
  $('#b-date').value = state.date;
  $('#b-date').min = todayISO();

  /* ---------- Extras ---------- */
  out('extras').innerHTML = cfg.extras.map((e) =>
    `<label class="chip"><input type="checkbox" value="${e.id}">${e.name} <small>${e.price ? '+' + euro(e.price) : t('complimentary')}</small></label>`
  ).join('');
  out('extras').addEventListener('change', (e) => {
    const cb = e.target; cb.closest('.chip').classList.toggle('is-on', cb.checked);
    state.extras = $$('.extras input:checked').map((i) => i.value);
    update();
  });

  /* ---------- Inputs ---------- */
  $('#b-from').addEventListener('change', (e) => { state.from = e.target.value; update(); });
  $('#b-to').addEventListener('change', (e) => { state.to = e.target.value; update(); });
  $('.swap').addEventListener('click', () => {
    [state.from, state.to] = [state.to, state.from];
    $('#b-from').value = state.from; $('#b-to').value = state.to; update();
  });
  $('#b-date').addEventListener('change', (e) => { state.date = e.target.value; update(); });
  $('#b-time').addEventListener('change', (e) => { state.time = e.target.value; update(); });

  $$('[data-stepper]').forEach((st) => {
    const input = st.querySelector('input');
    const [minus, plus] = st.querySelectorAll('button');
    const set = (v) => {
      v = Math.min(+input.max, Math.max(+input.min, v));
      input.value = v; state[st.dataset.stepper] = v; update();
    };
    minus.addEventListener('click', () => set(+input.value - 1));
    plus.addEventListener('click', () => set(+input.value + 1));
  });

  /* ---------- Car list ---------- */
  function renderCars() {
    out('cars').innerHTML = cfg.classes.map((c) => {
      const q = quote(cfg, { ...state, cls: c.id });
      const fits = state.pax <= c.pax && state.bags <= c.bags;
      const sel = state.cls === c.id;
      return `<label class="car-opt${sel ? ' is-selected' : ''}${fits ? '' : ' is-disabled'}" data-cursor="hover">
        <input type="radio" name="cls" value="${c.id}" ${sel ? 'checked' : ''} ${fits ? '' : 'disabled'}>
        <span><span class="car-opt__name">${c.name}</span><br><span class="car-opt__meta">${c.model} · ${plural(c.pax, 'guest')} · ${plural(c.bags, 'bag')}${fits ? '' : t('too_small')}</span></span>
        <span class="car-opt__price">${q ? euro(q.total) : '—'}<small>${t('fixed_fare')}</small></span>
      </label>`;
    }).join('');
  }
  out('cars').addEventListener('change', (e) => {
    if (e.target.name !== 'cls') return;
    state.cls = e.target.value;
    $$('.car-opt').forEach((l) => l.classList.toggle('is-selected', l.querySelector('input').value === state.cls));
    update(false);
  });

  /* ---------- Live summary ---------- */
  function update(rerenderCars = true) {
    const sameRoute = state.from === state.to;
    const km = sameRoute ? 0 : routeKm(cfg, state.from, state.to);
    out('distance').textContent = sameRoute ? '—' : `≈ ${Math.round(km)} km`;
    out('duration').textContent = sameRoute ? '—' : `≈ ${fmtMin(routeMinutes(km))}`;
    out('pickupDay').textContent = state.date ? longDay(state.date) : '—';
    out('pickupTimes').textContent = sameRoute ? state.time : t('pickup_times', { from: state.time, to: addMinutes(state.time, routeMinutes(km)) });
    // The night note takes the label's line, so the box never changes height
    const night = isNight(cfg, state.time);
    out('night').hidden = !night;
    out('day').hidden = night;

    // If the chosen class no longer fits the party, switch to the cheapest one that does
    const fits = (k) => state.pax <= k.pax && state.bags <= k.bags;
    const c = state.cls && cfg.classById[state.cls];
    if (c && !fits(c)) {
      const options = cfg.classes.filter(fits).sort((a, b) => a.min - b.min);
      state.cls = options[0]?.id ?? null;
    }

    // Also while the step is hidden: all steps share one height (see .book__viewport), so step 3 must be filled from the start
    if (rerenderCars) renderCars();

    const route = `${cfg.byId[state.from].short} → ${cfg.byId[state.to].short}`;
    let price = '—', label = route;
    if (!sameRoute) {
      if (state.cls) {
        const q = quote(cfg, state);
        price = euro(q.total);
        label = `${route} · ${cfg.classById[state.cls].name}`;
      } else {
        const eligible = cfg.classes.filter((k) => state.pax <= k.pax && state.bags <= k.bags);
        const min = Math.min(...eligible.map((k) => quote(cfg, { ...state, cls: k.id }).total));
        price = isFinite(min) ? `<small class="mono muted" style="font-size:11px">${t('from')} </small>${euro(min)}` : '—';
      }
    }
    out('summary').textContent = label;
    out('price').innerHTML = price;
  }

  /* ---------- Steps ---------- */
  const err = $('.book__err');
  const steps = $$('.book__steps li');

  function validate(step) {
    clearInvalid();
    if (step === 1) {
      if (state.from === state.to) return fail('#b-to', t('err_same'));
    }
    if (step === 2) {
      if (!state.date) return fail('#b-date', t('err_date'));
      const when = new Date(`${state.date}T${state.time}:00`);
      if (isNaN(when) || when.getTime() < Date.now() + 2 * 36e5) return fail('#b-date', t('err_lead'));
    }
    if (step === 3) {
      if (!state.cls) { err.textContent = t('err_car'); return false; }
    }
    if (step === 4) {
      const name = $('#b-name').value.trim(), phone = $('#b-phone').value.trim(), email = $('#b-email').value.trim();
      if (name.length < 2) return fail('#b-name', t('err_name'));
      if (!/^[+()\d\s.-]{7,20}$/.test(phone)) return fail('#b-phone', t('err_phone'));
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail('#b-email', t('err_email'));
      if (!form.terms.checked) { form.terms.closest('.check').classList.add('is-invalid'); err.textContent = t('err_terms'); return false; }
    }
    return true;
  }
  function fail(sel, msg) {
    const f = $(sel); f.closest('.field')?.classList.add('is-invalid'); f.focus({ preventScroll: true });
    err.textContent = msg; return false;
  }
  function clearInvalid() { err.textContent = ''; $$('.is-invalid').forEach((x) => x.classList.remove('is-invalid')); }

  function go(n) {
    // The confirmation takes over the form's current height, so the page below it does not move
    form.style.minHeight = n === 5 ? `${form.offsetHeight}px` : '';
    state.step = n;
    $$('.book__step').forEach((s) => s.classList.toggle('is-active', +s.dataset.step === n));
    steps.forEach((li, i) => { li.classList.toggle('is-active', i + 1 === n); li.classList.toggle('is-done', i + 1 < n); });
    $('[data-action="back"]').hidden = n === 1 || n === 5;
    $('[data-action="next"] span').textContent = n === 4 ? t('confirm') : t('continue');
    if (n === 3) renderCars();
    if (n >= 3) captcha.load();   // fetch Turnstile while the guest picks a car, not on page load
    form.classList.toggle('is-done', n === 5);
    update(false);
  }

  $('[data-action="next"]').addEventListener('click', async () => {
    if (!validate(state.step)) return;
    if (state.step < 4) return go(state.step + 1);
    await submit();
  });
  $('[data-action="back"]').addEventListener('click', () => { clearInvalid(); go(Math.max(1, state.step - 1)); });
  $('[data-action="new"]').addEventListener('click', () => { form.reset(); state.cls = 'business'; state.pax = 2; state.bags = 2; state.extras = []; $$('.chip').forEach((c) => c.classList.remove('is-on')); $('#b-date').value = state.date; $('#b-time').value = state.time; $('#b-from').value = state.from; $('#b-to').value = state.to; go(1); });
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', (e) => { e.target.closest('.field, .check')?.classList.remove('is-invalid'); err.textContent = ''; });

  /* ---------- Anti-spam (Cloudflare Turnstile, only when a site key is configured) ---------- */
  const captcha = createTurnstile(form.querySelector('[data-turnstile]'), turnstileKey, lang);

  /* ---------- Submit ---------- */
  async function submit() {
    const q = quote(cfg, state);
    const payload = {
      ...state,
      name: $('#b-name').value.trim(), phone: $('#b-phone').value.trim(), email: $('#b-email').value.trim(),
      notes: $('#b-notes').value.trim(),
      company_website: form.company_website.value, terms: form.terms.checked, quotedTotal: q.total, lang,
      turnstile: await captcha.token(),
    };
    form.classList.add('is-sending');
    $('[data-action="next"] span').textContent = t('sending');
    let ref, total = q.total, offline = false, emailed = false;
    try {
      const res = await fetch(url('api/book.php'), { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        if (data.error) { err.textContent = data.error; return; }
        throw new Error('server');
      }
      ref = data.ref; total = data.total; emailed = !!data.emailed;
    } catch {
      offline = true;
      ref = (window.APP?.ref || 'REF') + '-' + Date.now().toString(36).toUpperCase().slice(-6);
    } finally {
      captcha.reset();   // tokens are single use
      form.classList.remove('is-sending');
      if (state.step === 4) $('[data-action="next"] span').textContent = t('confirm');
    }

    out('seal').toggleAttribute('hidden', offline);
    out('doneTitle').textContent = t(offline ? 'not_sent' : 'received');
    out('doneRoute').textContent = `${cfg.byId[state.from].short} → ${cfg.byId[state.to].short}`;
    out('doneWhen').textContent = `${pickupText()} · ${euro(total)}`;
    out('ref').textContent = ref;
    if (offline) out('doneText').textContent = whatsapp ? t('offline') : t('offline_phone', { phone });
    else out('doneText').textContent = t(emailed ? 'done' : 'done_noemail', { email: payload.email });

    // Free alternative to the paid WhatsApp API: the guest sends the booking from their own WhatsApp
    out('whatsapp').hidden = !whatsapp;
    out('waHint').hidden = !whatsapp || offline;   // the offline text already asks for it
    if (whatsapp) out('whatsapp').href = `https://wa.me/${whatsapp}?text=${encodeURIComponent(whatsappMessage(ref, total, payload))}`;
    go(5);
    out('doneTitle').focus({ preventScroll: true });   // the button that had focus is gone
    onDone?.();
  }

  /** "25/12/2026 at 10:00" */
  function pickupText() {
    return `${state.date.split('-').reverse().join('/')} ${t('wa_at')} ${state.time}`;
  }

  /** The booking as a plain-text chat message, in the guest's language; empty fields are left out */
  function whatsappMessage(ref, total, guest) {
    const extras = state.extras.map((id) => cfg.extras.find((e) => e.id === id)?.name).filter(Boolean);
    return [
      t('wa_hello', { ref }),
      '',
      `${cfg.byId[state.from].name} → ${cfg.byId[state.to].name}`,
      pickupText(),
      `${cfg.classById[state.cls].name} · ${plural(state.pax, 'guest')}, ${plural(state.bags, 'bag')}`,
      extras.length ? `${t('wa_extras')} ${extras.join(', ')}` : null,
      `${t('wa_total')} ${euro(total)}`,
      '',
      `${guest.name} · ${guest.phone}`,
      guest.email,
      guest.notes ? `${t('wa_notes')} ${guest.notes}` : null,
    ].filter((line) => line !== null).join('\n');
  }

  /* ---------- Public API (used by route links, fleet rows, van button) ---------- */
  update();
  go(1);

  return {
    setRoute(from, to, { advance = false } = {}) {
      if (cfg.byId[from]) state.from = from;
      if (cfg.byId[to]) state.to = to;
      $('#b-from').value = state.from; $('#b-to').value = state.to;
      if (state.step === 5) go(1);
      // Coming from the hero quick quote: the route is already chosen, so open on "When"
      if (advance && state.step === 1 && state.from !== state.to) go(2);
      update();
    },
    setClass(id) {
      if (!cfg.classById[id]) return;
      const c = cfg.classById[id];
      state.pax = Math.min(state.pax, c.pax); state.bags = Math.min(state.bags, c.bags);
      form.pax.value = state.pax; form.bags.value = state.bags;
      state.cls = id;
      if (state.step === 5) go(1);
      update();
    },
  };
}

/** "2026-12-25" → "Friday 25 December": spelled out, because 04/05 reads as May or April depending on the guest */
function longDay(iso) {
  const day = new Date(`${iso}T12:00`).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  return day.charAt(0).toUpperCase() + day.slice(1).replace(',', '');
}

/** "23:40" + 40 → "00:20" */
function addMinutes(time, minutes) {
  const [h, m] = time.split(':').map(Number);
  const total = (h * 60 + m + minutes) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function fmtMin(m) { return m >= 60 ? `${Math.floor(m / 60)} ${t('h')} ${String(m % 60).padStart(2, '0')}` : `${m} ${t('min')}`; }
