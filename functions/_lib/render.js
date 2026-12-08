// Wspólne funkcje generujące fragmenty HTML dla list edytowanych w panelu.
// Te same funkcje posłużyły do wygenerowania treści domyślnych w public/index.html,
// dzięki czemu wygląd strony jest identyczny niezależnie od źródła danych.
import { industryIcon, capabilityIcon, tone } from './icons.js';
import { mediaImg } from './media.js';

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(url) {
  try {
    const u = new URL(String(url));
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch {
    return '';
  }
}

function pad(n) {
  return String(n).padStart(2, '0');
}

/** Lista branż (sekcja „Branże”). */
export function renderIndustries(items) {
  return items
    .map(
      (it, i) => `
<li class="industry reveal ${tone(i)}">
  <span class="industry__icon" aria-hidden="true">${industryIcon(it.name)}</span>
  <h3 class="industry__name">${esc(it.name)}</h3>
  <p class="industry__desc">${esc(it.description)}</p>
</li>`
    )
    .join('');
}

/** Opcje pola „Branża” w formularzu. Ostatnia opcja „Inna” jest zawsze dostępna. */
export function renderIndustryOptions(items) {
  const opts = items
    .filter((it) => it.name && it.name.trim().toLowerCase() !== 'inna')
    .map((it) => `<option value="${esc(it.name)}">${esc(it.name)}</option>`)
    .join('');
  return `<option value="">Wybierz branżę…</option>${opts}<option value="Inna">Inna</option>`;
}

/** Możliwości (sekcja „Co mogę stworzyć”). Pole size: normal | wide. */
export function renderCapabilities(items) {
  return items
    .map(
      (it, i) => `
<li class="cap reveal ${tone(i)}${it.size === 'wide' ? ' cap--wide' : ''}" data-tilt>
  <span class="cap__icon" aria-hidden="true">${capabilityIcon(it.title)}</span>
  <h3 class="cap__title">${esc(it.title)}</h3>
  <p class="cap__desc">${esc(it.description)}</p>
</li>`
    )
    .join('');
}

/** FAQ jako natywne elementy <details> — działają z klawiatury i bez JavaScriptu. */
export function renderFaq(items) {
  return items
    .map(
      (it) => `
<details class="faq__item"${it.mode === 'free' || it.mode === 'paid' ? ` data-offer="${it.mode}"` : ''}>
  <summary class="faq__q"><span>${esc(it.question)}</span><span class="faq__icon" aria-hidden="true"></span></summary>
  <div class="faq__a">${String(it.answer ?? '')
    .split(/\n\s*\n/)
    .map((p) => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`)
    .join('')}</div>
</details>`
    )
    .join('');
}

/** Lista „jedna linia = jeden punkt”. */
export function renderLines(value) {
  return String(value ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => `<li>${esc(l)}</li>`)
    .join('');
}

/**
 * Realizacje w portfolio. images: [{url, alt, width, height}]
 * Jeśli realizacja ma kartę projektu (ZIP wgrany w panelu), kafelek prowadzi do /portfolio/<adres>/,
 * a okładką jest wybrany obraz z karty.
 */
const PF_DEFAULTS = {
  'portfolio.real_label': 'Projekty zrealizowane',
  'portfolio.real_intro': 'Strony przygotowane dla prawdziwych firm, które zgodziły się na ich prezentację.',
  'portfolio.demo_label': 'Projekty demonstracyjne',
  'portfolio.demo_intro': 'Koncepcje na przykładzie fikcyjnych firm — pokazują, jak może wyglądać strona dla danej branży.',
};

/**
 * Portfolio w dwóch grupach: projekty zrealizowane i demonstracyjne.
 * Gdy są obie — zakładki (przełącza je main.js; bez JavaScriptu obie grupy są widoczne jedna pod drugą).
 * Gdy jest tylko jedna — bez zakładek, z etykietą grupy. Grupa bez projektów nie jest pokazywana.
 */
export function renderPortfolio(projects, content = {}) {
  const t = (k) => {
    const v = content[k];
    return v && String(v).trim() && String(v).trim() !== '-' ? String(v).trim() : PF_DEFAULTS[k];
  };
  const groups = [
    { key: 'real', items: projects.filter((p) => !p.is_demo) },
    { key: 'demo', items: projects.filter((p) => p.is_demo) },
  ].filter((g) => g.items.length);
  if (!groups.length) return '';
  const tabs = groups.length > 1;
  const tablist = tabs
    ? `<div class="pf-tabs" role="tablist" aria-label="Rodzaj projektów" data-pf-tabs hidden>${groups
        .map(
          (g, i) =>
            `<button class="pf-tab" type="button" role="tab" id="pf-tab-${g.key}" aria-controls="pf-${g.key}" aria-selected="${i === 0}"${i === 0 ? '' : ' tabindex="-1"'}>${esc(t(`portfolio.${g.key}_label`))}<span class="pf-tab__count" aria-label="${g.items.length} ${g.items.length === 1 ? 'projekt' : g.items.length < 5 ? 'projekty' : 'projektów'}">${g.items.length}</span></button>`
        )
        .join('')}</div>`
    : '';
  const panels = groups
    .map(
      (g) =>
        `<div class="pf-panel" id="pf-${g.key}"${tabs ? ` role="tabpanel" aria-labelledby="pf-tab-${g.key}" tabindex="0"` : ''} data-pf-panel>
  <div class="pf-panel__head"><p class="pf-panel__label${tabs ? ' pf-panel__label--tabs' : ''}">${esc(t(`portfolio.${g.key}_label`))}</p><p class="pf-panel__intro">${esc(t(`portfolio.${g.key}_intro`))}</p></div>
  <div class="work-list">${renderWorks(g.items)}</div>
</div>`
    )
    .join('');
  return tablist + panels;
}

function renderWorks(projects, { realBadge = false } = {}) {
  return projects
    .map((p, i) => {
      const imgs = (p.images || []).filter((im) => im.url);
      const hasCard = Boolean(p.card_ver && p.slug);
      const forWhom = String(p.seo_for || '').trim();
      // Opis dla czytników ekranu i Google: „projekt strony internetowej dla warsztatu samochodowego”
      const about = forWhom ? `projekt strony internetowej dla ${forWhom}` : `projekt strony internetowej — ${p.title}`;
      // karta z paczki ZIP albo opis realizacji ze strony z buildu (case_path)
      const cardHref = hasCard ? `/portfolio/${encodeURIComponent(p.slug)}/` : p.case_path || null;
      const cover = hasCard && p.card_cover
        ? { url: `/portfolio/${encodeURIComponent(p.slug)}/${p.card_cover.split('/').map(encodeURIComponent).join('/')}`, alt: `Zrzut ekranu: ${about}${forWhom ? ` (${p.title})` : ''}` }
        : imgs[0];
      const rest = (hasCard && p.card_cover ? imgs : imgs.slice(1)).slice(0, 4);
      const link = safeUrl(p.site_url);
      const tags = String(p.tags || '')
        .split(/\s*[·•|,\n]\s*/)
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8);
      // Zdjęcia z biblioteki z wariantami dostają srcset/sizes; okładka karty ZIP i zdjęcia bez wariantów — znacznik jak dotychczas.
      let coverImg = cover ? mediaImg(cover, i === 0 ? 'featured' : 'normal') : '';
      // Wyróżniony kafelek: proporcja zdjęcia znana przed jego pobraniem (z wymiarów w bibliotece), więc kafelek nie zmienia wysokości.
      // Okładka karty ZIP nie ma zapisanych wymiarów — wtedy obowiązuje proporcja 16:10 z CSS.
      const cw = Number(cover && cover.width), ch = Number(cover && cover.height);
      if (i === 0 && coverImg && cw > 0 && ch > 0) coverImg = coverImg.replace('<img ', `<img style="aspect-ratio:auto ${Math.round(cw)} / ${Math.round(ch)}" `);
      const frame = coverImg
        ? `<div class="work__frame"><span class="work__dots" aria-hidden="true"><i></i><i></i><i></i></span>${coverImg}</div>`
        : '';
      return `
<article class="work reveal${i === 0 ? ' work--featured' : ''}${hasCard ? ' work--card' : ''}">
  ${
    frame
      ? cardHref
        ? `<a class="work__cover" href="${esc(cardHref)}" tabindex="-1" aria-hidden="true">${frame}</a>`
        : `<figure class="work__cover">${frame}</figure>`
      : ''
  }
  <div class="work__body">
    <p class="work__meta">${p.industry ? esc(p.industry) : ''}${p.is_demo ? `<span class="work__demo" title="Koncepcja na przykładzie fikcyjnej firmy">Projekt demonstracyjny</span>` : realBadge ? `<span class="work__real">Realizacja dla firmy</span>` : ''}</p>
    <h3 class="work__title">${cardHref ? `<a href="${esc(cardHref)}">${esc(p.title)}</a>` : esc(p.title)}</h3>
    ${p.description ? `<p class="work__desc">${esc(p.description)}</p>` : ''}
    ${tags.length ? `<ul class="work__tags" aria-label="Zakres projektu">${tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    ${
      rest.length
        ? `<ul class="work__thumbs">${rest
            .map(
              (im) => `<li>${mediaImg(im, i === 0 ? 'thumb-featured' : 'thumb-normal')}</li>`
            )
            .join('')}</ul>`
        : ''
    }
    ${
      cardHref || link
        ? `<div class="work__actions">${
            cardHref ? `<a class="btn btn--primary btn--sm" href="${esc(cardHref)}">${p.is_demo ? 'Zobacz projekt' : 'Zobacz realizację'}<span class="visually-hidden">: ${esc(about)}${forWhom ? ` (${esc(p.title)})` : ''}</span> →</a>` : ''
          }${
            link
              ? `<a class="link-arrow" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${p.is_demo ? 'Wersja demonstracyjna' : 'Strona na żywo'}<span class="visually-hidden"> ${esc(p.title)} (otwiera się w nowej karcie)</span></a>`
              : ''
          }</div>`
        : ''
    }
  </div>
</article>`;
    })
    .join('');
}

/**
 * Strona /realizacje/: dwie osobne sekcje — realizacje dla prawdziwych firm i projekty demonstracyjne.
 * Projekt demonstracyjny nigdy nie trafia do sekcji realizacji (pole is_demo z panelu).
 */
export function renderPortfolioHub(projects) {
  const real = projects.filter((p) => !p.is_demo);
  const demo = projects.filter((p) => p.is_demo);
  const realBody = real.length
    ? `<div class="work-list">${renderWorks(real, { realBadge: true })}</div>`
    : '<p class="hub__empty">Pierwsze realizacje dla firm pokażę tutaj po zakończeniu projektów i uzyskaniu zgody na ich prezentację.</p>';
  const demoSection = demo.length
    ? `
<section class="section section--tint" aria-labelledby="hub-demo">
  <div class="container">
    <div class="section-head">
      <h2 class="h2" id="hub-demo">Projekty demonstracyjne</h2>
      <p class="lead">Koncepcje stron na przykładzie fikcyjnych firm. Pokazują, jak może wyglądać strona dla danej branży — nazwy firm, adresy, ceny i pozostałe dane w tych projektach są zmyślone. To nie są realizacje dla klientów.</p>
    </div>
    <div class="work-list">${renderWorks(demo)}</div>
    <p class="hub__aside">Co powinna mieć strona w Twojej branży? Zobacz: <a href="/dla-branz/salon-kosmetyczny/">salon kosmetyczny</a>, <a href="/dla-branz/fryzjer/">fryzjer</a>, <a href="/dla-branz/warsztat-samochodowy/">warsztat samochodowy</a>, <a href="/dla-branz/fotograf/">fotograf</a>.</p>
  </div>
</section>`
    : '';
  return `
<section class="section" aria-labelledby="hub-real">
  <div class="container">
    <div class="section-head">
      <h2 class="h2" id="hub-real">Realizacje dla firm</h2>
      <p class="lead">Strony przygotowane dla prawdziwych firm, które zgodziły się na ich pokazanie.</p>
    </div>
    ${realBody}
  </div>
</section>${demoSection}`;
}

/**
 * Zdjęcia realizacji (z biblioteki panelu) na stronie z jej opisem — projekt dopasowany po adresie strony klienta.
 * Brak zdjęć → pusty fragment (sekcja się nie pokazuje). Warianty responsywne jak w portfolio.
 */
export function renderCaseImages(projects, site) {
  const key = (u) => {
    try {
      const x = new URL(String(u));
      return (x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/+$/, '')).toLowerCase();
    } catch {
      return '';
    }
  };
  const p = (projects || []).find((x) => !x.is_demo && key(x.site_url) && key(x.site_url) === key(site));
  const imgs = p ? (p.images || []).filter((im) => im.url) : [];
  if (!imgs.length) return '';
  return `<h2>Podgląd projektu</h2>
<div class="case-shots">${imgs
    .slice(0, 6)
    .map((im) => `<figure class="case-shot">${mediaImg(im, 'case')}${im.alt ? `<figcaption>${esc(im.alt)}</figcaption>` : ''}</figure>`)
    .join('')}</div>`;
}

const MONTHS = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
export function plDate(day) {
  const m = String(day || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1] || ''} ${m[1]}` : '';
}

const SOCIAL_LABEL = { facebook: 'Facebook', instagram: 'Instagram' };
const SOCIAL_ICON = {
  facebook:
    '<svg class="social-link__icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path fill="currentColor" d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H8v3h2.5V21h3z"/></svg>',
  instagram:
    '<svg class="social-link__icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.9" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17.2" cy="6.8" r="1.1" fill="currentColor"/></svg>',
};

/** Linki do profili (formularz, stopka, sekcja aktualności). */
export function renderSocial(links) {
  return ['facebook', 'instagram']
    .filter((k) => safeUrl(links[k]))
    .map(
      (k) =>
        `<li><a class="social-link social-link--${k}" href="${esc(safeUrl(links[k]))}" target="_blank" rel="noopener noreferrer me">${SOCIAL_ICON[k]}<span>${SOCIAL_LABEL[k]}</span><span class="visually-hidden"> (otwiera się w nowej karcie)</span></a></li>`
    )
    .join('');
}

function paragraphs(text) {
  return String(text || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

/**
 * Aktualności: posty napisane w panelu. Osadzenie oryginału z Facebooka/Instagrama
 * NIE ładuje się od razu — dopiero po kliknięciu przycisku (main.js), bo wczytuje treści i cookies Meta.
 * `embed` = { kind, src } wyliczone po stronie serwera (functions/_lib/social.js).
 */
export function renderPosts(posts) {
  return posts
    .map((p, i) => {
      const link = safeUrl(p.link_url);
      const kind = p.link_kind;
      const img = p.image && p.image.url
        ? `<figure class="post__img">${mediaImg(p.image, 'post')}</figure>`
        : '';
      const name = kind ? SOCIAL_LABEL[kind] : '';
      const embed = p.embed
        ? `<div class="post__embed" data-embed>
      <button class="btn btn--ghost btn--sm post__embed-btn" type="button" data-embed-src="${esc(p.embed.src)}" data-embed-kind="${esc(p.embed.kind)}" data-embed-ratio="${esc(p.embed.ratio || 'tall')}" aria-controls="post-embed-${i}">Pokaż oryginalny post z ${p.embed.kind === 'instagram' ? 'Instagrama' : 'Facebooka'}</button>
      <p class="post__embed-note">Po kliknięciu wczytam post z serwisu ${SOCIAL_LABEL[p.embed.kind]} (Meta), który może zapisać w Twojej przeglądarce pliki cookie. <a href="/polityka-prywatnosci#osadzenia">Więcej</a></p>
      <div class="post__embed-box" id="post-embed-${i}" hidden></div>
    </div>`
        : '';
      return `
<article class="post reveal${img ? '' : ' post--text'}">
  ${img}
  <div class="post__body">
    <p class="post__meta"><time datetime="${esc(p.published_on)}">${esc(plDate(p.published_on))}</time>${name ? `<span class="post__src post__src--${kind}">${name}</span>` : ''}</p>
    <h3 class="post__title">${esc(p.title)}</h3>
    ${p.body ? `<div class="post__text" data-post-text>${paragraphs(p.body)}</div>` : ''}
    ${embed}
    ${link ? `<p class="post__actions"><a class="link-arrow" href="${esc(link)}" target="_blank" rel="noopener noreferrer nofollow">${name ? `Zobacz na ${kind === 'instagram' ? 'Instagramie' : 'Facebooku'}` : 'Czytaj więcej'}<span class="visually-hidden">: ${esc(p.title)} (otwiera się w nowej karcie)</span></a></p>` : ''}
  </div>
</article>`;
    })
    .join('');
}

// ---------- Cennik (tryb oferty „Cennik”) ----------
// Dzień w strefie Europe/Warsaw (RRRR-MM-DD) — promocja z datą „do” kończy się po tym dniu.
export const warsawDay = (d = new Date()) => d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Warsaw' });
const plShortDate = (iso) => {
  const [y, m, d] = String(iso).split('-').map(Number);
  return `${String(d).padStart(2, '0')}.${String(m).padStart(2, '0')}.${y}`;
};
/** Czy pakiet ma aktywną promocję (cena promocyjna i data „do” nie minęła). */
export function promoActive(p, today = warsawDay()) {
  return Boolean(String(p.promo_price || '').trim()) && (!p.promo_until || p.promo_until >= today);
}
/** Cena pakietu widoczna dla klienta (promocyjna, jeśli aktywna). */
export const currentPrice = (p, today) => (promoActive(p, today) ? String(p.promo_price).trim() : String(p.price || '').trim());

/** Karty pakietów. Link „Zapytaj o ten pakiet” przekazuje nazwę pakietu do formularza (/kontakt/?pakiet=…). */
export function renderPricing(items, today = warsawDay(), cta = 'Zapytaj o ten pakiet', opts = {}) {
  const hx = opts.heading === 'h4' ? 'h4' : 'h3';
  return items
    .map((p) => {
      const promo = promoActive(p, today);
      const featured = p.featured === 'yes';
      const badge = String(p.badge || '').trim() || (promo ? 'Promocja' : '');
      const lines = String(p.items || '')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const price = String(p.price || '').trim();
      const until = promo && p.promo_until ? ` do ${plShortDate(p.promo_until)}` : '';
      return `
      <li class="price-card${featured ? ' price-card--featured' : ''}${promo ? ' price-card--promo' : ''} reveal">
        ${badge ? `<p class="price-card__badge">${esc(badge)}</p>` : ''}
        <${hx} class="price-card__name">${esc(p.name)}</${hx}>
        ${
          promo
            ? `<p class="price-card__price"><span class="visually-hidden">Cena promocyjna: </span>${esc(String(p.promo_price).trim())}</p>
        <p class="price-card__old"><span class="visually-hidden">Cena regularna: </span><s>${esc(price)}</s></p>
        <p class="price-card__promo">${esc(String(p.promo_label || '').trim() || 'Promocja')}${esc(until)}</p>`
            : `<p class="price-card__price">${esc(price || 'Wycena indywidualna')}</p>`
        }
        ${p.description ? `<p class="price-card__desc">${esc(p.description)}</p>` : ''}
        ${lines.length ? `<ul class="checklist price-card__list">${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
        <a class="btn ${featured ? 'btn--primary' : 'btn--ghost'} price-card__cta" href="/kontakt/?pakiet=${encodeURIComponent(p.name)}">${esc(cta)}<span class="visually-hidden"> — ${esc(p.name)}</span></a>
      </li>`;
    })
    .join('');
}

/** „od … zł” w pierwszym ekranie: cena pierwszego opublikowanego pakietu (z promocją, jeśli aktywna). */
export function pricingFrom(items, today = warsawDay()) {
  const first = items[0];
  return first ? currentPrice(first, today) || 'Wycena indywidualna' : null;
}
