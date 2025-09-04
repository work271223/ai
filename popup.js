// popup.js: обработка UI всплывающего окна
// --- Стили общения ---
const DEFAULT_STYLES = [
  { name: 'Деловой', prompt: 'Ты — вежливый и лаконичный сотрудник поддержки Pocket Option. Отвечай официально и по делу.' },
  { name: 'Дружелюбный', prompt: 'Ты — дружелюбный и позитивный помощник Pocket Option. Отвечай тепло, поддерживай клиента.' },
  { name: 'Разговорный', prompt: 'Ты — неформальный помощник Pocket Option. Можно использовать простые слова, шутки, эмодзи.' }
];
function getStyles() {
  return JSON.parse(localStorage.getItem('poStyles') || 'null') || DEFAULT_STYLES;
}
function setStyles(styles) {
  localStorage.setItem('poStyles', JSON.stringify(styles));
}
function renderStylesSelect() {
  const styles = getStyles();
  const select = document.getElementById('styleSelect');
  select.innerHTML = '';
  styles.forEach((s, i) => {
    const opt = document.createElement('option');
    opt.value = i;
    opt.innerText = s.name;
    select.appendChild(opt);
  });
}
function showStylesModal() {
  const modal = document.getElementById('stylesModal');
  const list = document.getElementById('stylesList');
  const styles = getStyles();
  list.innerHTML = '';
  styles.forEach((s, i) => {
    const div = document.createElement('div');
    div.style = 'margin-bottom:8px;padding:6px;border:1px solid #ccc;border-radius:6px;';
    div.innerHTML = `<b>${s.name}</b><br><small>${s.prompt}</small><br>` +
      `<button data-edit="${i}">✏️</button> <button data-del="${i}">🗑️</button>`;
    list.appendChild(div);
  });
  list.querySelectorAll('button[data-edit]').forEach(btn => {
    btn.onclick = () => {
      const idx = +btn.dataset.edit;
      const styles = getStyles();
      const name = prompt('Название стиля:', styles[idx].name);
      if (!name) return;
      const promptText = prompt('Промт для ИИ:', styles[idx].prompt);
      if (!promptText) return;
      styles[idx] = { name, prompt: promptText };
      setStyles(styles);
      renderStylesSelect();
      showStylesModal();
    };
  });
  list.querySelectorAll('button[data-del]').forEach(btn => {
    btn.onclick = () => {
      const idx = +btn.dataset.del;
      let styles = getStyles();
      if (styles.length <= 1) return alert('Должен быть хотя бы один стиль!');
      styles.splice(idx, 1);
      setStyles(styles);
      renderStylesSelect();
      showStylesModal();
    };
  });
  document.getElementById('addStyleBtn').onclick = () => {
    const name = prompt('Название стиля:');
    if (!name) return;
    const promptText = prompt('Промт для ИИ:');
    if (!promptText) return;
    const styles = getStyles();
    styles.push({ name, prompt: promptText });
    setStyles(styles);
    renderStylesSelect();
    showStylesModal();
  };
  document.getElementById('closeStylesBtn').onclick = () => {
    modal.style.display = 'none';
  };
  modal.style.display = 'flex';
}
document.getElementById('editStylesBtn').onclick = showStylesModal;
renderStylesSelect();

window.onload = async function() {
  // Получить вопрос из query string
  const params = new URLSearchParams(window.location.search);
  let question = params.get('question') || '';
  if (!question) {
    question = prompt('Введите вопрос для генерации ответа:');
    if (!question) return;
  }
  // Запросить похожие ответы из базы
  let context = '';
  try {
    const resp = await fetch('http://localhost:3000/notes/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: question })
    });
    const data = await resp.json();
    if (data.results && data.results.length > 0) {
      context = data.results.map(r => r.answer).join('\n');
    }
  } catch {}
  // Запросить варианты ответа у ИИ
  let answers = [];
  try {
    const styleIdx = document.getElementById('styleSelect').value || 0;
    const styles = getStyles();
    const stylePrompt = styles[styleIdx]?.prompt || styles[0].prompt;
    const resp = await fetch('http://localhost:3000/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, context, stylePrompt })
    });
    const data = await resp.json();
    answers = data.answers || [];
  } catch {
    answers = [
      'Ошибка генерации ответа',
      'Проверьте соединение с backend',
      'Попробуйте ещё раз'
    ];
  }
  const answersDiv = document.getElementById('answers');
  answersDiv.innerHTML = '';
  answers.forEach((ans, idx) => {
    const div = document.createElement('div');
    div.className = 'answer-option';
    div.innerText = ans;
    div.onclick = () => {
      navigator.clipboard.writeText(ans);
      alert('Ответ скопирован в буфер обмена! Вставьте его в чат.');
    };
    answersDiv.appendChild(div);
  });
  document.getElementById('settingsBtn').onclick = () => {
    alert('Открыть настройки (заглушка)');
  };
  document.getElementById('styleSelect').onchange = () => window.location.reload();
};
// --- Кнопка выгрузки всех чатов ---
document.getElementById('exportAllChatsBtn').onclick = async () => {
  if (!confirm('Выгрузить все чаты в Obsidian?')) return;
  // Получить список чатов (пример: из window.chats или API)
  let chatList = window.chats || [];
  if (!chatList.length) {
    alert('Нет чатов для выгрузки!');
    return;
  }
  try {
    const resp = await fetch('http://localhost:3000/export-all-chats-to-obsidian', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chatList })
    });
    const data = await resp.json();
    if (data.results && data.results.length) {
      alert('Выгружено: ' + data.results.filter(r=>r.success).length + ' чатов!');
    } else {
      alert('Ошибка выгрузки!');
    }
  } catch (e) {
    alert('Ошибка соединения с backend!');
  }
};
// --- Кнопка выгрузки одного чата (пример для UI чата) ---
if (window.isChatView) {
  const chatHeader = document.querySelector('.chat-header') || document.body;
  const btn = document.createElement('button');
  btn.innerText = '⬇️ Выгрузить этот чат в Obsidian';
  btn.style = 'margin-bottom:8px;background:#0eaaff;color:#fff;font-weight:bold;display:block;width:100%';
  btn.onclick = async () => {
    if (!window.currentChat) return alert('Нет данных чата!');
    if (!confirm('Выгрузить этот чат в Obsidian?')) return;
    try {
      const resp = await fetch('http://localhost:3000/export-chat-to-obsidian', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(window.currentChat)
      });
      const data = await resp.json();
      if (data.success) {
        alert('Чат выгружен в Obsidian!');
      } else {
        alert('Ошибка выгрузки чата!');
      }
    } catch (e) {
      alert('Ошибка соединения с backend!');
    }
  };
  chatHeader.prepend(btn);
}
