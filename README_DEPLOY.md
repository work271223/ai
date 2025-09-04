# Деплой расширения и backend на бесплатный хостинг

## 1. Подготовка backend (Node.js/Express)
- Сервер уже слушает PORT из переменной окружения (готово для Render, Railway, Cyclic и др.)
- Все обращения к backend в расширении должны использовать публичный URL (например, https://your-backend.onrender.com)

## 2. Бесплатные хостинги для Node.js
- [Render](https://render.com/) — просто, бесплатно, не спит
- [Railway](https://railway.app/) — просто, бесплатно, иногда спит
- [Cyclic](https://cyclic.sh/) — бесплатно, Node.js
- [Replit](https://replit.com/) — бесплатно, иногда спит

## 3. Инструкция по деплою на Render
1. Зарегистрируйтесь на https://render.com/
2. Создайте новый Web Service → подключите ваш GitHub-репозиторий
3. Build Command: `npm install`
4. Start Command: `node server.js`
5. Root Directory: (оставьте пустым, если server.js в корне)
6. После деплоя Render выдаст публичный URL, например: https://your-backend.onrender.com
7. В расширении (content.js, popup.js) замените все `http://localhost:3000` на этот URL

## 4. Установка расширения Chrome вручную
- Откройте chrome://extensions
- Включите режим разработчика
- Нажмите "Загрузить распакованное расширение" и выберите папку с расширением

## 5. Безопасность
- Не храните приватные ключи в публичном репозитории!
- Для OpenRouter и других API-ключей используйте переменные окружения на сервере (Render → Environment).

## 6. Использование
- После деплоя backend расширение будет работать с любого устройства, если в нем прописан публичный URL backend.

---

**Вопросы по деплою — пишите!**
