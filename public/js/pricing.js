/* Fare engine — mirrors api/book.php exactly. Both read config/pricing.json. */
import { url, lang, localize } from './i18n.js';

export async function loadPricing() {
  const res = await fetch(url('api/pricing.php'), { cache: 'no-cache' });
  if (!res.ok) throw new Error('pricing unavailable');
  const cfg = await res.json();
  localize(cfg.locations); localize(cfg.classes); localize(cfg.extras);
  cfg.byId = Object.fromEntries(cfg.locations.map((l) => [l.id, l]));
  cfg.classById = Object.fromEntries(cfg.classes.map((c) => [c.id, c]));
  return cfg;
}

function haversineKm(a, b) {
  const R = 6371, rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function routeKm(cfg, fromId, toId) {
  const a = cfg.byId[fromId], b = cfg.byId[toId];
  if (!a || !b || a === b) return 0;
  return haversineKm(a, b) * cfg.roadFactor + (a.detour || 0) + (b.detour || 0);
}

export function routeMinutes(km) {
  // Coastal average incl. Corniche traffic; rounded to 5 for honesty
  return Math.max(10, Math.round((km / 46) * 60 / 5) * 5 + 5);
}

export function isNight(cfg, time) {
  if (!time) return false;
  const h = parseInt(time.slice(0, 2), 10);
  const { from, to } = cfg.nightSurcharge;
  return h >= from || h < to;
}

const roundUp = (v, step) => Math.ceil(v / step) * step;

/** Returns { total, fare, night, extras, km, minutes } in whole euros. */
export function quote(cfg, { mode, from, to, hours, cls, time, extras = [] }) {
  const c = cfg.classById[cls];
  if (!c) return null;
  let fare, km = 0;
  if (mode === 'hourly') {
    const h = Math.min(cfg.hourly.maxHours, Math.max(cfg.hourly.minHours, Number(hours) || cfg.hourly.minHours));
    fare = c.hourly * h;
  } else {
    km = routeKm(cfg, from, to);
    if (!km) return null;
    fare = Math.max(c.min, c.base + km * c.perKm);
  }
  const night = isNight(cfg, time) ? fare * cfg.nightSurcharge.rate : 0;
  const extrasTotal = extras.reduce((s, id) => s + (cfg.extras.find((e) => e.id === id)?.price || 0), 0);
  const total = roundUp(fare + night, cfg.roundTo) + extrasTotal;
  return { total, fare: roundUp(fare, cfg.roundTo), night: Math.round(night), extras: extrasTotal, km: Math.round(km), minutes: km ? routeMinutes(km) : 0 };
}

// "€1 250" in English, "1 250 €" in French (narrow no-break spaces so a price never wraps)
const num = (v) => Number(v).toLocaleString('fr-FR').replace(/[\u202f\u00a0 ]/g, '\u202f');
export const euro = (v) => (lang === 'fr' ? num(v) + '\u00a0€' : '€' + num(v));
