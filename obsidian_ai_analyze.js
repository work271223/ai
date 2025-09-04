// obsidian_ai_analyze.js
// Скрипт для анализа всех чатов в ObsidianVault/Chats и автозаполнения тегов, аналитики, рекомендаций и AI Prompt

const fs = require('fs');
const path = require('path');
const axios = require('axios');

const CHATS_DIR = path.join(__dirname, 'ObsidianVault', 'Chats');
const OPENROUTER_API_KEY = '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';
const ANALYTICS_FILE = path.join(__dirname, 'ObsidianVault', 'KnowledgeBase', 'Аналитика.md');

// Функция для вызова AI (OpenRouter/OpenAI)
async function callAI(prompt) {
  const response = await axios.post(
    'https://openrouter.ai/api/v1/chat/completions',
    {
      model: 'openrouter/auto',
      messages: [
        { role: 'system', content: prompt }
      ],
      max_tokens: 512,
      temperature: 0.7
    },
    {
      headers: {
        'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'http://localhost:3000',
        'X-Title': 'Obsidian AI Analyzer'
      }
    }
  );
  return response.data.choices[0].message.content;
}

// Функция для обновления общей аналитики
function appendToAnalytics(section, text) {
  let analytics = fs.readFileSync(ANALYTICS_FILE, 'utf8');
  const regex = new RegExp(`(## ${section}\n)([\s\S]*?)(?=\n## |$)`, 'i');
  if (regex.test(analytics)) {
    analytics = analytics.replace(regex, `$1$2- ${text.trim()}\n`);
  } else {
    analytics += `\n## ${section}\n- ${text.trim()}\n`;
  }
  fs.writeFileSync(ANALYTICS_FILE, analytics, 'utf8');
}

// Функция для анализа одного чата
async function analyzeChat(filePath) {
  const text = fs.readFileSync(filePath, 'utf8');
  // Извлекаем историю чата
  const historyMatch = text.match(/## История чата\n([\s\S]*?)(\n##|$)/);
  const history = historyMatch ? historyMatch[1].trim() : '';
  if (!history) return;

  // Формируем промт для AI
  const prompt = `Ты — ассистент-аналитик. Проанализируй историю чата ниже.\n1. Сформируй краткую сводку по клиенту: статус, интересы, болевые точки, история депозитов, особенности общения, последний контакт.\n2. Проставь теги в истории чата (например, [TAG:ВОЗРАЖЕНИЕ], [TAG:ОТРАБОТАНО], [TAG:ДЕПОЗИТ]) в нужных местах.\n3. Сформулируй аналитику по клиенту: summary, ключевые возражения, успешные и неудачные кейсы.\n4. Дай рекомендации по стратегии общения.\n5. Сгенерируй индивидуальный AI Prompt для генерации ответов этому клиенту.\n6. Если есть успешный или неудачный опыт — выдели его отдельным блоком для общей базы знаний.\n\nИстория чата:\n${history}`;

  let aiResult;
  try {
    aiResult = await callAI(prompt);
  } catch (e) {
    console.error('Ошибка AI:', e.message);
    return;
  }

  // Парсим результат (ожидается структура: Сводка, История с тегами, Аналитика, Рекомендации, AI Prompt, Успешный/Неудачный опыт)
  const summaryMatch = aiResult.match(/Сводка[\s\S]*?:([\s\S]*?)\n(История|Аналитика|Рекомендации|AI Prompt|Успешный|Неудачный|$)/i);
  const taggedHistoryMatch = aiResult.match(/История[\s\S]*?:([\s\S]*?)\n(Аналитика|Рекомендации|AI Prompt|Успешный|Неудачный|$)/i);
  const analyticsMatch = aiResult.match(/Аналитика[\s\S]*?:([\s\S]*?)\n(Рекомендации|AI Prompt|Успешный|Неудачный|$)/i);
  const recsMatch = aiResult.match(/Рекомендации[\s\S]*?:([\s\S]*?)\n(AI Prompt|Успешный|Неудачный|$)/i);
  const promptMatch = aiResult.match(/AI Prompt[\s\S]*?:([\s\S]*?)\n(Успешный|Неудачный|$)/i);
  const successMatch = aiResult.match(/Успешный опыт[\s\S]*?:([\s\S]*?)\n(Неудачный|$)/i);
  const failMatch = aiResult.match(/Неудачный опыт[\s\S]*?:([\s\S]*?)\n|$/i);

  // Обновляем файл
  let newText = text
    .replace(/## Краткая сводка по клиенту[\s\S]*?(?=\n##|$)/, '')
    .replace(/## История чата[\s\S]*?(?=\n##|$)/, '')
    .replace(/## Аналитика по клиенту[\s\S]*?(?=\n##|$)/, '')
    .replace(/## Рекомендации по стратегии общения[\s\S]*?(?=\n##|$)/, '')
    .replace(/## AI Prompt[\s\S]*?(?=\n##|$)/, '');

  newText += '\n\n## Краткая сводка по клиенту\n' + (summaryMatch ? summaryMatch[1].trim() : '');
  newText += '\n\n## История чата\n' + (taggedHistoryMatch ? taggedHistoryMatch[1].trim() : history);
  newText += '\n\n## Аналитика по клиенту\n' + (analyticsMatch ? analyticsMatch[1].trim() : '');
  newText += '\n\n## Рекомендации по стратегии общения\n' + (recsMatch ? recsMatch[1].trim() : '');
  newText += '\n\n## AI Prompt\n' + (promptMatch ? promptMatch[1].trim() : '');

  fs.writeFileSync(filePath, newText.trim() + '\n', 'utf8');
  console.log('Обновлён:', path.basename(filePath));

  // Добавляем успешный/неудачный опыт в общую аналитику
  if (successMatch && successMatch[1].trim()) {
    appendToAnalytics('Успешные кейсы', successMatch[1]);
  }
  if (failMatch && failMatch[1] && failMatch[1].trim()) {
    appendToAnalytics('Неудачные кейсы', failMatch[1]);
  }
}

// Основная функция — анализ всех чатов
async function main() {
  const files = fs.readdirSync(CHATS_DIR).filter(f => f.endsWith('.md'));
  for (const file of files) {
    await analyzeChat(path.join(CHATS_DIR, file));
  }
  console.log('Готово!');
}

if (require.main === module) {
  main();
}
