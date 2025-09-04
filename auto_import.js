// auto_import.js
// Скрипт для регулярного импорта истории Telegram-канала (userbot)
// Запускает telegram_history_import.js по расписанию

const { exec } = require('child_process');

// Интервал в миллисекундах (например, 1 час = 3600000)
const INTERVAL = 60 * 60 * 1000; // 1 час

function runImport() {
  console.log(`[${new Date().toISOString()}] Запуск импорта истории...`);
  exec('node telegram_history_import.js', (error, stdout, stderr) => {
    if (error) {
      console.error(`[${new Date().toISOString()}] Ошибка импорта:`, error.message);
      return;
    }
    if (stderr) {
      console.error(`[${new Date().toISOString()}] STDERR:`, stderr);
    }
    console.log(`[${new Date().toISOString()}] Импорт завершён.`);
    if (stdout) console.log(stdout);
  });
}

// Первый запуск сразу
runImport();
// Далее — по расписанию
setInterval(runImport, INTERVAL);
