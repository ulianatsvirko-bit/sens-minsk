import { localDateKey } from './lib/home-events.js';
import { AUDIENCES, filterByAudience, renderAfisha, usedAudiences } from './lib/afisha-view.js';
import { renderListing, renderPastCard, splitEvents, useImageFallback } from './lib/event-view.js?v=20270102-1';
import { initNotify } from './notify.js';

const EMPTY_UPCOMING = `
  <div class="afisha-empty">
    <div>
      <h3>Собираем афишу на ближайшие недели</h3>
      <p>Новые события появятся здесь и в Instagram. Расскажите, что хотите увидеть в СЭНС, — напишем, когда это случится.</p>
    </div>
    <div class="afisha-empty__actions">
      <button class="btn btn--signal" type="button" data-notify="Афиша СЭНС">Оставить пожелание <span aria-hidden="true">→</span></button>
      <a class="btn btn--quiet" href="https://www.instagram.com/senseminsk/" target="_blank" rel="noopener">Instagram ↗</a>
    </div>
  </div>`;

const PAST_SHOWCASE_SIZE = 6;

/** Nothing scheduled yet: a slim notice, then recent events as photo cards. */
function emptyWithPast(past) {
  return `
  <div class="afisha-empty afisha-empty--slim">
    <p><b>Новые события скоро.</b> Оставьте контакт — напишем первыми.</p>
    <div class="afisha-empty__actions">
      <button class="btn btn--signal" type="button" data-notify="Афиша СЭНС">Узнавать о новых событиях <span aria-hidden="true">→</span></button>
      <a class="btn btn--quiet" href="https://www.instagram.com/senseminsk/" target="_blank" rel="noopener">Instagram ↗</a>
    </div>
  </div>
  <h3 class="past-grid__title">Так было недавно</h3>
  <ol class="past-grid">${past.map(renderPastCard).join('')}</ol>
  <a class="link-arrow" href="events?view=past">Все прошедшие события <span aria-hidden="true">→</span></a>`;
}

const params = new URLSearchParams(location.search);
const today = localDateKey();
const isPastView = params.get('view') === 'past';
const list = document.querySelector('[data-list]');
const filters = document.querySelector('[data-filters]');
const state = { audience: Object.hasOwn(AUDIENCES, params.get('for') || '') ? params.get('for') : '', upcoming: [], past: [] };

function renderHead() {
  const link = document.querySelector('[data-view-link]');
  document.getElementById('afisha-title').textContent = isPastView ? 'Так было' : 'Афиша';
  link.textContent = isPastView ? 'Ближайшие' : 'Прошедшие';
  link.href = isPastView ? 'events' : 'events?view=past';
}

function renderFilters() {
  const used = usedAudiences(state.upcoming);
  const keys = ['', ...Object.keys(AUDIENCES).filter((key) => used.includes(key) || key === state.audience)];
  filters.hidden = isPastView || keys.length < 2;
  filters.innerHTML = keys.map((key) => `<button type="button" data-audience="${key}" aria-pressed="${key === state.audience}">${AUDIENCES[key] || 'Все'}</button>`).join('');
}

function listHtml() {
  if (isPastView) {
    return state.past.length
      ? `<ol class="listings">${state.past.map((event) => renderListing(event, { past: true })).join('')}</ol>`
      : '<p class="afisha__loading">Прошедших событий пока нет.</p>';
  }
  const items = filterByAudience(state.upcoming, state.audience);
  if (items.length) return renderAfisha(items, today);
  if (state.upcoming.length) return '<p class="afisha__loading">В этом разделе пока ничего не запланировано. <button class="link-arrow" type="button" data-audience="">Показать все события</button></p>';
  return state.past.length ? emptyWithPast(state.past.slice(0, PAST_SHOWCASE_SIZE)) : EMPTY_UPCOMING;
}

function render() {
  renderFilters();
  list.innerHTML = listHtml();
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-audience]');
  if (!button) return;
  state.audience = button.dataset.audience;
  history.replaceState(null, '', state.audience ? `?for=${state.audience}` : location.pathname);
  render();
  filters.querySelector('[aria-pressed="true"]')?.focus();
});

async function load() {
  try {
    const response = await fetch('/api/events');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const { upcoming, past } = splitEvents(await response.json(), today);
    state.upcoming = upcoming;
    state.past = past;
    render();
  } catch (error) {
    console.error('Afisha failed to load:', error);
    list.innerHTML = '<p class="afisha__loading">Афиша не загрузилась. Обновите страницу или посмотрите анонсы в <a href="https://www.instagram.com/senseminsk/" target="_blank" rel="noopener">Instagram</a>.</p>';
  } finally {
    list.removeAttribute('aria-busy');
  }
}

renderHead();
useImageFallback();
initNotify();
load();
