/* ==========================================================================
   Cloudflare Turnstile for the booking form.
   The script (~50 KB) is loaded only when the guest reaches the car step,
   so it never slows the first page load. Without a site key everything is a no-op.
   ========================================================================== */
const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

export function createTurnstile(el, siteKey, lang) {
  if (!el || !siteKey) return { load() {}, token: async () => '', reset() {} };

  let widgetId = null;
  let loading = null;
  let current = '';
  let waiters = [];

  const settle = (value) => { current = value; waiters.forEach((w) => w(value)); waiters = []; };

  function load() {
    loading ??= new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SRC; s.async = true; s.defer = true;
      s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    }).then(() => {
      widgetId = window.turnstile.render(el, {
        sitekey: siteKey,
        language: lang,
        theme: 'dark',
        appearance: 'interaction-only',   // invisible unless Cloudflare needs the guest to click
        callback: settle,
        'expired-callback': () => { current = ''; },
        'error-callback': () => settle(''),
      });
    }).catch(() => { /* blocked or offline: the server decides */ });
    return loading;
  }

  /** The current token, waiting up to 8 s for the check to finish. '' if none. */
  async function token() {
    await load();
    if (current) return current;
    return new Promise((resolve) => {
      waiters.push(resolve);
      setTimeout(() => resolve(current), 8000);
    });
  }

  function reset() {
    current = '';
    if (widgetId !== null) window.turnstile.reset(widgetId);
  }

  return { load, token, reset };
}
