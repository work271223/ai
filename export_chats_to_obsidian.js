// export_chats_to_obsidian.js
// Скрипт для экспорта истории чатов из базы в Obsidian-совместимые markdown-файлы
const fs = require('fs');
const path = require('path');
const { db } = require('./db');

const OBSIDIAN_VAULT = path.join(__dirname, 'ObsidianVault');
const CHATS_DIR = path.join(OBSIDIAN_VAULT, 'Chats');

if (!fs.existsSync(OBSIDIAN_VAULT)) fs.mkdirSync(OBSIDIAN_VAULT);
if (!fs.existsSync(CHATS_DIR)) fs.mkdirSync(CHATS_DIR);

// Получить все чаты из базы (notes)
const chats = db.prepare('SELECT * FROM notes ORDER BY date DESC').all();

chats.forEach(chat => {
  const date = chat.date || new Date().toISOString().slice(0,10);
  const client = (chat.source || 'client').replace(/[^a-zA-Z0-9а-яА-Я_-]/g, '_');
  const filename = `chat-${date}-${client}.md`;
  const content = `## Вопрос клиента\n${chat.question}\n\n## Ответ\n${chat.answer}\n\n## Категория\n${chat.keywords || ''}`;
  fs.writeFileSync(path.join(CHATS_DIR, filename), content, 'utf8');
});

console.log(`Экспортировано ${chats.length} чатов в ${CHATS_DIR}`);