// What each screen is allowed to see. The projector and phones never get the correct answer
// before the reveal step; only the host view carries it during a question.
import { answerStats, currentStep, fastestCorrect, houseCup, questionTiming, scoreBoard } from './game.js';

const TOP = 10;

function roundInfo(ctx, roundId) {
  const index = ctx.rounds.findIndex(r => r.id === roundId);
  if (index < 0) return null;
  const r = ctx.rounds[index];
  return { id: r.id, title: r.title, subtitle: r.subtitle, number: index + 1, total: ctx.rounds.length, multiplier: r.multiplier, time: r.time, size: r.questions.length };
}

function questionInfo(game, ctx, step, now) {
  const { question, index, number } = ctx.lookup.map.get(step.qid);
  const timing = questionTiming(game, step, ctx.lookup, now);
  return {
    id: question.id, text: question.text, options: question.options,
    number, total: ctx.lookup.total, indexInRound: index + 1,
    remainingMs: step.type === 'question' ? timing.remainingMs : 0,
    limitMs: timing.limitMs,
    locked: step.type !== 'question' || timing.locked,
    answeredCount: Object.keys(game.answers[step.qid] || {}).length,
  };
}

function revealInfo(game, ctx, step) {
  const { question } = ctx.lookup.map.get(step.qid);
  return {
    answer: question.answer,
    stats: answerStats(game, step.qid, question.options.length),
    fact: question.fact,
    fastest: fastestCorrect(game, step.qid, question),
  };
}

const publicRow = row => ({ name: row.name, kind: row.kind, house: row.house, score: row.score, correct: row.correct, rank: row.rank, streak: row.streak });

export function stepLabel(ctx, step) {
  if (!step) return 'Конец игры';
  if (step.type === 'lobby') return 'Регистрация';
  const round = roundInfo(ctx, step.roundId);
  if (step.type === 'round') return `Раунд ${round.number}: ${round.title}`;
  if (step.type === 'question') return `Вопрос ${ctx.lookup.map.get(step.qid).number}`;
  if (step.type === 'reveal') return `Ответ на вопрос ${ctx.lookup.map.get(step.qid).number}`;
  if (step.type === 'leaderboard') return `Итоги раунда ${round.number}`;
  return 'Финал и награждение';
}

/**
 * @param {'screen'|'player'|'host'} role
 */
export function buildView(game, ctx, now, role, playerId = null) {
  const step = currentStep(game, ctx.steps);
  const board = scoreBoard(game, ctx.steps, ctx.lookup);
  const view = {
    gameId: game.id,
    title: ctx.title,
    phase: step.type,
    stepIndex: game.stepIndex,
    totalSteps: ctx.steps.length,
    playersCount: game.players.length,
    houses: houseCup(board, ctx.houses),
    round: step.roundId ? roundInfo(ctx, step.roundId) : null,
    question: step.qid ? questionInfo(game, ctx, step, now) : null,
    reveal: step.type === 'reveal' ? revealInfo(game, ctx, step) : null,
  };

  if (role !== 'player') {
    view.lobby = game.players.map(p => ({ name: p.name, kind: p.kind, house: p.house }));
    view.board = ['leaderboard', 'final'].includes(step.type) || role === 'host' ? board.slice(0, TOP).map(publicRow) : [];
  }

  if (role === 'player') {
    const me = board.find(r => r.id === playerId);
    const answer = step.qid ? game.answers[step.qid]?.[playerId] : null;
    const isRevealed = step.type === 'reveal' && me?.last?.qid === step.qid;
    view.me = me ? {
      name: me.name, kind: me.kind, house: me.house, score: me.score, rank: me.rank, streak: me.streak,
      answered: Boolean(answer), choice: answer ? answer.choice : null,
      result: isRevealed ? { correct: me.last.correct, points: me.last.points, bonus: me.last.bonus } : null,
    } : null;
    if (step.type === 'final') view.board = board.slice(0, 3).map(publicRow);
  }

  if (role === 'host') {
    view.host = {
      answer: step.qid ? ctx.lookup.map.get(step.qid).question.answer : null,
      fact: step.qid ? ctx.lookup.map.get(step.qid).question.fact : null,
      current: stepLabel(ctx, step),
      next: stepLabel(ctx, ctx.steps[game.stepIndex + 1]),
      isLast: game.stepIndex >= ctx.steps.length - 1,
      players: board.map(r => ({ ...publicRow(r), id: r.id })),
    };
  }
  return view;
}
