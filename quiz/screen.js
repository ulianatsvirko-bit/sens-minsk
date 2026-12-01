import { connect, h, HOUSE_NAMES, houseDot, LETTERS, plural, runTimer, timerNode } from './common.js';

const app = document.getElementById('app');
const crumb = document.getElementById('crumb');
const netEl = document.getElementById('net');
const joinUrl = `${location.origin}/quiz`;

let stopTimer = () => {};
let renderedKey = '';
let audio = null;

/* ---------- sound: soft ticks for the last five seconds, a low tone when time is up ---------- */

document.getElementById('sound').addEventListener('click', event => {
  audio = audio ? null : new AudioContext();
  event.currentTarget.textContent = audio ? 'Выключить звук' : 'Включить звук';
});
document.getElementById('full').addEventListener('click', () => {
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
});

function beep(freq, length = 0.09, volume = 0.08) {
  if (!audio) return;
  const osc = audio.createOscillator(); const gain = audio.createGain();
  osc.frequency.value = freq; osc.type = 'sine';
  gain.gain.setValueAtTime(volume, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + length);
  osc.connect(gain).connect(audio.destination); osc.start(); osc.stop(audio.currentTime + length);
}
const onTick = seconds => { if (seconds > 0 && seconds <= 5) beep(880); if (seconds === 0) beep(220, 0.6, 0.12); };

/* ---------- rendering ---------- */

function screen(...children) {
  stopTimer();
  app.replaceChildren(...children);
}

function render(view) {
  crumb.textContent = view.round ? `Раунд ${view.round.number} · ${view.round.title}` : 'Кино + квиз';
  // Re-render on every change of step; within a step only the live counters update.
  const key = `${view.gameId}|${view.phase}|${view.stepIndex}|${view.question?.locked}`;
  if (key === renderedKey) return updateLive(view);
  renderedKey = key;
  const views = { lobby, round, question, reveal, leaderboard, final };
  (views[view.phase] || lobby)(view);
}

function updateLive(view) {
  const answered = document.getElementById('answered');
  if (answered && view.question) answered.textContent = answeredText(view);
  if (view.phase === 'lobby') lobbyNames(view);
}

const answeredText = view => `Ответили ${view.question.answeredCount} из ${view.playersCount}`;

function qrCode() {
  const box = h('div', { class: 'qr', 'aria-label': `QR-код: ${joinUrl}` });
  if (window.qrcode) {
    const qr = window.qrcode(0, 'M'); qr.addData(joinUrl); qr.make();
    // Library-generated SVG from our own URL, not user input.
    box.innerHTML = qr.createSvgTag({ cellSize: 8, margin: 0, scalable: true });
  } else {
    box.append(h('span', { style: 'color:#050505;font-weight:800;text-align:center' }, 'Откройте ссылку справа'));
  }
  return box;
}

function lobby(view) {
  screen(h('section', { class: 'lobby rise' },
    h('div', { class: 'col' },
      h('span', { class: 'tag meta', style: 'align-self:flex-start;font-size:1.2rem' }, 'Квиз'),
      h('h1', { class: 'beni' }, 'Гарри', h('br'), 'Поттер'),
      h('p', { class: 'sub' }, 'и философский камень'),
      h('div', { class: 'join' }, qrCode(),
        h('div', {}, h('p', { class: 'meta pink', style: 'font-size:1.2rem' }, 'Наведите камеру'), h('p', { class: 'url' }, joinUrl.replace(/^https?:\/\//, '')),
          h('p', { class: 'how' }, 'Командой или самостоятельно. Выберите факультет: в конце узнаем, чей он лучший.')))),
    h('div', { class: 'col' },
      h('p', { class: 'meta muted', style: 'font-size:1.2rem' }, 'Уже в игре'),
      h('div', { class: 'count', id: 'count' }),
      h('div', { class: 'names', id: 'names' }))));
  lobbyNames(view);
}

function lobbyNames(view) {
  const count = document.getElementById('count'); const names = document.getElementById('names');
  if (!count || !names) return;
  count.textContent = String(view.playersCount);
  const chips = (view.lobby || []).slice().reverse().map(p => h('span', { class: 'chip pop' }, houseDot(p.house), p.name));
  if (names.childElementCount !== chips.length) names.replaceChildren(...chips);
}

function round(view) {
  const r = view.round;
  screen(h('section', { class: 'intro rise' },
    h('div', { class: 'num', 'aria-hidden': 'true' }, String(r.number).padStart(2, '0')),
    h('p', { class: 'meta pink', style: 'font-size:1.3rem' }, `Раунд ${r.number} из ${r.total} · ${r.size} ${plural(r.size, 'вопрос', 'вопроса', 'вопросов')} · ${r.time} секунд на ответ`),
    h('h1', { class: 'beni' }, r.title),
    h('p', {}, r.subtitle),
    r.multiplier > 1 ? h('p', { class: 'tag', style: 'margin-top:2rem;font-size:1.6rem' }, `Очки ×${r.multiplier}`) : null));
}

function optionTiles(view, revealed) {
  const q = view.question;
  const total = revealed ? Math.max(1, revealed.stats.reduce((a, b) => a + b, 0)) : 1;
  return h('div', { class: 'options grid' }, q.options.map((text, i) => {
    const cls = revealed ? (i === revealed.answer ? ' is-correct' : ' is-wrong') : '';
    const bar = h('span', { class: 'bar' });
    if (revealed) requestAnimationFrame(() => { bar.style.width = `${(revealed.stats[i] / total) * 100}%`; });
    return h('div', { class: `option${cls}` }, bar, h('span', { class: 'letter' }, LETTERS[i]), h('span', { class: 'label' }, text),
      revealed ? h('span', { class: 'count' }, revealed.stats[i]) : null);
  }));
}

function question(view) {
  const q = view.question;
  const timer = timerNode();
  screen(h('section', { class: 'col rise', style: 'flex:1' },
    h('div', { class: 'qtop' },
      h('div', {}, h('p', { class: 'meta muted', style: 'font-size:1.2rem' }, `Вопрос ${q.number} из ${q.total}`), h('p', { class: 'qtext' }, q.text)),
      timer),
    optionTiles(view, null),
    h('div', { class: 'foot' }, h('span', { id: 'answered' }, answeredText(view)), h('span', { class: 'pink' }, q.locked ? 'Время вышло' : ''))));
  if (q.locked) timer.querySelector('span').textContent = '0';
  else stopTimer = runTimer(timer, q, onTick);
}

function reveal(view) {
  const q = view.question; const r = view.reveal;
  screen(h('section', { class: 'col rise', style: 'flex:1' },
    h('div', { class: 'qtop' }, h('div', {}, h('p', { class: 'meta pink', style: 'font-size:1.2rem' }, `Ответ на вопрос ${q.number}`), h('p', { class: 'qtext' }, q.text))),
    optionTiles(view, r),
    h('div', { class: 'foot', style: 'align-items:flex-start;gap:3rem' },
      h('p', { class: 'fact' }, r.fact),
      r.fastest ? h('p', { style: 'text-align:right' }, h('span', { class: 'meta muted', style: 'display:block;font-size:1rem' }, 'Быстрее всех'), `${r.fastest.name} · ${String(r.fastest.seconds).replace('.', ',')} с`) : null)));
}

function cup(view) {
  const max = Math.max(1, ...view.houses.map(x => x.average));
  return h('div', { class: 'cup' }, view.houses.map(house => h('div', { class: 'row', dataset: { house: house.id } },
    h('b', {}, houseDot(house.id), h('span', {}, HOUSE_NAMES[house.id]), h('span', {}, house.average)),
    h('div', { class: 'track' }, h('div', { class: 'fill', style: `width:${(house.average / max) * 100}%` })))));
}

function leaderboard(view) {
  screen(h('section', { class: 'table rise' },
    h('div', { class: 'col' },
      h('p', { class: 'meta pink', style: 'font-size:1.2rem' }, `Итоги раунда ${view.round.number}`),
      h('h2', { class: 'beni' }, 'Таблица'),
      h('ol', { class: 'rows' }, view.board.map((row, i) => h('li', { class: 'rise', style: `animation-delay:${i * 60}ms` },
        h('span', { class: 'place' }, row.rank), houseDot(row.house), row.name,
        h('span', { class: 'kind' }, row.kind === 'team' ? 'команда' : 'соло'),
        h('span', { class: 'pts' }, row.score.toLocaleString('ru-RU')))))),
    h('div', { class: 'col' },
      h('p', { class: 'meta muted', style: 'font-size:1.2rem' }, 'Средний балл игрока'),
      h('h2', { class: 'beni' }, 'Кубок факультетов'),
      cup(view))));
}

function final(view) {
  const [first, second, third] = view.board;
  const step = (row, place, cls = '') => h('div', { class: `step ${cls} pop`, style: `animation-delay:${(3 - place) * 400}ms` },
    h('div', { class: 'place' }, place),
    row ? h('div', { class: 'who' }, houseDot(row.house), row.name) : h('div', { class: 'who muted' }, '—'),
    row ? h('div', { class: 'pts' }, `${row.score.toLocaleString('ru-RU')} очков`) : null);
  const top = view.houses[0];
  screen(h('section', { class: 'col rise', style: 'flex:1' },
    h('p', { class: 'meta pink', style: 'font-size:1.2rem' }, 'Финал'),
    h('h2', { class: 'beni', style: 'font-size:7rem' }, 'Победители'),
    h('div', { class: 'podium' }, step(second, 2), step(first, 1, 'first'), step(third, 3)),
    top?.players ? h('p', { class: 'winner', dataset: { house: top.id } }, houseDot(top.id), `Кубок факультетов забирает ${HOUSE_NAMES[top.id]}`) : null));
}

connect('/api/quiz/stream?role=screen', render, status => { netEl.hidden = status === 'online'; });
