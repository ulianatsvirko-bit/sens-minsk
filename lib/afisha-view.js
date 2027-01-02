// Afisha list: audience filters, the nearest event on top, compact rows below.
import { escapeHtml, formatPrice, safeImageUrl } from './home-events.js';
import { ageText, dateParts, eventSlots, typeName } from './event-view.js';

export const AUDIENCES = {
  family: 'Всей семьёй',
  adults: 'Взрослым',
  kids: 'Детям и подросткам',
  teachers: 'Хореографам'
};

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const WEEKDAYS_SHORT = { понедельник: 'пн', вторник: 'вт', среда: 'ср', четверг: 'чт', пятница: 'пт', суббота: 'сб', воскресенье: 'вс' };
const EARLY_PRICE = new RegExp(`^(\\d+) BYN до (\\d{1,2}) (${MONTHS.join('|')})(?: включительно)?; (\\d+) BYN(?: .*)?$`, 'i');
const PREPAID_PRICE = /^(\d+) BYN при предоплате; (\d+) BYN(?: .*)?$/i;
const pad = (value) => String(value).padStart(2, '0');

export function filterByAudience(events, audience) {
  return Object.hasOwn(AUDIENCES, audience) ? events.filter((event) => (event.audience || []).includes(audience)) : events;
}

/** Audiences that have at least one event, in menu order. */
export function usedAudiences(events) {
  return Object.keys(AUDIENCES).filter((key) => filterByAudience(events, key).length);
}

/** "20 BYN до 5 января включительно; 25 BYN в день …" → 20 BYN + "до 5 января, потом 25"; after the deadline → 25 BYN. */
export function splitPrice(event, today) {
  const price = String(event.price ?? '').trim();
  const early = price.match(EARLY_PRICE);
  if (early) {
    const month = MONTHS.indexOf(early[3].toLowerCase()) + 1;
    const [eventYear, eventMonth] = event.date.split('-').map(Number);
    const deadline = `${month > eventMonth ? eventYear - 1 : eventYear}-${pad(month)}-${pad(early[2])}`;
    return today > deadline
      ? { now: `${early[4]} BYN`, rest: '' }
      : { now: `${early[1]} BYN`, rest: `до ${early[2]} ${early[3]}, потом ${early[4]}` };
  }
  const prepaid = price.match(PREPAID_PRICE);
  if (prepaid) return { now: `${prepaid[1]} BYN`, rest: `при предоплате, в день события ${prepaid[2]}` };
  return price ? { now: formatPrice(price), rest: '' } : { now: '', rest: formatPrice('') };
}

/** "Завтра, 3 января" for the next two days, "6 января, ср" otherwise. */
export function dayLabel(dateKey, today) {
  const { long, weekday } = dateParts(dateKey);
  const days = Math.round((Date.parse(`${dateKey}T00:00Z`) - Date.parse(`${today}T00:00Z`)) / 86_400_000);
  if (days === 0) return `Сегодня, ${long}`;
  if (days === 1) return `Завтра, ${long}`;
  return `${long}, ${WEEKDAYS_SHORT[weekday]}`;
}

const startTimes = (event) => eventSlots(event).map((slot) => slot.time).filter(Boolean).join(' и ');
const kindText = (event) => [typeName(event.type), ageText(event).replaceAll(' / ', ' и ')].filter(Boolean).join(' · ');

function cardParts(event, today) {
  const price = splitPrice(event, today);
  return {
    url: `event?id=${encodeURIComponent(String(event.id ?? ''))}`,
    image: escapeHtml(safeImageUrl(event.image)),
    title: escapeHtml(event.shortTitle || event.title || 'Событие'),
    kind: escapeHtml(kindText(event)),
    summary: escapeHtml(event.summary || ''),
    day: escapeHtml(dayLabel(event.date, today)),
    time: escapeHtml(startTimes(event)),
    price: `<p class="af-price">${price.now ? `<b>${escapeHtml(price.now)}</b> ` : ''}${price.rest ? `<span>${escapeHtml(price.rest)}</span>` : ''}</p>`
  };
}

const registerButton = (url) => `<a class="btn btn--signal" href="${url}#register">Записаться <span aria-hidden="true">→</span></a>`;

export function renderNextEvent(event, today) {
  const { url, image, title, kind, summary, day, time, price } = cardParts(event, today);
  return `<article class="af-next"><a class="listing__image" href="${url}" tabindex="-1" aria-hidden="true"><img src="${image}" alt="" width="800" height="1000" fetchpriority="high" decoding="async"></a>`
    + `<div class="af-next__main"><p class="af-when">${day}${time ? ` · ${time}` : ''}</p><h2><a href="${url}">${title}</a></h2><p class="meta">${kind}</p></div>`
    + `<div class="af-next__more">${summary ? `<p class="af-note">${summary}</p>` : ''}${price}${registerButton(url)}</div></article>`;
}

export function renderEventRow(event, today) {
  const { url, image, title, kind, summary, day, time, price } = cardParts(event, today);
  const parts = dateParts(event.date);
  return `<li class="af-row"><p class="af-row__date" aria-hidden="true"><b>${parts.day}</b><span>${parts.long.split(' ')[1]}</span><span>${parts.weekday}</span></p>`
    + `<span class="listing__image"><img src="${image}" alt="" width="800" height="1000" loading="lazy" decoding="async"></span>`
    + `<div class="af-row__body"><p class="af-when"><span class="af-when__day">${day}${time ? ' · ' : ''}</span>${time}</p><h3><a href="${url}">${title}</a></h3>`
    + `<p class="af-note"><strong>${kind}</strong>${summary ? `<br>${summary}` : ''}</p>${price}</div>${registerButton(url)}</li>`;
}

export function renderAfisha(events, today) {
  const [next, ...others] = events;
  if (!next) return '';
  return renderNextEvent(next, today) + (others.length ? `<ol class="af-rows">${others.map((event) => renderEventRow(event, today)).join('')}</ol>` : '');
}
