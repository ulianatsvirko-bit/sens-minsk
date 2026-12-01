// Pure quiz game logic: no I/O, no timers. Every change returns a new game object.
// Scores are derived from answers and only count questions that have already been revealed,
// so a phone never shows whether an answer was right before the projector does.
import crypto from 'node:crypto';

export const BASE_POINTS = 1000;
export const GRACE_MS = 1500;
export const MAX_PLAYERS = 150;
export const NAME_MAX = 30;
const STREAK_FROM = 3;
const STREAK_BONUS = 100;
const KINDS = ['team', 'solo'];

export class QuizError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

/** @returns {Array<{type:'round'|'question'|'reveal'|'leaderboard'|'final', roundId:string, qid?:string}>} */
export function buildSteps(rounds) {
  const steps = [];
  rounds.forEach((round, i) => {
    steps.push({ type: 'round', roundId: round.id });
    for (const q of round.questions) {
      steps.push({ type: 'question', roundId: round.id, qid: q.id });
      steps.push({ type: 'reveal', roundId: round.id, qid: q.id });
    }
    steps.push({ type: i === rounds.length - 1 ? 'final' : 'leaderboard', roundId: round.id });
  });
  return steps;
}

export function buildLookup(rounds) {
  const map = new Map();
  let number = 0;
  for (const round of rounds) {
    round.questions.forEach((question, index) => {
      number += 1;
      map.set(question.id, { question, round, index, number });
    });
  }
  return { map, total: number };
}

export function createGame(now, id = crypto.randomBytes(6).toString('hex')) {
  return { id, createdAt: now, stepIndex: -1, questionStartedAt: null, players: [], answers: {} };
}

const normalName = name => name.toLocaleLowerCase('ru').replace(/\s+/g, ' ').trim();

export function cleanName(value) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
}

export function addPlayer(game, input, houses, now) {
  const name = cleanName(input?.name);
  const kind = KINDS.includes(input?.kind) ? input.kind : null;
  const house = houses.some(h => h.id === input?.house) ? input.house : null;
  if (name.length < 2) throw new QuizError('Введите имя или название команды (от 2 символов).');
  if (!kind) throw new QuizError('Выберите: команда или самостоятельно.');
  if (!house) throw new QuizError('Выберите факультет.');
  if (game.players.length >= MAX_PLAYERS) throw new QuizError('Игра заполнена.', 409);
  if (game.players.some(p => normalName(p.name) === normalName(name))) throw new QuizError('Такое имя уже занято, добавьте что-нибудь своё.', 409);
  const player = {
    id: crypto.randomBytes(6).toString('hex'),
    token: crypto.randomBytes(18).toString('base64url'),
    name, kind, house, joinedAt: now,
  };
  return { game: { ...game, players: [...game.players, player] }, player };
}

export function removePlayer(game, playerId) {
  const answers = Object.fromEntries(Object.entries(game.answers).map(([qid, byPlayer]) => {
    const { [playerId]: _removed, ...rest } = byPlayer;
    return [qid, rest];
  }));
  return { ...game, players: game.players.filter(p => p.id !== playerId), answers };
}

export function findPlayer(game, playerId, token) {
  const player = game.players.find(p => p.id === playerId);
  if (!player || !token || player.token.length !== String(token).length) return null;
  return crypto.timingSafeEqual(Buffer.from(player.token), Buffer.from(String(token))) ? player : null;
}

export const currentStep = (game, steps) => (game.stepIndex >= 0 ? steps[game.stepIndex] : { type: 'lobby' });

export function advance(game, steps, now) {
  if (game.stepIndex >= steps.length - 1) return game;
  const stepIndex = game.stepIndex + 1;
  const isQuestion = steps[stepIndex].type === 'question';
  return { ...game, stepIndex, questionStartedAt: isQuestion ? now : game.questionStartedAt };
}

export function questionTiming(game, step, lookup, now) {
  const { round } = lookup.map.get(step.qid);
  const limitMs = round.time * 1000;
  const deadline = game.questionStartedAt + limitMs;
  return { limitMs, deadline, remainingMs: Math.max(0, deadline - now), locked: now > deadline + GRACE_MS };
}

export function submitAnswer(game, steps, lookup, playerId, choice, now) {
  const step = currentStep(game, steps);
  if (step.type !== 'question') throw new QuizError('Сейчас нет открытого вопроса.', 409);
  const { question } = lookup.map.get(step.qid);
  if (!Number.isInteger(choice) || choice < 0 || choice >= question.options.length) throw new QuizError('Такого варианта нет.');
  const timing = questionTiming(game, step, lookup, now);
  if (timing.locked) throw new QuizError('Время вышло.', 409);
  const byPlayer = game.answers[step.qid] || {};
  if (byPlayer[playerId]) throw new QuizError('Ответ уже принят.', 409);
  const ms = Math.min(timing.limitMs, Math.max(0, now - game.questionStartedAt));
  return { ...game, answers: { ...game.answers, [step.qid]: { ...byPlayer, [playerId]: { choice, ms } } } };
}

export function revealedQids(game, steps) {
  return steps.slice(0, game.stepIndex + 1).filter(s => s.type === 'reveal').map(s => s.qid);
}

export function answerPoints(answer, question, round) {
  if (!answer || answer.choice !== question.answer) return 0;
  const limitMs = round.time * 1000;
  const speed = 0.5 + 0.5 * Math.max(0, (limitMs - answer.ms) / limitMs);
  return Math.round(BASE_POINTS * round.multiplier * speed);
}

/** Totals per player over revealed questions, best first. */
export function scoreBoard(game, steps, lookup) {
  const qids = revealedQids(game, steps);
  const rows = game.players.map(player => {
    let score = 0; let correct = 0; let streak = 0; let last = null;
    for (const qid of qids) {
      const { question, round } = lookup.map.get(qid);
      const answer = game.answers[qid]?.[player.id];
      const points = answerPoints(answer, question, round);
      streak = points > 0 ? streak + 1 : 0;
      const bonus = points > 0 && streak >= STREAK_FROM ? STREAK_BONUS * round.multiplier : 0;
      score += points + bonus;
      if (points > 0) correct += 1;
      last = { qid, answered: Boolean(answer), correct: points > 0, points: points + bonus, bonus };
    }
    return { id: player.id, name: player.name, kind: player.kind, house: player.house, score, correct, streak, last };
  });
  const sorted = [...rows].sort((a, b) => b.score - a.score || b.correct - a.correct || a.name.localeCompare(b.name, 'ru'));
  // Equal scores share a place: 1, 2, 2, 4.
  return sorted.map(row => ({ ...row, rank: 1 + sorted.filter(other => other.score > row.score).length }));
}

/** House cup: average score per player of each house, so a big house does not win by headcount. */
export function houseCup(board, houses) {
  return houses.map(house => {
    const members = board.filter(r => r.house === house.id);
    const total = members.reduce((sum, r) => sum + r.score, 0);
    return { ...house, players: members.length, average: members.length ? Math.round(total / members.length) : 0 };
  }).sort((a, b) => b.average - a.average || b.players - a.players);
}

export function answerStats(game, qid, optionsCount) {
  const counts = Array.from({ length: optionsCount }, () => 0);
  for (const answer of Object.values(game.answers[qid] || {})) counts[answer.choice] += 1;
  return counts;
}

export function fastestCorrect(game, qid, question) {
  const best = Object.entries(game.answers[qid] || {})
    .filter(([, a]) => a.choice === question.answer)
    .sort((a, b) => a[1].ms - b[1].ms)[0];
  if (!best) return null;
  const player = game.players.find(p => p.id === best[0]);
  return player ? { name: player.name, seconds: Math.round(best[1].ms / 100) / 10 } : null;
}
