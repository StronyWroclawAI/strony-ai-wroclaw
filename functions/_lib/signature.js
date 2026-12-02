// Podpis (stopka) e-maili wysyłanych z panelu do klientów.
// Gmail dokleja swój podpis tylko przy pisaniu w przeglądarce/aplikacji — przy wysyłce przez SMTP
// (hasło aplikacji) trzeba go dodać samodzielnie. Podpis jest zapisany w Ustawieniach panelu
// (settings.email_signature, JSON) i doklejany do każdej wiadomości: w wersji HTML i tekstowej.

import { esc } from './render.js';

/** Domyślny podpis — odwzorowanie podpisu z Gmaila właściciela strony. */
export const DEFAULT_SIGNATURE = {
  on: true,
  greeting: 'Pozdrawiam',
  name: 'Grzegorz Rejszel',
  brand: 'Strony AI Wrocław',
  role: 'Projektowanie i tworzenie stron internetowych',
  motto: 'Strony, które budują wizerunek',
  website: 'https://www.stronyaiwroclaw.pl',
  facebook: '',
  instagram: '',
  location: 'Wrocław • współpraca z firmami z całej Polski',
  banner: true,
};

const TEXT_FIELDS = { greeting: 60, name: 100, brand: 100, role: 150, motto: 150, location: 200 };
const URL_FIELDS = ['website', 'facebook', 'instagram'];
const URL_LABELS = { website: 'Strona www', facebook: 'Facebook', instagram: 'Instagram' };

const oneLine = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

function cleanUrl(v) {
  let s = oneLine(v, 300);
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (!u.hostname.includes('.')) return null;
    return u.href;
  } catch {
    return null;
  }
}

/** Sprawdza dane podpisu z panelu. Zwraca { ok, value } albo { ok: false, message }. */
export function cleanSignature(input) {
  const b = input && typeof input === 'object' ? input : {};
  const out = { on: b.on !== false, banner: b.banner !== false };
  for (const [k, max] of Object.entries(TEXT_FIELDS)) out[k] = oneLine(b[k], max);
  for (const k of URL_FIELDS) {
    const u = cleanUrl(b[k]);
    if (u === null) return { ok: false, message: `Podpis: pole „${URL_LABELS[k]}” ma niepoprawny adres.` };
    out[k] = u;
  }
  if (out.on && !out.name && !out.brand) return { ok: false, message: 'Podpis: wpisz co najmniej imię i nazwisko albo nazwę firmy.' };
  return { ok: true, value: out };
}

/** Podpis z ustawień (albo domyślny). Puste profile FB/IG uzupełnia adresami z Ustawień strony. */
export function signatureFrom(settingsRow) {
  let sig = null;
  try {
    const raw = settingsRow && settingsRow.email_signature;
    if (raw) sig = JSON.parse(raw);
  } catch {
    sig = null;
  }
  const s = { ...DEFAULT_SIGNATURE, ...(sig && typeof sig === 'object' ? sig : {}) };
  if (!sig) {
    if (settingsRow && settingsRow.facebook_url) s.facebook = settingsRow.facebook_url;
    if (settingsRow && settingsRow.instagram_url) s.instagram = settingsRow.instagram_url;
  }
  return s;
}

export async function readSignature(env) {
  try {
    const row = await env.DB.prepare(`SELECT email_signature, facebook_url, instagram_url FROM settings WHERE id = 1`).first();
    return signatureFrom(row);
  } catch {
    return { ...DEFAULT_SIGNATURE };
  }
}

const shortUrl = (u) => String(u || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
const BANNER = '/assets/img/email/podpis-baner.jpg';

/** Podpis w HTML (style w atrybutach — tak jak w Gmailu, działa w programach pocztowych). */
export function signatureHtml(sig, origin) {
  if (!sig || !sig.on) return '';
  const link = (href, text, bold) => `<a href="${esc(href)}" style="color:#1155cc;${bold ? 'font-weight:bold;' : ''}text-decoration:underline">${esc(text)}</a>`;
  const lines = [];
  if (sig.greeting) lines.push(esc(sig.greeting));
  if (sig.name) lines.push(`<b>${esc(sig.name)}</b>`);
  if (sig.brand) lines.push(`<b>${esc(sig.brand)}</b>`);
  if (sig.role) lines.push(esc(sig.role));
  if (sig.motto) lines.push(`<i>${esc(sig.motto)}</i>`);
  const block2 = [];
  if (sig.website) block2.push(`&#127760; ${link(sig.website, shortUrl(sig.website))}`);
  const social = [];
  if (sig.facebook) social.push(`Facebook: ${link(sig.facebook, sig.brand || 'profil', true)}`);
  if (sig.instagram) social.push(`Instagram: ${link(sig.instagram, sig.brand || 'profil', true)}`);
  if (social.length) block2.push(social.join(' | '));
  const parts = [`<div>${lines.join('<br>')}</div>`];
  if (block2.length) parts.push(`<div style="margin-top:14px">${block2.join('<br>')}</div>`);
  if (sig.location) parts.push(`<div style="margin-top:14px">${esc(sig.location)}</div>`);
  if (sig.banner && origin) {
    const img = `<img src="${esc(origin + BANNER)}" width="525" height="175" alt="${esc([sig.brand, sig.motto].filter(Boolean).join(' — '))}" style="display:block;width:525px;max-width:100%;height:auto;border:0">`;
    parts.push(`<div style="margin-top:16px">${sig.website ? `<a href="${esc(sig.website)}">${img}</a>` : img}</div>`);
  }
  return `<div class="podpis" style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#222">${parts.join('')}</div>`;
}

/** Podpis w wersji tekstowej (dla programów bez HTML). */
export function signatureText(sig) {
  if (!sig || !sig.on) return '';
  const l = [sig.greeting, sig.name, sig.brand, sig.role, sig.motto].filter(Boolean);
  const l2 = [];
  if (sig.website) l2.push(shortUrl(sig.website));
  if (sig.facebook) l2.push(`Facebook: ${sig.facebook}`);
  if (sig.instagram) l2.push(`Instagram: ${sig.instagram}`);
  return [l.join('\n'), l2.join('\n'), sig.location || ''].filter(Boolean).join('\n\n');
}

/** Treść wiadomości (zwykły tekst) jako prosty HTML — wygląda jak mail pisany w Gmailu, bez szablonu. */
export function bodyHtml(text) {
  return esc(String(text || ''))
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#1155cc">$1</a>')
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px">${p.replace(/\n/g, '<br>')}</p>`)
    .join('');
}

/** Gotowa wiadomość: tekst + podpis (wersja tekstowa i HTML). */
export function composeWithSignature(text, sig, origin) {
  const t = String(text || '').trim();
  const sText = signatureText(sig);
  const sHtml = signatureHtml(sig, origin);
  if (!sHtml) return { text: t, html: null };
  return {
    text: `${t}\n\n${sText}`,
    html: `<!doctype html><html lang="pl"><body style="margin:0"><div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#222">${bodyHtml(t)}<div style="margin-top:22px">${sHtml}</div></div></body></html>`,
  };
}
