// HTTP + Server-Sent Events for the live quiz.
// Phones and the projector listen on /api/quiz/stream; the host controls the game from /quiz/host,
// behind the same admin login as the rest of the site.
import express from 'express';
import { HOUSES, QUIZ_TITLE, ROUNDS } from './questions.js';
import { addPlayer, advance, buildLookup, buildSteps, createGame, currentStep, findPlayer, GRACE_MS, QuizError, removePlayer, scoreBoard, submitAnswer } from './game.js';
import { buildView } from './views.js';
import { createStore } from './store.js';

const HEARTBEAT_MS = 20_000;
const JOIN_WINDOW_MS = 10 * 60 * 1000;
const JOIN_LIMIT = 20;

export function createQuizRouter({ requireAuth, sameOrigin, dataDir, now = () => Date.now(), rounds = ROUNDS }) {
  const ctx = { rounds, steps: buildSteps(rounds), lookup: buildLookup(rounds), houses: HOUSES, title: QUIZ_TITLE };
  const store = createStore(dataDir);
  let game = store.load() || createGame(now());
  const clients = new Set();
  const joins = new Map();
  let lockTimer = null;

  const send = client => client.res.write(`data: ${JSON.stringify(buildView(game, ctx, now(), client.role, client.playerId))}\n\n`);
  const broadcast = () => { for (const client of clients) send(client); };

  function scheduleLock() {
    clearTimeout(lockTimer);
    const step = currentStep(game, ctx.steps);
    if (step.type !== 'question') return;
    const deadline = game.questionStartedAt + ctx.lookup.map.get(step.qid).round.time * 1000 + GRACE_MS + 50;
    lockTimer = setTimeout(broadcast, Math.max(0, deadline - now()));
    lockTimer.unref?.();
  }

  function commit(next) {
    game = next;
    store.save(game);
    broadcast();
  }

  function openStream(req, res, role, playerId = null) {
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 2000\n\n');
    const client = { res, role, playerId };
    clients.add(client);
    send(client);
    const beat = setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS);
    req.on('close', () => { clearInterval(beat); clients.delete(client); });
  }

  const handle = fn => (req, res) => {
    try { fn(req, res); } catch (error) {
      if (error instanceof QuizError) return res.status(error.status).json({ message: error.message });
      console.error('quiz:', error);
      res.status(500).json({ message: 'Ошибка сервера. Попробуйте ещё раз.' });
    }
  };

  const player = req => findPlayer(game, String(req.body?.pid ?? req.query.pid ?? ''), String(req.body?.token ?? req.query.token ?? ''));

  const router = express.Router();

  router.get('/api/quiz/stream', (req, res) => {
    if (req.query.role === 'player') {
      const me = player(req);
      if (!me) return res.status(401).json({ message: 'Нужно зарегистрироваться заново.' });
      return openStream(req, res, 'player', me.id);
    }
    openStream(req, res, 'screen');
  });

  router.get('/api/quiz/session', (req, res) => {
    const me = player(req);
    res.status(me ? 200 : 401).json(me ? { ok: true, gameId: game.id, name: me.name } : { message: 'Нужно зарегистрироваться заново.' });
  });

  router.post('/api/quiz/join', sameOrigin, handle((req, res) => {
    const t = now();
    const entry = joins.get(req.ip);
    const attempt = entry && entry.reset > t ? entry : { count: 0, reset: t + JOIN_WINDOW_MS };
    if (attempt.count >= JOIN_LIMIT) throw new QuizError('Слишком много регистраций с этого устройства. Подождите немного.', 429);
    joins.set(req.ip, { ...attempt, count: attempt.count + 1 });
    if (currentStep(game, ctx.steps).type === 'final') throw new QuizError('Игра уже закончилась.', 409);
    const result = addPlayer(game, req.body, ctx.houses, t);
    commit(result.game);
    res.status(201).json({ pid: result.player.id, token: result.player.token, gameId: game.id });
  }));

  router.post('/api/quiz/answer', sameOrigin, handle((req, res) => {
    const me = player(req);
    if (!me) throw new QuizError('Нужно зарегистрироваться заново.', 401);
    commit(submitAnswer(game, ctx.steps, ctx.lookup, me.id, Number(req.body?.choice), now()));
    res.json({ ok: true });
  }));

  router.get('/api/quiz/host/stream', requireAuth, (req, res) => openStream(req, res, 'host'));

  router.post('/api/quiz/host/next', sameOrigin, requireAuth, handle((req, res) => {
    const expected = Number(req.body?.from);
    // Ignore double taps: the host's "next" only moves from the step they were looking at.
    if (Number.isInteger(expected) && expected !== game.stepIndex) return res.json({ ok: true, stepIndex: game.stepIndex });
    commit(advance(game, ctx.steps, now()));
    scheduleLock();
    res.json({ ok: true, stepIndex: game.stepIndex });
  }));

  router.post('/api/quiz/host/kick', sameOrigin, requireAuth, handle((req, res) => {
    const id = String(req.body?.id || '');
    if (!game.players.some(p => p.id === id)) throw new QuizError('Игрок не найден.', 404);
    commit(removePlayer(game, id));
    for (const client of clients) if (client.playerId === id) client.res.end();
    res.json({ ok: true });
  }));

  router.post('/api/quiz/host/reset', sameOrigin, requireAuth, handle((req, res) => {
    if (game.players.length || game.stepIndex >= 0) store.archive(game);
    clearTimeout(lockTimer);
    commit(createGame(now()));
    for (const client of clients) if (client.role === 'player') client.res.end();
    res.json({ ok: true });
  }));

  router.get('/api/quiz/host/results.csv', requireAuth, (req, res) => {
    const houses = Object.fromEntries(ctx.houses.map(h => [h.id, h.name]));
    const csvCell = value => `"${String(value).replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`;
    const rows = scoreBoard(game, ctx.steps, ctx.lookup).map(r => [r.rank, r.name, r.kind === 'team' ? 'команда' : 'самостоятельно', houses[r.house], r.score, r.correct]);
    const csv = [['Место', 'Имя', 'Формат', 'Факультет', 'Очки', 'Верных ответов'], ...rows].map(row => row.map(csvCell).join(';')).join('\n');
    res.setHeader('Content-Disposition', `attachment; filename="quiz-${game.id}.csv"`);
    res.type('text/csv; charset=utf-8').send(`﻿${csv}`);
  });

  scheduleLock();
  return router;
}
