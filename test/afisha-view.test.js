import test from 'node:test';
import assert from 'node:assert/strict';
import { dayLabel, filterByAudience, renderAfisha, renderEventRow, splitPrice, usedAudiences } from '../lib/afisha-view.js';
import { typeName } from '../lib/event-view.js';

const event = (extra = {}) => ({ id: '5', title: 'Дискотека 12+', date: '2027-01-06', time: '18:00', times: [{ time: '18:00', endTime: '', age: '' }], type: 'вечеринка', price: '20 BYN до 5 января включительно; 25 BYN в день дискотеки', image: '/uploads/a.jpg', audience: ['kids'], summary: 'Любимые треки.', shortTitle: '', published: true, ...extra });

test('splitPrice shortens the early price and switches to the later one after the deadline', () => {
  assert.deepEqual(splitPrice(event(), '2027-01-05'), { now: '20 BYN', rest: 'до 5 января, потом 25' });
  assert.deepEqual(splitPrice(event(), '2027-01-06'), { now: '25 BYN', rest: '' });
});
test('splitPrice reads a December deadline for a January event as last year', () => {
  const e = event({ date: '2027-01-03', price: '20 BYN до 30 декабря включительно; 25 BYN в день' });
  assert.equal(splitPrice(e, '2026-12-30').now, '20 BYN');
  assert.equal(splitPrice(e, '2027-01-01').now, '25 BYN');
});
test('splitPrice handles prepaid, plain, empty and unknown prices', () => {
  assert.deepEqual(splitPrice(event({ price: '45 BYN при предоплате; 50 BYN в день мероприятия' }), '2027-01-02'), { now: '45 BYN', rest: 'при предоплате, в день события 50' });
  assert.equal(splitPrice(event({ price: '15 BYN' }), '2027-01-02').now, '15 BYN');
  assert.deepEqual(splitPrice(event({ price: '' }), '2027-01-02'), { now: '', rest: 'Стоимость уточняется' });
  assert.equal(splitPrice(event({ price: 'Вход бесплатный' }), '2027-01-02').now, 'Вход бесплатный');
});
test('dayLabel names today and tomorrow, including across a year', () => {
  assert.equal(dayLabel('2027-01-03', '2027-01-03'), 'Сегодня, 3 января');
  assert.equal(dayLabel('2027-01-01', '2026-12-31'), 'Завтра, 1 января');
  assert.equal(dayLabel('2027-01-06', '2027-01-02'), '6 января, ср');
});
test('audience filter keeps every event for an unknown key and lists only used audiences', () => {
  const list = [event(), event({ id: '6', audience: ['family', 'adults'] }), event({ id: '7', audience: undefined })];
  assert.equal(filterByAudience(list, 'kids').length, 1);
  assert.equal(filterByAudience(list, 'nope').length, 3);
  assert.equal(filterByAudience(list, 'constructor').length, 3);
  assert.deepEqual(usedAudiences(list), ['family', 'adults', 'kids']);
});
test('typeName shows custom formats instead of a generic word', () => {
  assert.equal(typeName('talks'), 'Разговор');
  assert.equal(typeName('кино и квиз'), 'Кино и квиз');
  assert.equal(typeName(''), 'Событие');
});
test('rows escape API content and join several start times', () => {
  const html = renderEventRow(event({ shortTitle: '<img onerror=1>', summary: '<b>x', times: [{ time: '14:00', endTime: '16:00', age: '7–11 лет' }, { time: '17:30', endTime: '19:30', age: '12+' }] }), '2027-01-02');
  assert.ok(!html.includes('<img onerror') && !html.includes('<b>x'));
  assert.match(html, /14:00 и 17:30/);
  assert.match(html, /Вечеринка · 7–11 лет и 12\+/);
  assert.match(html, /event\?id=5#register/);
});
test('renderAfisha puts the nearest event first and omits an empty list', () => {
  const html = renderAfisha([event(), event({ id: '6' })], '2027-01-02');
  assert.ok(html.indexOf('af-next') < html.indexOf('af-row'));
  assert.ok(!renderAfisha([event()], '2027-01-02').includes('af-rows'));
  assert.equal(renderAfisha([], '2027-01-02'), '');
});
