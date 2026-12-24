/* Language helpers. The page injects window.APP = { base, lang, t, whatsapp, phone, turnstile } (see app/views/home.php). */
const APP = window.APP || { base: '/', lang: 'en', t: {}, whatsapp: '' };

export const lang = APP.lang;
export const whatsapp = APP.whatsapp || '';   // digits only; '' = WhatsApp is off
export const phone = APP.phone || '';
export const turnstileKey = APP.turnstile || '';

/** Absolute URL under the site base, so pages under /fr/ load the same files */
export const url = (path) => APP.base + path.replace(/^\//, '');

/** Translate a key from lang/*.php "js" section, filling {placeholders} */
export function t(key, vars = {}) {
  const s = APP.t[key] ?? key;
  return typeof s === 'string' ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : s;
}

/** "1 guest", "2 guests" / "1 passager", "2 passagers" */
export const plural = (n, word) => `${n} ${t(n === 1 ? word : word + 's')}`;

/** Copy the current language's fields over the English ones: { name, fr: { name } } → name in French */
export function localize(items) {
  for (const item of items) if (item[lang]) Object.assign(item, item[lang]);
  return items;
}
