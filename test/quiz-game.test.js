import test from 'node:test';
import assert from 'node:assert/strict';
import { addPlayer, advance, buildLookup, buildSteps, createGame, currentStep, findPlayer, houseCup, removePlayer, scoreBoard, submitAnswer, QuizError } from '../quiz-server/game.js';
import { buildView } from '../quiz-server/views.js';
import { HOUSES, ROUNDS } from '../quiz-server/questions.js';

const ROUNDS_FIXTURE = [
  { id: 'r1', title: 'Раз', subtitle: '', time: 10, multiplier: 1, questions: [
    { id: 'a', text: 'A?', options: ['x', 'y'], answer: 1, fact: 'FACT-A' },
    { id: 'b', text: 'B?', options: ['x', 'y'], answer: 0, fact: 'fb' },
    { id: 'c', text: 'C?', options: ['x', 'y'], answer: 0, fact: 'fc' },
  ] },
  { id: 'r2', title: 'Два', subtitle: '', time: 10, multiplier: 2, questions: [
    { id: 'd', text: 'D?', options: ['x', 'y', 'z'], answer: 2, fact: 'fd' },
  ] },
];
const ctx = { rounds: ROUNDS_FIXTURE, steps: buildSteps(ROUNDS_FIXTURE), lookup: buildLookup(ROUNDS_FIXTURE), houses: HOUSES, title: 'T' };

function join(game, name, house = 'gryffindor', kind = 'solo') {
  return addPlayer(game, { name, kind, house }, HOUSES, 0);
}

function gotoQuestion(game, qid, t) {
  let g = game;
  while (currentStep(g, ctx.steps).qid !== qid || currentStep(g, ctx.steps).type !== 'question') g = advance(g, ctx.steps, t);
  return g;
}

test('steps go round intro, question, reveal, then leaderboard and final', () => {
  assert.deepEqual(ctx.steps.map(s => s.type), ['round', 'question', 'reveal', 'question', 'reveal', 'question', 'reveal', 'leaderboard', 'round', 'question', 'reveal', 'final']);
});

test('real quiz content is well formed', () => {
  const ids = new Set();
  for (const round of ROUNDS) for (const q of round.questions) {
    assert.ok(!ids.has(q.id), `duplicate id ${q.id}`); ids.add(q.id);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length, q.id);
    assert.ok(q.fact.length > 10, q.id);
  }
  assert.equal(ids.size, 24);
});

test('join validates name, kind, house and rejects duplicate names', () => {
  const game = createGame(0, 'g');
  assert.throws(() => addPlayer(game, { name: 'A', kind: 'solo', house: 'gryffindor' }, HOUSES, 0), QuizError);
  assert.throws(() => addPlayer(game, { name: 'Анна', kind: 'pair', house: 'gryffindor' }, HOUSES, 0), QuizError);
  assert.throws(() => addPlayer(game, { name: 'Анна', kind: 'solo', house: 'azkaban' }, HOUSES, 0), QuizError);
  const { game: g1, player } = join(game, '  <b>Анна</b>  ');
  assert.equal(player.name, 'bАнна/b');
  assert.throws(() => join(g1, 'BАННА/B'), /занято/);
  assert.equal(game.players.length, 0, 'original game is not mutated');
});

test('player token check', () => {
  const { game, player } = join(createGame(0), 'Анна');
  assert.equal(findPlayer(game, player.id, player.token)?.id, player.id);
  assert.equal(findPlayer(game, player.id, 'wrong'), null);
  assert.equal(findPlayer(game, player.id, ''), null);
});

test('answers: one per player, only while open, faster is worth more, scores show after reveal', () => {
  let { game, player: fast } = join(createGame(0), 'Быстрый');
  let slow; ({ game, player: slow } = join(game, 'Медленный', 'slytherin'));
  game = gotoQuestion(game, 'a', 1000);
  game = submitAnswer(game, ctx.steps, ctx.lookup, fast.id, 1, 1000);
  game = submitAnswer(game, ctx.steps, ctx.lookup, slow.id, 1, 9000);
  assert.throws(() => submitAnswer(game, ctx.steps, ctx.lookup, fast.id, 0, 2000), /уже/);
  assert.equal(scoreBoard(game, ctx.steps, ctx.lookup)[0].score, 0, 'nothing counted before reveal');
  game = advance(game, ctx.steps, 10000);
  const board = scoreBoard(game, ctx.steps, ctx.lookup);
  assert.deepEqual(board.map(r => [r.name, r.score, r.rank]), [['Быстрый', 1000, 1], ['Медленный', 600, 2]]);
});

test('late answers are refused after the grace period', () => {
  let { game, player } = join(createGame(0), 'Анна');
  game = gotoQuestion(game, 'a', 0);
  assert.throws(() => submitAnswer(game, ctx.steps, ctx.lookup, player.id, 1, 12_000), /Время/);
  assert.throws(() => submitAnswer(game, ctx.steps, ctx.lookup, player.id, 5, 1000), /варианта/);
});

test('streak bonus from the third correct answer and double final round', () => {
  let { game, player } = join(createGame(0), 'Анна');
  for (const [qid, choice] of [['a', 1], ['b', 0], ['c', 0], ['d', 2]]) {
    game = gotoQuestion(game, qid, 0);
    game = submitAnswer(game, ctx.steps, ctx.lookup, player.id, choice, 0);
  }
  while (game.stepIndex < ctx.steps.length - 1) game = advance(game, ctx.steps, 0);
  const [row] = scoreBoard(game, ctx.steps, ctx.lookup);
  assert.equal(row.correct, 4);
  assert.equal(row.score, 1000 + 1000 + (1000 + 100) + (2000 + 200));
});

test('ties share a place and house cup uses the average', () => {
  let game = createGame(0); const ids = [];
  for (const [name, house] of [['Аня', 'gryffindor'], ['Боря', 'gryffindor'], ['Вера', 'ravenclaw']]) {
    const r = join(game, name, house); game = r.game; ids.push(r.player.id);
  }
  game = gotoQuestion(game, 'a', 0);
  for (const id of ids) game = submitAnswer(game, ctx.steps, ctx.lookup, id, id === ids[1] ? 0 : 1, 0);
  game = advance(game, ctx.steps, 0);
  const board = scoreBoard(game, ctx.steps, ctx.lookup);
  assert.deepEqual(board.map(r => r.rank), [1, 1, 3]);
  const cup = houseCup(board, HOUSES);
  assert.equal(cup[0].id, 'ravenclaw');
  assert.equal(cup.find(h => h.id === 'gryffindor').average, 500);
});

test('projector and phones never see the answer before the reveal; host does', () => {
  let { game, player } = join(createGame(0), 'Анна');
  game = gotoQuestion(game, 'a', 0);
  const screen = buildView(game, ctx, 0, 'screen');
  const phone = buildView(game, ctx, 0, 'player', player.id);
  const host = buildView(game, ctx, 0, 'host');
  assert.equal(screen.reveal, null);
  assert.equal(phone.reveal, null);
  assert.ok(!JSON.stringify(screen).includes('FACT-A'));
  assert.ok(!JSON.stringify(phone).includes('"answer"'));
  assert.equal(host.host.answer, 1);
  game = submitAnswer(game, ctx.steps, ctx.lookup, player.id, 1, 0);
  game = advance(game, ctx.steps, 0);
  const after = buildView(game, ctx, 0, 'player', player.id);
  assert.equal(after.reveal.answer, 1);
  assert.deepEqual(after.me.result, { correct: true, points: 1000, bonus: 0 });
  assert.equal(after.lobby, undefined, 'phones do not get the player list');
});

test('removing a player drops their answers', () => {
  let { game, player } = join(createGame(0), 'Анна');
  game = gotoQuestion(game, 'a', 0);
  game = submitAnswer(game, ctx.steps, ctx.lookup, player.id, 1, 0);
  game = removePlayer(game, player.id);
  assert.equal(game.players.length, 0);
  assert.deepEqual(game.answers.a, {});
});
