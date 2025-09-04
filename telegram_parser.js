// telegram_parser.js
// Парсер Telegram-канала для сбора депозитов по клиентам
// Использует telegraf и sqlite3

const { Telegraf } = require('telegraf');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// === КОНФИГ ===
const BOT_TOKEN = process.env.TG_BOT_TOKEN || 'ВАШ_ТОКЕН_БОТА'; // Заменить на свой токен
// id канала можно указывать как -2449858107 (отрицательное число для публичных/приватных каналов)
const CHANNEL_ID = process.env.TG_CHANNEL_ID || '-2449858107';
const dbPath = path.join(__dirname, 'deposits.db');

// === ИНИЦИАЛИЗАЦИЯ БД ===
const db = new sqlite3.Database(dbPath);
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS deposits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id TEXT,
    client_name TEXT,
    amount REAL,
    date TEXT,
    message_id INTEGER,
    report_id TEXT,
    obrab_id TEXT,
    team TEXT
  )`);
});

// === ПАРСЕР СООБЩЕНИЙ ===
function parseDepositMessage(text) {
  // Извлекаем все нужные поля
  const clientIdMatch = text.match(/ID:\s*(\d+)/);
  const nameMatch = text.match(/НИК ЛИДА:\s*(.+)/);
  const amountMatch = text.match(/СУММА:\s*(\d+[.,]?\d*)/);
  const obrabIdMatch = text.match(/ID ОБРАБА:\s*(\d+)/);
  const teamMatch = text.match(/КОМАНДА:\s*(.+)/);
  const dateMatch = text.match(/Дата:\s*([\d\-. :]+)/);
  const reportIdMatch = text.match(/ID отчета:\s*(\d+)/);
  if (!nameMatch || !amountMatch || !dateMatch) return null;
  return {
    client_id: clientIdMatch ? clientIdMatch[1] : null,
    client_name: nameMatch[1].trim(),
    amount: parseFloat(amountMatch[1].replace(',', '.')),
    date: dateMatch[1].trim(),
    report_id: reportIdMatch ? reportIdMatch[1] : null,
    obrab_id: obrabIdMatch ? obrabIdMatch[1] : null,
    team: teamMatch ? teamMatch[1].trim() : null
  };
}

// === ЗАПУСК БОТА ===
const bot = new Telegraf(BOT_TOKEN);

bot.on('channel_post', async (ctx) => {
  if (ctx.channelPost && ctx.channelPost.text) {
    const data = parseDepositMessage(ctx.channelPost.text);
    if (data) {
      db.get('SELECT id FROM deposits WHERE report_id = ?', [data.report_id], (err, row) => {
        if (!row) {
          db.run('INSERT INTO deposits (client_id, client_name, amount, date, message_id, report_id, obrab_id, team) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [data.client_id, data.client_name, data.amount, data.date, ctx.channelPost.message_id, data.report_id, data.obrab_id, data.team]);
          console.log('Добавлен депозит:', data);
        }
      });
    }
  }
});

// Для теста: функция для парсинга истории (опционально)
async function fetchHistory() {
  // Не реализовано: для userbot можно использовать tdlib или telegram-mtproto
  // Для бота Telegram API не даёт читать историю чужих каналов, только новые посты
}

if (require.main === module) {
  bot.launch();
  console.log('Telegram parser запущен!');
}

module.exports = { parseDepositMessage };
