// "Thanks, we got your signup" window shown after an event registration.
import { escapeHtml, formatPrice } from './home-events.js';

const TELEGRAM_URL = 'https://t.me/sensehubminsk';

/**
 * Splits the free-text price from the admin ("20 BYN до 20 декабря; 25 BYN в день лекции") into lines.
 * @param {string} price
 * @returns {string[]}
 */
export function priceLines(price) {
  return String(price ?? '')
    .split(/[;\n]/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map(formatPrice);
}

function paymentNote(lines) {
  if (!lines.length) return 'Про стоимость и оплату расскажем, когда напишем.';
  const ask = 'скажите, когда напишем, и мы пришлём ссылку для онлайн-оплаты. В день мероприятия оплатить можно на месте.';
  return lines.length > 1
    ? `Заранее выходит дешевле: хотите оплатить онлайн до дня мероприятия — ${ask}`
    : `Хотите оплатить заранее — ${ask}`;
}

/**
 * @param {{ title: string, dateLabel: string, price: string }} event
 * @returns {string}
 */
export function thanksHtml({ title, dateLabel, price }) {
  const lines = priceLines(price);
  const note = paymentNote(lines);
  const prices = lines.length
    ? `<div class="register-thanks__price"><p class="meta">Стоимость</p><ul>${lines.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul></div>`
    : '';
  return `
    <p class="meta meta--signal">«${escapeHtml(title)}» · ${escapeHtml(dateLabel)}</p>
    <h2 class="title" id="register-thanks-title">Спасибо, заявка у нас 🤍</h2>
    <p class="register-thanks__lead">Напишем вам в течение суток в Telegram или позвоним по номеру из заявки, чтобы всё подтвердить.</p>
    ${prices}
    <p class="register-thanks__note">${note}</p>
    <p class="register-thanks__note">Что-то изменилось — пишите нам в <a href="${TELEGRAM_URL}" target="_blank" rel="noopener">Telegram ↗</a></p>`;
}
