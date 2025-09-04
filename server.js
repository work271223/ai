// server.js: backend для работы с ИИ и базой знаний
const express = require('express');
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const { init, addNote, searchByEmbedding } = require('./db');
const parseKnowledgeBase = require('./parse_knowledge_base');
const telegramParser = require('./telegram_parser');
const sqlite3 = require('sqlite3').verbose();
const app = express();
app.use(express.json());

const KNOWLEDGE_BASE_DIR = path.join(__dirname, 'knowledge-base');
const OPENROUTER_API_KEY = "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";
// const MINITOOLAI_API_KEY = "sk-tkmBVxw16PgFTLUsNBkqh9c7IcsJsDheNumZYHJG95nSQzQ6EiBFvP0lnKF";
const dbPath = path.join(__dirname, 'deposits.db');
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}
const db = new sqlite3.Database(dbPath);

// Убедиться, что папка существует
if (!fs.existsSync(KNOWLEDGE_BASE_DIR)) {
  fs.mkdirSync(KNOWLEDGE_BASE_DIR);
}
init();

// Middleware для CORS
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

// API: Сохранить заметку БЕЗ embedding (OpenRouter embeddings временно отключены)
app.post('/notes', async (req, res) => {
  const { question, answer, keywords, tags, date, source } = req.body;
  // Валидация: не пустые и не слишком длинные
  if (!question || !answer) {
    return res.status(400).json({ error: 'question и answer обязательны' });
  }
  if (typeof question !== 'string' || typeof answer !== 'string') {
    return res.status(400).json({ error: 'question и answer должны быть строками' });
  }
  if (question.length > 1000 || answer.length > 1000) {
    return res.status(400).json({ error: 'question или answer слишком длинные (макс. 1000 символов)' });
  }
  try {
    // embedding временно отключён, сохраняем без embedding
    addNote({ question, answer, keywords, tags, date, source, embedding: null });
    res.json({ success: true });
  } catch (e) {
    console.error('Ошибка сохранения заметки:', e.message);
    res.status(500).json({ error: 'Ошибка сохранения заметки', details: e.message });
  }
});

// API: Поиск похожих вопросов по embedding (временно отключено)
app.post('/notes/search', async (req, res) => {
  // Возвращаем пустой результат, чтобы не было ошибок
  res.json({ results: [] });
});

// --- Эндпоинт генерации через OpenRouter ---
app.post('/generate', async (req, res) => {
  const { question, stylePrompt, n, clientName } = req.body;
  try {
    // Логируем входящие данные
    console.log('Запрос на генерацию:', { question, stylePrompt, clientName });
    if (!question || typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({ error: 'Пустой или невалидный вопрос (question)' });
    }
    let promptWithClient = stylePrompt;
    if (clientName && stylePrompt && !stylePrompt.includes(clientName)) {
      promptWithClient = `Клиент: ${clientName}.\n` + stylePrompt;
    } else if (clientName && !stylePrompt) {
      promptWithClient = `Ты — опытный сотрудник поддержки Pocket Option. Клиент: ${clientName}. На основе вопроса пользователя сгенерируй 5 вариантов ответа, которые можно сразу отправить клиенту. Не пиши фразы типа "чем могу помочь", а сразу предложи варианты ответа по сути вопроса.`;
    }
    const fallbackPrompt =
      'Ты — опытный сотрудник поддержки Pocket Option. На основе вопроса пользователя сгенерируй 5 вариантов ответа, которые можно сразу отправить клиенту. Не пиши фразы типа "чем могу помочь", а сразу предложи варианты ответа по сути вопроса.';
    let messages;
    if (promptWithClient && promptWithClient.trim()) {
      messages = [
        { role: 'system', content: promptWithClient },
        { role: 'user', content: question }
      ];
    } else {
      messages = [
        { role: 'system', content: fallbackPrompt },
        { role: 'user', content: question }
      ];
    }
    // Логируем итоговый массив messages
    console.log('messages для OpenRouter:', JSON.stringify(messages, null, 2));
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'messages пустой, генерация невозможна' });
    }
    const response = await axios.post(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        model: 'anthropic/claude-3-haiku', // Пробуем Claude вместо OpenAI
        messages,
        max_tokens: 4096,
        temperature: 0.7
      },
      {
        headers: {
          'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'http://localhost:3000',
          'X-Title': 'PocketOption Retention AI',
          'User-Agent': 'PocketOption-AI/1.0'
        }
      }
    );
    const result = response.data.choices && response.data.choices[0] && response.data.choices[0].message && response.data.choices[0].message.content
      ? response.data.choices[0].message.content
      : '';
    res.json({ answers: [result] });
  } catch (e) {
    console.error('Ошибка генерации (OpenRouter):', e.message);
    if (e.response) {
      console.error('Статус ответа:', e.response.status, e.response.statusText);
      console.error('Заголовки ответа:', e.response.headers);
      console.error('Тело ответа:', JSON.stringify(e.response.data, null, 2));
    }
    if (e.request) {
      console.error('Заголовки запроса:', e.config?.headers);
    }
    res.status(500).json({ error: 'Ошибка генерации ответа', details: e.response?.data || e.message });
  }
});

// --- Новый эндпоинт генерации из Obsidian через minitoolai.com ---
/*
app.post('/generate-from-obsidian', async (req, res) => {
  const { question } = req.body;
  try {
    const kbPath = path.join(__dirname, 'ObsidianVault', 'KnowledgeBase', 'реакции.md');
    if (!fs.existsSync(kbPath)) {
      return res.status(404).json({ error: 'База знаний не найдена' });
    }
    const kb = parseKnowledgeBase(kbPath);
    let foundCat = null;
    for (const cat of Object.keys(kb)) {
      if (question.toLowerCase().includes(cat.toLowerCase())) {
        foundCat = cat;
        break;
      }
    }
    if (!foundCat) foundCat = Object.keys(kb)[0];
    const recommendations = kb[foundCat] || [];
    const prompt = `Ты — сотрудник поддержки. Категория: ${foundCat}. Используй рекомендации: ${recommendations.join('; ')}. Вопрос: ${question}. Сгенерируй 3 коротких варианта ответа.`;
    const messages = [
      { role: 'system', content: prompt },
      { role: 'user', content: question }
    ];
    console.log('Отправка запроса к minitoolai.com (obsidian)...');
    const response = await axios.post(
      'https://minitoolai.com/api/chatgpt/',
      messages,
      {
        headers: {
          'Authorization': `Bearer ${MINITOOLAI_API_KEY}`,
          'Content-Type': 'application/json'
        }
        // responseType: 'stream' // временно убрано для диагностики
      }
    );
    console.log('Ответ получен от minitoolai.com (obsidian):', response.data);
    res.json({ raw: response.data, category: foundCat, recommendations });
  } catch (e) {
    // Подробный вывод ошибки для диагностики
    console.error('Ошибка генерации:', e);
    if (e.response) {
      console.error('Ответ сервера:', e.response.status, e.response.statusText);
      console.error('Тело ответа:', e.response.data);
    }
    res.status(500).json({ error: 'Ошибка генерации ответа', details: e.response?.data || e.message });
  }
});
*/

// Эндпоинт для экспорта чата в Obsidian (markdown)
app.post('/export-chat-to-obsidian', async (req, res) => {
  const { chatHistory, nickname, telegram, date } = req.body;
  console.log('--- Экспорт чата ---');
  if (!chatHistory || !nickname) {
    return res.status(400).json({ error: 'chatHistory и nickname обязательны' });
  }
  try {
    // Формируем markdown с группировкой по датам
    let md = `# Чат с ${nickname}\n`;
    if (telegram) md += `- Telegram: ${telegram}\n`;
    if (date) md += `- Дата: ${date}\n`;
    md += `\n## История чата\n`;
    // Группировка по датам
    let grouped = {};
    if (Array.isArray(chatHistory)) {
      chatHistory.forEach(msg => {
        const msgDate = msg.date || date || 'Неизвестная дата';
        if (!grouped[msgDate]) grouped[msgDate] = [];
        grouped[msgDate].push(msg);
      });
      Object.keys(grouped).sort().forEach(day => {
        md += `\n### ${day}\n`;
        grouped[day].forEach(msg => {
          const sender = msg.from === 'manager' ? 'Менеджер' : 'Клиент';
          const time = msg.time ? `[${msg.time}] ` : '';
          md += `- ${time}${sender}: ${msg.text}\n`;
        });
      });
    } else {
      md += chatHistory + '\n';
    }
    // Получаем промт и рекомендации через /generate-from-obsidian (внутренний вызов)
    const kbPath = path.join(__dirname, 'ObsidianVault', 'KnowledgeBase', 'реакции.md');
    let prompt = '', recommendations = [], category = '';
    if (fs.existsSync(kbPath)) {
      const kb = parseKnowledgeBase(kbPath);
      let foundCat = null;
      for (const cat of Object.keys(kb)) {
        if (question.toLowerCase().includes(cat.toLowerCase())) {
          foundCat = cat;
          break;
        }
      }
      if (!foundCat) foundCat = Object.keys(kb)[0];
      recommendations = kb[foundCat] || [];
      category = foundCat;
      prompt = `Ты — сотрудник поддержки. Категория: ${foundCat}. Используй рекомендации: ${recommendations.join('; ')}. Вопрос: ${question}. Сгенерируй 3 коротких варианта ответа.`;
    }
    // Формируем markdown-файл
    const chatFileName = `${nickname.replace(/[^a-zA-Z0-9_\-]/g, '_')}_${date ? date.replace(/[: ]/g, '_') : ''}.md`;
    const chatFilePath = path.join(__dirname, 'ObsidianVault', 'Chats', chatFileName);
    console.log('chatFilePath:', chatFilePath);
    // --- Формируем markdown по шаблону Obsidian ---
    md += `\n## Категория\n${category || ''}\n`;
    md += `\n## Рекомендации\n${recommendations.length ? recommendations.map(r => '- ' + r).join('\n') : ''}\n`;
    md += `\n## Prompt\n${prompt || ''}\n`;
    // --- Дополнительно: секция для AI-анализа (пустая, для дальнейшей интеграции) ---
    md += `\n## AI-анализ\n`;
    // --- Если файл уже есть — обновляем только секции Категория/Рекомендации/Prompt/AI-анализ ---
    if (fs.existsSync(chatFilePath)) {
      let old = fs.readFileSync(chatFilePath, 'utf8');
      // Удаляем старые секции Категория/Рекомендации/Prompt/AI-анализ
      old = old.replace(/## Категория[\s\S]*?(?=## |$)/m, '');
      old = old.replace(/## Рекомендации[\s\S]*?(?=## |$)/m, '');
      old = old.replace(/## Prompt[\s\S]*?(?=## |$)/m, '');
      old = old.replace(/## AI-анализ[\s\S]*?(?=## |$)/m, '');
      // Добавляем новые секции
      md = old.trim() + `\n\n## Категория\n${category || ''}\n\n## Рекомендации\n${recommendations.length ? recommendations.map(r => '- ' + r).join('\n') : ''}\n\n## Prompt\n${prompt || ''}\n\n## AI-анализ\n`;
    }
    fs.writeFileSync(chatFilePath, md, 'utf8');
    console.log('Файл успешно записан:', chatFilePath);
    res.json({ success: true, file: chatFileName, prompt, recommendations, category });
  } catch (e) {
    console.error('ОШИБКА экспорта чата:', e);
    res.status(500).json({ error: 'Ошибка экспорта чата', details: e.message });
  }
});

// Экспорт всех чатов разом
app.post('/export-all-chats-to-obsidian', async (req, res) => {
  // chatList: [{nickname, telegram, date, chatHistory}, ...]
  const { chatList } = req.body;
  if (!Array.isArray(chatList) || chatList.length === 0) {
    return res.status(400).json({ error: 'chatList должен быть массивом чатов' });
  }
  let results = [];
  for (const chat of chatList) {
    try {
      // Переиспользуем экспорт одного чата (внутренняя функция)
      const { nickname, telegram, date, chatHistory } = chat;
      let md = `# Чат с ${nickname}\n`;
      if (telegram) md += `- Telegram: ${telegram}\n`;
      if (date) md += `- Дата: ${date}\n`;
      md += `\n## История чата\n`;
      let grouped = {};
      if (Array.isArray(chatHistory)) {
        chatHistory.forEach(msg => {
          const msgDate = msg.date || date || 'Неизвестная дата';
          if (!grouped[msgDate]) grouped[msgDate] = [];
          grouped[msgDate].push(msg);
        });
        Object.keys(grouped).sort().forEach(day => {
          md += `\n### ${day}\n`;
          grouped[day].forEach(msg => {
            const sender = msg.from === 'manager' ? 'Менеджер' : 'Клиент';
            const time = msg.time ? `[${msg.time}] ` : '';
            md += `- ${time}${sender}: ${msg.text}\n`;
          });
        });
      } else {
        md += chatHistory + '\n';
      }
      // Получаем промт и рекомендации через /generate-from-obsidian (внутренний вызов)
      const kbPath = path.join(__dirname, 'ObsidianVault', 'KnowledgeBase', 'реакции.md');
      let prompt = '', recommendations = [], category = '';
      if (fs.existsSync(kbPath)) {
        const kb = parseKnowledgeBase(kbPath);
        let foundCat = null;
        for (const cat of Object.keys(kb)) {
          if (question.toLowerCase().includes(cat.toLowerCase())) {
            foundCat = cat;
            break;
          }
        }
        if (!foundCat) foundCat = Object.keys(kb)[0];
        recommendations = kb[foundCat] || [];
        category = foundCat;
        prompt = `Ты — сотрудник поддержки. Категория: ${foundCat}. Используй рекомендации: ${recommendations.join('; ')}. Вопрос: ${question}. Сгенерируй 3 коротких варианта ответа.`;
      }
      // --- Дополнительно: секция для AI-анализа (пустая, для дальнейшей интеграции) ---
      md += `\n## AI-анализ\n`;
      // Имя файла
      const chatFileName = `${nickname.replace(/[^a-zA-Z0-9_\-]/g, '_')}_${date ? date.replace(/[: ]/g, '_') : ''}.md`;
      const chatFilePath = path.join(__dirname, 'ObsidianVault', 'Chats', chatFileName);
      fs.writeFileSync(chatFilePath, md, 'utf8');
      results.push({ file: chatFileName, success: true });
    } catch (e) {
      results.push({ file: chat.nickname, success: false, error: e.message });
    }
  }
  res.json({ results });
});

// === АНАЛИТИКА ПО КЛИЕНТУ ===
// GET /api/analytics/:clientName
app.get('/api/analytics/:clientName', (req, res) => {
  const clientName = req.params.clientName;
  db.all('SELECT * FROM deposits WHERE client_name = ?', [clientName], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!rows || rows.length === 0) return res.json({ stats: null });
    const total = rows.reduce((sum, r) => sum + r.amount, 0);
    const max = Math.max(...rows.map(r => r.amount));
    const count = rows.length;
    const firstDate = rows.map(r => r.date).sort()[0];
    // Для графика: сгруппировать по дате
    const activity = {};
    rows.forEach(r => {
      const d = r.date.split(' ')[0];
      activity[d] = (activity[d] || 0) + r.amount;
    });
    const chartData = Object.entries(activity).map(([date, amount]) => ({ date, amount }));
    res.json({
      stats: {
        total,
        max,
        count,
        firstDate,
        chartData
      }
    });
  });
});

// === АНАЛИТИКА ПО КЛИЕНТУ ПО ID ===
// GET /api/analytics/by-id/:clientId
app.get('/api/analytics/by-id/:clientId', (req, res) => {
  const clientId = req.params.clientId;
  db.all('SELECT * FROM deposits WHERE client_id = ?', [clientId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!rows || rows.length === 0) return res.json({ stats: null });
    const total = rows.reduce((sum, r) => sum + r.amount, 0);
    const max = Math.max(...rows.map(r => r.amount));
    const count = rows.length;
    const firstDate = rows.map(r => r.date).sort()[0];
    // Для графика: сгруппировать по дате
    const activity = {};
    rows.forEach(r => {
      const d = r.date.split(' ')[0];
      activity[d] = (activity[d] || 0) + r.amount;
    });
    const chartData = Object.entries(activity).map(([date, amount]) => ({ date, amount }));
    res.json({
      stats: {
        total,
        max,
        count,
        firstDate,
        chartData
      }
    });
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('Backend server started on port', PORT);
});
