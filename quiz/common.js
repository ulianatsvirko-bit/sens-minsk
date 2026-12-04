// Shared helpers for the quiz pages. All text goes in through textContent, never innerHTML,
// because player names are typed by guests.

export const LETTERS = ['А', 'Б', 'В', 'Г'];
export const HOUSE_NAMES = { gryffindor: 'Гриффиндор', slytherin: 'Слизерин', ravenclaw: 'Когтевран', hufflepuff: 'Пуффендуй' };

/** Small element builder: h('div', { class: 'x', dataset: { house } }, 'text', child) */
export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key === 'style') node.style.cssText = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export const houseDot = house => h('span', { class: 'house-dot', dataset: { house }, 'aria-hidden': 'true' });

// Our own simple shields in each house's colours, with its animal on top.
const CREST_ANIMALS = { gryffindor: '🦁', slytherin: '🐍', ravenclaw: '🦅', hufflepuff: '🦡' };
const SVG_NS = 'http://www.w3.org/2000/svg';
const SHIELD_PATH = 'M50 4 94 15v42c0 30-19 48-44 59C25 105 6 87 6 57V15Z';

export function houseCrest(house, size = '') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 120');
  const shield = document.createElementNS(SVG_NS, 'path');
  shield.setAttribute('d', SHIELD_PATH);
  shield.setAttribute('class', 'crest-shield');
  const band = document.createElementNS(SVG_NS, 'path');
  band.setAttribute('d', 'M6 40h88v18H6Z');
  band.setAttribute('class', 'crest-band');
  svg.append(shield, band);
  return h('span', { class: `crest ${size}`.trim(), dataset: { house }, 'aria-hidden': 'true' }, svg, h('span', { class: 'crest-animal' }, CREST_ANIMALS[house]));
}

export async function postJSON(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message || 'Не получилось. Проверьте интернет и попробуйте ещё раз.'), { status: res.status });
  return data;
}

/**
 * Live view over Server-Sent Events. The server sends the time left, not a clock time,
 * so phones with a wrong clock still count down correctly.
 */
export function connect(url, onView, onStatus = () => {}) {
  const source = new EventSource(url, { withCredentials: true });
  source.onopen = () => onStatus('online');
  source.onerror = () => onStatus(source.readyState === EventSource.CLOSED ? 'closed' : 'reconnecting');
  source.onmessage = event => {
    const view = JSON.parse(event.data);
    if (view.question) view.question.deadline = performance.now() + view.question.remainingMs;
    onView(view);
  };
  return source;
}

/** Drives a .timer ring until the deadline; returns a stop function. */
export function runTimer(node, question, onTick = () => {}) {
  let frame = 0;
  const label = node.querySelector('span');
  const tick = () => {
    const left = Math.max(0, question.deadline - performance.now());
    const seconds = Math.ceil(left / 1000);
    node.style.setProperty('--p', String(left / question.limitMs));
    if (label.textContent !== String(seconds)) { label.textContent = String(seconds); onTick(seconds); }
    node.classList.toggle('is-low', seconds <= 5);
    if (left > 0) frame = requestAnimationFrame(tick);
  };
  tick();
  return () => cancelAnimationFrame(frame);
}

export const timerNode = () => h('div', { class: 'timer', role: 'timer', 'aria-live': 'off' }, h('span'));

export const plural = (n, one, few, many) => {
  const m10 = n % 10; const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
};

export const points = n => `${n.toLocaleString('ru-RU')} ${plural(n, 'очко', 'очка', 'очков')}`;
