import test from 'node:test';
import assert from 'node:assert/strict';
import { priceLines, thanksHtml } from '../lib/register-thanks.js';

test('priceLines splits early and day-of prices into separate lines', () => {
  assert.deepEqual(priceLines('20 BYN до 20 декабря включительно; 25 BYN в день лекции'), ['20 BYN до 20 декабря включительно', '25 BYN в день лекции']);
  assert.deepEqual(priceLines('45 BYN до 21 декабря\n50 BYN в день мероприятия'), ['45 BYN до 21 декабря', '50 BYN в день мероприятия']);
});

test('priceLines formats a bare number and drops empty prices', () => {
  assert.deepEqual(priceLines('25'), ['25 BYN']);
  assert.deepEqual(priceLines(''), []);
  assert.deepEqual(priceLines('  ;  '), []);
});

test('thanksHtml promises a reply within a day and names the event', () => {
  const html = thanksHtml({ title: 'Щелкунчик Super Star', dateLabel: '21 декабря', price: '' });
  assert.match(html, /в течение суток/);
  assert.match(html, /«Щелкунчик Super Star» · 21 декабря/);
});

test('thanksHtml lists both prices and offers a payment link when paying early is cheaper', () => {
  const html = thanksHtml({ title: 'Танец', dateLabel: '22 декабря', price: '45 BYN до 21 декабря; 50 BYN в день мероприятия' });
  assert.match(html, /<li>45 BYN до 21 декабря<\/li>/);
  assert.match(html, /<li>50 BYN в день мероприятия<\/li>/);
  assert.match(html, /ссылку для онлайн-оплаты/);
  assert.match(html, /дешевле/);
});

test('thanksHtml with one price still offers paying in advance, without promising a discount', () => {
  const html = thanksHtml({ title: 'Танец', dateLabel: '22 декабря', price: '30' });
  assert.match(html, /<li>30 BYN<\/li>/);
  assert.match(html, /ссылку для онлайн-оплаты/);
  assert.doesNotMatch(html, /дешевле/);
});

test('thanksHtml without a price says we will tell about payment', () => {
  const html = thanksHtml({ title: 'Вечеринка', dateLabel: '19 декабря', price: '' });
  assert.doesNotMatch(html, /<ul/);
  assert.match(html, /про стоимость и оплату/i);
});

test('thanksHtml escapes event data', () => {
  const html = thanksHtml({ title: '<script>x</script>', dateLabel: '1 января', price: '<b>10</b> BYN' });
  assert.doesNotMatch(html, /<script>|<b>/);
});
