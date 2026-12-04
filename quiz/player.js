import { connect, h, HOUSE_NAMES, houseCrest, houseDot, LETTERS, plural, points, postJSON, runTimer, timerNode } from './common.js';

const STORAGE_KEY = 'sens-quiz-player';
const app = document.getElementById('app');
const scoreEl = document.getElementById('score');
const netEl = document.getElementById('net');

let session = readSession();
let source = null;
let stopTimer = () => {};
let renderedKey = '';
let sending = false;

function readSession() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null; } catch { return null; }
}
function saveSession(value) {
  session = value;
  try { value ? localStorage.setItem(STORAGE_KEY, JSON.stringify(value)) : localStorage.removeItem(STORAGE_KEY); } catch { /* private mode: session lives in memory */ }
}

function screen(...children) {
  stopTimer();
  app.replaceChildren(...children);
}

/* ---------- registration ---------- */

function showJoin(message = '') {
  source?.close();
  netEl.hidden = true;
  renderedKey = '';
  scoreEl.textContent = '';
  const error = h('p', { class: 'error', role: 'alert' }, message);
  const submit = h('button', { class: 'cta', type: 'submit' }, 'Войти в игру');
  const form = h('form', { novalidate: true, onsubmit: async event => {
    event.preventDefault();
    const data = new FormData(form);
    submit.disabled = true; error.textContent = '';
    try {
      const joined = await postJSON('/api/quiz/join', { name: data.get('name'), kind: data.get('kind'), house: data.get('house') });
      saveSession(joined);
      start();
    } catch (err) {
      error.textContent = err.message;
      submit.disabled = false;
    }
  } },
    h('label', { class: 'field' }, h('span', { class: 'meta muted' }, 'Имя или название команды'),
      h('input', { type: 'text', name: 'name', maxlength: '30', autocomplete: 'nickname', required: true, placeholder: 'Например, Мародёры' })),
    h('fieldset', { class: 'choice two' }, h('legend', { class: 'meta muted' }, 'Как играете'),
      pick('kind', 'team', 'Командой', true), pick('kind', 'solo', 'Самостоятельно')),
    h('fieldset', { class: 'choice four' }, h('legend', { class: 'meta muted' }, 'Ваш факультет. Очки пойдут в кубок факультетов'),
      ...Object.entries(HOUSE_NAMES).map(([id, name]) => pick('house', id, name, false, id))),
    error, submit);
  screen(h('section', { class: 'rise' },
    h('span', { class: 'tag meta' }, 'Квиз'),
    h('h1', { class: 'beni' }, 'Гарри Поттер'),
    h('p', { class: 'lead' }, 'Отвечайте с телефона, вопросы будут на экране. Чем быстрее верный ответ, тем больше очков.'),
    form));
}

function pick(name, value, label, checked = false, house) {
  return h('label', { class: house ? 'pick house' : 'pick', dataset: house ? { house } : undefined },
    h('input', { type: 'radio', name, value, checked, required: true }),
    h('span', {}, house ? houseCrest(house) : null, label));
}

/* ---------- live game ---------- */

function start() {
  if (!session) return showJoin();
  source?.close();
  const query = new URLSearchParams({ role: 'player', pid: session.pid, token: session.token });
  source = connect(`/api/quiz/stream?${query}`, render, async status => {
    netEl.hidden = status === 'online';
    if (status === 'online') return;
    // A closed or failing stream may mean the host reset the game or removed this player.
    const check = await fetch(`/api/quiz/session?${new URLSearchParams({ pid: session.pid, token: session.token })}`).catch(() => null);
    if (check && check.status === 401) { saveSession(null); showJoin('Игра началась заново или вас убрали из списка. Зарегистрируйтесь ещё раз.'); }
    else if (status === 'closed') setTimeout(start, 2000);
  });
}

function render(view) {
  if (!view.me) { saveSession(null); return showJoin('Вас нет в этой игре. Зарегистрируйтесь ещё раз.'); }
  const me = view.me;
  scoreEl.textContent = view.phase === 'lobby' ? '' : points(me.score);
  const key = [view.phase, view.stepIndex, me.answered, view.question?.locked, me.score].join('|');
  if (key === renderedKey) return;
  renderedKey = key;
  const views = { lobby, round, question, reveal, leaderboard, final };
  (views[view.phase] || lobby)(view, me);
}

const meLine = me => h('p', { class: 'meta', style: 'display:flex;gap:8px;align-items:center' }, houseDot(me.house), HOUSE_NAMES[me.house], ' · ', me.kind === 'team' ? 'команда' : 'самостоятельно');

function lobby(view, me) {
  screen(h('section', { class: 'center rise' },
    h('div', { class: 'pop', style: 'margin-bottom:18px' }, houseCrest(me.house, 'large')),
    meLine(me),
    h('h1', { class: 'beni' }, me.name),
    h('p', { class: 'lead' }, 'Вы в игре. Смотрите на экран: скоро начнём.'),
    h('p', { class: 'state' }, `В игре ${view.playersCount} ${plural(view.playersCount, 'участник', 'участника', 'участников')}`)));
}

function round(view) {
  const r = view.round;
  screen(h('section', { class: 'center pop' },
    h('p', { class: 'meta pink' }, `Раунд ${r.number} из ${r.total}`),
    h('h1', { class: 'beni' }, r.title),
    h('p', { class: 'lead' }, r.subtitle),
    r.multiplier > 1 ? h('p', { class: 'tag meta', style: 'margin-top:18px' }, `Очки ×${r.multiplier}`) : null));
}

function question(view, me) {
  const q = view.question;
  const timer = timerNode();
  const buttons = q.options.map((option, i) => h('button', {
    class: `option${me.choice === i ? ' is-picked' : ''}`, type: 'button', disabled: me.answered || q.locked,
    onclick: () => answer(i, buttons),
  }, h('span', { class: 'letter' }, LETTERS[i]), h('span', { class: 'label' }, option)));
  const state = me.answered ? 'Ответ принят. Ждём остальных' : q.locked ? 'Время вышло' : 'Выберите ответ';
  screen(h('section', { class: 'rise' },
    h('div', { class: 'qhead' }, h('p', { class: 'meta muted' }, `Вопрос ${q.number} из ${q.total}`), timer),
    h('p', { class: 'qtext' }, q.text),
    h('div', { class: 'options' }, buttons),
    h('p', { class: 'state', id: 'state' }, state)));
  if (!q.locked) stopTimer = runTimer(timer, q);
  else timer.querySelector('span').textContent = '0';
}

async function answer(choice, buttons) {
  if (sending) return;
  sending = true;
  buttons.forEach((button, i) => { button.disabled = true; button.classList.toggle('is-picked', i === choice); });
  navigator.vibrate?.(30);
  try {
    await postJSON('/api/quiz/answer', { pid: session.pid, token: session.token, choice });
    document.getElementById('state').textContent = 'Ответ принят. Ждём остальных';
  } catch (err) {
    document.getElementById('state').textContent = err.message;
    if (err.status !== 409) buttons.forEach(button => { button.disabled = false; });
  } finally { sending = false; }
}

function reveal(view, me) {
  const q = view.question;
  const r = me.result;
  const good = r?.correct;
  const title = good ? `+${r.points}` : me.answered ? 'Мимо' : 'Без ответа';
  const note = good ? (r.bonus ? `Серия из ${me.streak} верных подряд: бонус +${r.bonus}` : 'Верно!') : `Правильно: ${LETTERS[view.reveal.answer]}. ${q.options[view.reveal.answer]}`;
  screen(h('section', { class: 'rise' },
    h('p', { class: 'meta muted' }, `Вопрос ${q.number} из ${q.total}`),
    h('div', { class: `result pop${good ? ' good' : ''}` }, h('div', { class: 'beni' }, title), h('p', {}, note)),
    h('p', { class: 'lead' }, view.reveal.fact),
    h('p', { class: 'state' }, `Вы на ${me.rank} месте`)));
}

function leaderboard(view, me) {
  screen(h('section', { class: 'center rise' },
    h('p', { class: 'meta pink' }, `Итоги раунда ${view.round.number}`),
    h('div', { class: 'big' }, `${me.rank}`),
    h('p', { class: 'lead' }, `место из ${view.playersCount}. У вас ${points(me.score)}.`),
    h('p', { class: 'state' }, 'Смотрите таблицу на экране')));
}

function final(view, me) {
  screen(h('section', { class: 'rise' },
    h('p', { class: 'meta pink' }, 'Финал'),
    h('h1', { class: 'beni' }, me.rank <= 3 ? 'Вы на пьедестале!' : 'Спасибо за игру!'),
    h('p', { class: 'lead' }, `${me.rank} место, ${points(me.score)}.`),
    h('ol', { class: 'podium' }, view.board.map(row => h('li', {}, h('span', { class: 'place' }, row.rank), houseDot(row.house), row.name, h('span', { class: 'muted', style: 'margin-left:auto' }, row.score)))),
    h('p', { class: 'state' }, `Кубок факультетов: ${HOUSE_NAMES[view.houses[0].id]}`)));
}

start();
