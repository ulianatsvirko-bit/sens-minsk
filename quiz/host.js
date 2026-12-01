import { connect, h, houseDot, LETTERS, postJSON, runTimer, timerNode } from './common.js';

const app = document.getElementById('app');
let stopTimer = () => {};
let current = null;
let busy = false;

// Short prompts for the host. The full script with jokes and transitions is in the printed scenario.
const PROMPTS = {
  lobby: 'Попросите навести камеру на QR-код на экране, ввести имя или название команды и выбрать факультет. Когда список перестанет расти, жмите «Далее».',
  round: 'Объявите раунд и правило по времени. Жмите «Далее», чтобы открыть первый вопрос.',
  question: 'Прочитайте вопрос и варианты вслух. Таймер идёт сам. Когда время выйдет или все ответят, жмите «Далее» — покажется ответ.',
  reveal: 'Назовите правильный ответ и прочитайте факт. Похвалите самого быстрого.',
  leaderboard: 'Зачитайте тройку лидеров и кубок факультетов. Напомните, что дальше.',
  final: 'Награждение: третье место, второе, первое. Потом кубок факультетов. Скачайте результаты.',
};

async function boot() {
  const auth = await fetch('/api/auth/session', { credentials: 'same-origin' }).catch(() => null);
  if (!auth || !auth.ok) return showLogin();
  connect('/api/quiz/host/stream', view => { current = view; render(view); }, status => {
    if (status === 'closed') setTimeout(boot, 2000);
  });
}

function showLogin(message = '') {
  const error = h('p', { class: 'error', role: 'alert' }, message);
  const form = h('form', { onsubmit: async event => {
    event.preventDefault();
    const data = new FormData(form);
    try { await postJSON('/api/auth/login', { login: data.get('login'), password: data.get('password') }); boot(); }
    catch (err) { error.textContent = err.message; }
  } },
    h('input', { name: 'login', autocomplete: 'username', placeholder: 'Логин', required: true }),
    h('input', { name: 'password', type: 'password', autocomplete: 'current-password', placeholder: 'Пароль', required: true }),
    error, h('button', { class: 'next', type: 'submit', style: 'position:static' }, 'Войти'));
  app.replaceChildren(h('section', { class: 'card rise' }, h('p', { class: 'now' }, 'Вход'), h('p', { class: 'say' }, 'Тот же логин и пароль, что в админке сайта.'), form));
}

async function next() {
  if (busy || !current) return;
  busy = true;
  try { await postJSON('/api/quiz/host/next', { from: current.stepIndex }); }
  catch (err) { alert(err.message); }
  finally { busy = false; }
}

function render(view) {
  stopTimer();
  const host = view.host;
  const nextButton = h('button', { class: 'next', type: 'button', disabled: host.isLast, onclick: next },
    host.isLast ? 'Игра окончена' : 'Далее →', h('small', {}, host.isLast ? 'Можно скачать результаты' : host.next));
  app.replaceChildren(...[
    h('section', { class: 'card' },
      h('p', { class: 'meta muted' }, `Шаг ${view.stepIndex + 2} из ${view.totalSteps + 1} · игроков: ${view.playersCount}`),
      h('p', { class: 'now' }, host.current),
      h('p', { class: 'say' }, PROMPTS[view.phase] || '')),
    nextButton,
    view.question ? questionCard(view) : null,
    view.phase === 'round' ? h('section', { class: 'card' }, h('p', { class: 'q' }, view.round.subtitle), h('p', { class: 'say' }, `${view.round.size} вопросов, ${view.round.time} секунд на ответ${view.round.multiplier > 1 ? ', очки удваиваются' : ''}.`)) : null,
    playersCard(view),
    toolsCard(),
  ].filter(Boolean));
}

function questionCard(view) {
  const q = view.question; const answer = view.host.answer;
  const timer = timerNode();
  const card = h('section', { class: 'card' },
    h('div', { class: 'row' }, h('p', { class: 'meta muted' }, `Вопрос ${q.number} из ${q.total}`), view.phase === 'question' ? timer : null),
    h('p', { class: 'q' }, q.text),
    h('div', { class: 'options' }, q.options.map((text, i) => h('div', { class: `option${i === answer ? ' is-correct' : ''}` },
      h('span', { class: 'letter' }, LETTERS[i]), h('span', { class: 'label' }, text),
      view.reveal ? h('span', { class: 'count' }, view.reveal.stats[i]) : null))),
    h('p', { class: 'say', style: 'margin-top:14px' }, h('b', {}, 'Факт: '), view.host.fact),
    h('div', { class: 'live' }, h('span', { class: 'meta' }, `Ответили ${q.answeredCount} из ${view.playersCount}`),
      view.reveal?.fastest ? h('span', { class: 'meta pink' }, `Быстрее всех: ${view.reveal.fastest.name}`) : null));
  if (view.phase === 'question' && !q.locked) stopTimer = runTimer(timer, q);
  else if (view.phase === 'question') timer.querySelector('span').textContent = '0';
  return card;
}

function playersCard(view) {
  const players = view.host.players;
  return h('section', { class: 'card' },
    h('div', { class: 'row' }, h('p', { class: 'meta' }, 'Игроки и очки'), h('span', { class: 'meta muted' }, players.length)),
    players.length ? h('ol', { class: 'players' }, players.map(p => h('li', {},
      h('span', { class: 'meta pink', style: 'width:2em' }, p.rank), houseDot(p.house), p.name,
      h('span', { class: 'pts' }, p.score),
      h('button', { class: 'ghost', type: 'button', title: 'Убрать игрока', 'aria-label': `Убрать ${p.name}`, onclick: () => kick(p) }, '✕'))))
      : h('p', { class: 'say muted' }, 'Пока никого.'));
}

async function kick(player) {
  if (!confirm(`Убрать «${player.name}» из игры? Его очки пропадут.`)) return;
  try { await postJSON('/api/quiz/host/kick', { id: player.id }); } catch (err) { alert(err.message); }
}

function toolsCard() {
  return h('section', { class: 'card' },
    h('p', { class: 'meta', style: 'margin-bottom:12px' }, 'Инструменты'),
    h('div', { class: 'tools' },
      h('a', { class: 'ghost', href: '/api/quiz/host/results.csv', download: true, style: 'color:inherit;text-decoration:none' }, 'Скачать результаты (CSV)'),
      h('button', { class: 'ghost danger', type: 'button', onclick: reset }, 'Начать игру заново')));
}

async function reset() {
  if (!confirm('Начать новую игру? Текущая сохранится в архив, все игроки должны будут зарегистрироваться заново.')) return;
  try { await postJSON('/api/quiz/host/reset', {}); } catch (err) { alert(err.message); }
}

boot();
