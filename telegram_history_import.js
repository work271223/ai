// telegram_history_import.js
// Импорт истории сообщений Telegram-канала через userbot (api_id/api_hash)
// Использует gramjs (telegram)

const { StringSession } = require('telegram/sessions');
const { TelegramClient } = require('telegram');
const input = require('input'); // npm install input
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { parseDepositMessage } = require('./telegram_parser');

const apiId = process.env.TG_API_ID || 26596611; // ваш api_id
const apiHash = process.env.TG_API_HASH || '58168d09baec6a2f64d85e9e7be76acc'; // ваш api_hash
const stringSession = new StringSession(process.env.TG_SESSION || ''); // строка сессии (оставьте пустой при первом запуске)
const dbPath = path.join(__dirname, 'deposits.db');
const db = new sqlite3.Database(dbPath);

async function main() {
  const client = new TelegramClient(stringSession, apiId, apiHash, { connectionRetries: 5 });
  await client.start({
    phoneNumber: async () => await input.text('Введите номер телефона: '),
    password: async () => await input.text('Введите 2FA пароль: '),
    phoneCode: async () => await input.text('Введите код из Telegram: '),
    onError: (err) => console.log(err),
  });
  console.log('Userbot авторизован!');
  console.log('Сессия:', client.session.save());

  // Используем правильный формат id для приватного канала Telegram
  const channelId = -1002449858107; // -100 + id из Telegram
  const entity = await client.getEntity(channelId);
  const limit = 1000; // сколько сообщений импортировать

  for await (const message of client.iterMessages(entity, { limit })) {
    if (message.text) {
      const data = parseDepositMessage(message.text);
      if (data && data.report_id) {
        db.get('SELECT id FROM deposits WHERE report_id = ?', [data.report_id], (err, row) => {
          if (!row) {
            db.run('INSERT INTO deposits (client_id, client_name, amount, date, message_id, report_id, obrab_id, team) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
              [data.client_id, data.client_name, data.amount, data.date, message.id, data.report_id, data.obrab_id, data.team]);
            console.log('Импортирован депозит:', data);
          }
        });
      }
    }
  }
  console.log('Импорт завершён!');
  process.exit(0);
}

main();
