// == Содержимое скрипта для расширения Chrome ==
// chrome.runtime.onMessage.addListener((request, sender, sendResponse) => { ... });

// === АНАЛИТИКА КЛИЕНТА: Сайдбар в чате ===
function getClientNameAndId() {
  const nameElem = document.querySelector('.chat-header_chatName__xl9eG');
  const idElem = Array.from(document.querySelectorAll('.userdata-chat-customdata_title__UdS6_'))
    .find(el => el.textContent.trim().toLowerCase().includes('casino id'));
  let clientId = null;
  if (idElem) {
    const info = idElem.parentElement.querySelector('.userdata-chat-customdata_info__pOKNF input');
    if (info) clientId = info.value;
  }
  return {
    name: nameElem ? nameElem.textContent.trim() : null,
    id: clientId
  };
}

// --- Модальное окно для AI ответа ---
function showAIModal(question) {
  // --- Миграция старых промтов в первую папку ---
  if (!localStorage.getItem('poStyles1') && localStorage.getItem('poStyles')) {
    localStorage.setItem('poStyles1', localStorage.getItem('poStyles'));
  }
  document.getElementById('po-ai-modal')?.remove();
  const modal = document.createElement('div');
  modal.id = 'po-ai-modal';
  modal.style = `position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:10020;background:rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;`;
  modal.innerHTML = `
    <div style="background:#23272f;color:#fff;border-radius:14px;min-width:420px;max-width:98vw;min-height:120px;max-height:80vh;padding:28px 24px 18px 24px;box-shadow:0 4px 32px #000a;display:flex;flex-direction:row;align-items:flex-start;position:relative;gap:28px;">
      <button id="po-ai-modal-close" style="position:absolute;top:12px;right:16px;background:none;border:none;font-size:22px;color:#fff;cursor:pointer;">×</button>
      <div style="flex:2;min-width:220px;max-width:420px;">
        <div style="display:flex;gap:4px;margin-bottom:10px;">
          <button id="po-ai-tab-1" class="po-ai-tab" style="flex:1;padding:7px 0;border:none;border-radius:8px 8px 0 0;background:#00eaff;color:#23272f;font-weight:bold;cursor:pointer;">Папка 1</button>
          <button id="po-ai-tab-2" class="po-ai-tab" style="flex:1;padding:7px 0;border:none;border-radius:8px 8px 0 0;background:#23272f;color:#90caf9;cursor:pointer;">Папка 2</button>
          <button id="po-ai-tab-3" class="po-ai-tab" style="flex:1;padding:7px 0;border:none;border-radius:8px 8px 0 0;background:#23272f;color:#90caf9;cursor:pointer;">Папка 3</button>
          <button id="po-ai-tab-4" class="po-ai-tab" style="flex:1;padding:7px 0;border:none;border-radius:8px 8px 0 0;background:#23272f;color:#90caf9;cursor:pointer;">Папка 4</button>
          <button id="po-ai-tab-5" class="po-ai-tab" style="flex:1;padding:7px 0;border:none;border-radius:8px 8px 0 0;background:#23272f;color:#90caf9;cursor:pointer;">Папка 5</button>
        </div>
        <h3 style="margin:0 0 12px 0;text-align:center;">Варианты ответа</h3>
        <div id="po-ai-answers" style="width:100%;max-width:420px;"></div>
        <button id="po-ai-generate-btn" style="margin-top:14px;padding:6px 18px;background:#00eaff;color:#23272f;border:none;border-radius:8px;cursor:pointer;font-size:15px;box-shadow:0 2px 8px #00eaff44;">Сгенерировать ещё</button>
      </div>
      <div style="flex:1;min-width:160px;max-width:220px;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
          <span style="font-size:15px;">Стили:</span>
          <button id="po-ai-edit-styles" title="Редактировать стили" style="margin-left:4px;">⚙️</button>
        </div>
        <div id="po-ai-tag-cloud" style="display:flex;flex-wrap:wrap;gap:6px;"></div>
      </div>
    </div>
    <div id="po-ai-styles-modal" style="display:none;position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:10021;background:rgba(0,0,0,0.35);align-items:center;justify-content:center;">
      <div style="background:#fff;color:#222;border-radius:10px;padding:18px;min-width:260px;max-width:90vw;max-height:80vh;overflow-y:auto;position:relative;">
        <h4>Стили общения</h4>
        <div id="po-ai-styles-list"></div>
        <button id="po-ai-add-style-btn">Добавить стиль</button>
        <button id="po-ai-close-styles-btn" style="float:right;">Закрыть</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  document.getElementById('po-ai-modal-close').onclick = () => modal.remove();

  // --- Работа со стилями ---
  // --- 5 коллекций стилей ---
  let activeTab = +(localStorage.getItem('poActiveTab') || 0); // 0..4
  function getStyles(tab=activeTab) {
    const key = 'poStyles' + (tab+1);
    return JSON.parse(localStorage.getItem(key) || 'null') || [
      { name: 'Деловой', prompt: 'Ты — вежливый и лаконичный сотрудник поддержки Pocket Option. Отвечай официально и по делу.' },
      { name: 'Дружелюбный', prompt: 'Ты — дружелюбный и позитивный помощник Pocket Option. Отвечай тепло, поддерживай клиента.' },
      { name: 'Разговорный', prompt: 'Ты — неформальный помощник Pocket Option. Можно использовать простые слова, шутки, эмодзи.' }
    ];
  }
  function setStyles(styles, tab=activeTab) {
    const key = 'poStyles' + (tab+1);
    localStorage.setItem(key, JSON.stringify(styles));
  }
  function getDefaultStyleIdx(tab=activeTab) {
    const key = 'poDefaultStyleIdx' + (tab+1);
    return +(localStorage.getItem(key) || 0);
  }
  function setDefaultStyleIdx(idx, tab=activeTab) {
    const key = 'poDefaultStyleIdx' + (tab+1);
    localStorage.setItem(key, idx);
  }

  // --- Tag cloud для выбора стилей ---
  const tagCloud = modal.querySelector('#po-ai-tag-cloud');
  let selectedIdxs = [getDefaultStyleIdx()];
  function renderTagCloud() {
    const styles = getStyles();
    tagCloud.innerHTML = '';
    styles.forEach((s, i) => {
      const tag = document.createElement('span');
      tag.innerText = s.name;
      tag.style = `padding:4px 10px;border-radius:16px;font-size:14px;cursor:pointer;user-select:none;transition:all 0.15s;` +
        (selectedIdxs.includes(i)
          ? 'background:#00eaff;color:#23272f;font-weight:bold;box-shadow:0 0 8px #00eaff77;'
          : 'background:#23272f;color:#90caf9;border:1px solid #00eaff;');
      tag.onclick = () => {
        if (selectedIdxs.includes(i)) {
          if (selectedIdxs.length > 1) selectedIdxs = selectedIdxs.filter(idx => idx !== i);
        } else {
          selectedIdxs.push(i);
        }
        renderTagCloud();
      };
      tagCloud.appendChild(tag);
    });
  }
  renderTagCloud();
  // --- Логика переключения вкладок ---
  function switchTab(tabIdx) {
    activeTab = tabIdx;
    localStorage.setItem('poActiveTab', tabIdx);
    for (let i = 1; i <= 5; i++) {
      const tabBtn = document.getElementById('po-ai-tab-' + i);
      if (!tabBtn) continue;
      tabBtn.classList.toggle('po-ai-tab-active', tabIdx === (i-1));
      tabBtn.style.background = tabIdx === (i-1) ? '#00eaff' : '#23272f';
      tabBtn.style.color = tabIdx === (i-1) ? '#23272f' : '#90caf9';
    }
    selectedIdxs = [getDefaultStyleIdx()];
    renderTagCloud();
  }
  for (let i = 1; i <= 5; i++) {
    document.getElementById('po-ai-tab-' + i).onclick = () => switchTab(i-1);
  }
  // При открытии — активировать сохранённую вкладку
  setTimeout(() => switchTab(activeTab), 0);

  // --- Модалка редактирования стилей ---
  const stylesModal = modal.querySelector('#po-ai-styles-modal');
  modal.querySelector('#po-ai-edit-styles').onclick = () => {
    renderStylesList();
    stylesModal.style.display = 'flex';
  };
  modal.querySelector('#po-ai-close-styles-btn').onclick = () => {
    stylesModal.style.display = 'none';
  };
  // --- Модалка редактирования промта стиля ---
  function showPromptEditModal(idx, initialName, initialPrompt, onSave, initialTab = activeTab) {
    document.getElementById('po-ai-edit-prompt-modal')?.remove();
    const modal = document.createElement('div');
    modal.id = 'po-ai-edit-prompt-modal';
    modal.style = 'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:10030;background:rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;';
    let folderOptions = '';
    for (let i = 0; i < 5; i++) {
      folderOptions += `<option value="${i}" ${i===initialTab?'selected':''}>Папка ${i+1}</option>`;
    }
    modal.innerHTML = `
      <div style="background:#fff;color:#222;border-radius:12px;padding:32px 32px 24px 32px;min-width:480px;max-width:98vw;max-height:90vh;overflow-y:auto;position:relative;box-shadow:0 8px 48px #0007;">
        <h4 style="margin-top:0;">${idx === null ? 'Добавить стиль' : 'Редактировать стиль'}</h4>
        <div style="margin-bottom:16px;">
          <label>Название стиля:<br>
            <input id="po-ai-edit-style-name" type="text" style="width:100%;padding:10px 12px;font-size:17px;border-radius:7px;border:1.5px solid #bbb;" value="${initialName || ''}">
          </label>
        </div>
        <div style="margin-bottom:18px;">
          <label>Папка:<br>
            <select id="po-ai-edit-style-folder" style="width:100%;padding:8px 12px;font-size:16px;border-radius:7px;border:1.5px solid #bbb;">${folderOptions}</select>
          </label>
        </div>
        <div style="margin-bottom:18px;">
          <label>Промт для ИИ:<br>
            <textarea id="po-ai-edit-style-prompt" style="width:100%;min-height:180px;max-height:420px;padding:12px 12px;font-size:16px;border-radius:7px;border:1.5px solid #bbb;resize:vertical;">${initialPrompt || ''}</textarea>
          </label>
        </div>
        <div style="text-align:right;">
          <button id="po-ai-edit-style-cancel" style="margin-right:16px;padding:8px 24px;font-size:15px;">Отмена</button>
          <button id="po-ai-edit-style-save" style="padding:8px 28px;background:#00eaff;color:#23272f;border:none;border-radius:8px;cursor:pointer;font-size:16px;font-weight:bold;">Сохранить</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector('#po-ai-edit-style-cancel').onclick = () => modal.remove();
    modal.querySelector('#po-ai-edit-style-save').onclick = () => {
      const name = modal.querySelector('#po-ai-edit-style-name').value.trim();
      const promptText = modal.querySelector('#po-ai-edit-style-prompt').value.trim();
      const folderIdx = +modal.querySelector('#po-ai-edit-style-folder').value;
      if (!name || !promptText) {
        alert('Заполните все поля!');
        return;
      }
      onSave(name, promptText, folderIdx);
      modal.remove();
    };
  }

  function renderStylesList() {
    const styles = getStyles();
    const list = stylesModal.querySelector('#po-ai-styles-list');
    list.innerHTML = '';
    styles.forEach((s, i) => {
      const div = document.createElement('div');
      div.style = 'margin-bottom:8px;padding:6px;border:1px solid #ccc;border-radius:6px;';
      div.innerHTML = `<b>${s.name}</b><br><small>${s.prompt.replace(/\n/g,'<br>')}</small><br>` +
        `<button data-edit="${i}">✏️</button> <button data-del="${i}">🗑️</button> <input type="radio" name="defaultStyle" value="${i}" ${getDefaultStyleIdx()==i?'checked':''} title="Стиль по умолчанию"> по умолчанию`;
      list.appendChild(div);
    });
    list.querySelectorAll('button[data-edit]').forEach(btn => {
      btn.onclick = () => {
        const idx = +btn.dataset.edit;
        const styles = getStyles();
        showPromptEditModal(idx, styles[idx].name, styles[idx].prompt, (name, promptText, folderIdx) => {
          if (folderIdx === activeTab) {
            styles[idx] = { name, prompt: promptText };
            setStyles(styles);
          } else {
            // Переносим стиль в другую папку
            let destStyles = getStyles(folderIdx);
            destStyles.push({ name, prompt: promptText });
            setStyles(destStyles, folderIdx);
            styles.splice(idx, 1);
            setStyles(styles);
          }
          renderTagCloud();
          renderStylesList();
        }, activeTab);
      };
    });
    list.querySelectorAll('button[data-del]').forEach(btn => {
      btn.onclick = () => {
        const idx = +btn.dataset.del;
        let styles = getStyles();
        if (styles.length <= 1) return alert('Должен быть хотя бы один стиль!');
        styles.splice(idx, 1);
        setStyles(styles);
        if (selectedIdxs.includes(idx)) selectedIdxs = [0];
        renderTagCloud();
        renderStylesList();
        // fetchAnswers(); // УБРАНО: теперь генерация только по кнопке
      };
    });
    list.querySelectorAll('input[type="radio"][name="defaultStyle"]').forEach(radio => {
      radio.onchange = () => {
        setDefaultStyleIdx(radio.value);
        selectedIdxs = [Number(radio.value)];
        renderTagCloud();
        renderStylesList();
        // fetchAnswers(); // УБРАНО: теперь генерация только по кнопке
      };
    });
  }
  stylesModal.querySelector('#po-ai-add-style-btn').onclick = () => {
    showPromptEditModal(null, '', '', (name, promptText) => {
      const styles = getStyles();
      styles.push({ name, prompt: promptText });
      setStyles(styles);
      renderTagCloud();
      renderStylesList();
      fetchAnswers();
    });
  };

  // --- Генерация вариантов ответа ---
  const answersDiv = modal.querySelector('#po-ai-answers');
  async function fetchAnswers() {
    const styles = getStyles();
    const prompts = selectedIdxs.map(idx => styles[idx]?.prompt).filter(Boolean);
    const stylePrompt = prompts.join('\n\n');
    // Получаем имя клиента для подстановки
    const client = (typeof getClientNameAndId === 'function') ? getClientNameAndId() : { name: null };
    const clientName = client && client.name ? client.name : '';
    let answers = [];
    try {
      const resp = await fetch('http://localhost:3000/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, stylePrompt, n: 5, clientName })
      });
      const data = await resp.json();
      // Разбиваем на варианты (если пришло одним текстом)
      if (Array.isArray(data.answers)) {
        answers = data.answers.flatMap(ans => ans.split(/\n?\d+\.[\s\-]*/).filter(Boolean));
      } else if (typeof data.answers === 'string') {
        answers = data.answers.split(/\n?\d+\.[\s\-]*/).filter(Boolean);
      }
      if (!answers.length) answers = ['Ошибка генерации ответа'];
    } catch {
      answers = [
        'Ошибка генерации ответа',
        'Проверьте соединение с backend',
        'Попробуйте ещё раз'
      ];
    }
    answersDiv.innerHTML = '';
    // Показываем только один вариант (первый)
    const ans = answers[0] || 'Ошибка генерации ответа';
    const btn = document.createElement('button');
    btn.className = 'answer-option';
    btn.innerText = ans.trim();
    btn.style = 'margin: 8px 0; padding: 8px; border: 1px solid #00eaff; border-radius: 8px; background: #23272f; color: #fff; cursor: pointer; transition: background 0.2s; width:100%; text-align:left;';
    btn.onmouseover = () => btn.style.background = '#263040';
    btn.onmouseout = () => btn.style.background = '#23272f';
    btn.onclick = () => {
      // Вставка в нужное поле ввода (ql-editor)
        const quill = document.querySelector('.chat-input_input__Om7Bh .ql-editor[contenteditable="true"]');
        if (quill) {
          quill.focus();
          document.execCommand('selectAll', false, null);
          document.execCommand('insertText', false, ans.trim());
        } else {
          // fallback: обычное поле
          const input = document.querySelector('textarea, input[type="text"]');
          if (input) {
            input.value = ans.trim();
            input.dispatchEvent(new Event('input', { bubbles: true }));
          }
        }
        modal.remove();
      };
    answersDiv.appendChild(btn);
  }
  modal.querySelector('#po-ai-generate-btn').onclick = fetchAnswers;
  // fetchAnswers(); // УБРАНО: теперь генерация только по кнопке
}

// --- АНАЛИТИКА В ОСНОВНОМ САЙДБАРЕ ---
function insertAnalyticsToMainSidebar(stats, client) {
  // Найти основной сайдбар (где кнопка Save)
  const mainSidebar = document.querySelector('.chat-sidebar_container__W5S5Y');
  if (!mainSidebar) return;
  let analyticsBlock = document.getElementById('po-main-analytics');
  if (analyticsBlock) analyticsBlock.remove();
  analyticsBlock = document.createElement('div');
  analyticsBlock.id = 'po-main-analytics';
  analyticsBlock.style = 'margin:18px 0 0 0;';
  analyticsBlock.innerHTML = `
    <details open style="background:#23272f;color:#fff;border-radius:8px;padding:10px 14px;">
      <summary style="font-size:16px;cursor:pointer;outline:none;">Аналитика по депозитам</summary>
      <div style="margin:10px 0 0 0;font-size:15px;">
        <b>Клиент:</b> ${client.name || '-'}<br>
        <b>Casino ID:</b> ${client.id || '-'}<br>
        ${stats ? `
          <b>Всего депозитов:</b> ${stats.count}<br>
          <b>Сумма депозитов:</b> $${stats.total}<br>
          <b>Макс. депозит:</b> $${stats.max}<br>
          <b>Первый депозит:</b> ${stats.firstDate || '-'}
        ` : '<span style="color:#f55">Нет данных по депозитам</span>'}
      </div>
    </details>
  `;
  // Вставить после кнопки Save (ищем по тексту)
  const saveBtn = Array.from(mainSidebar.querySelectorAll('button')).find(b => b.textContent.toLowerCase().includes('save'));
  if (saveBtn && saveBtn.parentElement) {
    saveBtn.parentElement.insertBefore(analyticsBlock, saveBtn.nextSibling);
  } else {
    mainSidebar.appendChild(analyticsBlock);
  }
}

// --- Автоматическая вставка аналитики при загрузке сайдбара ---
function autoInsertAnalytics() {
  const client = getClientNameAndId();
  if (!client.id && !client.name) return;
  fetchAnalyticsAndInsert(client);
}
async function fetchAnalyticsAndInsert(client) {
  let resp, data;
  try {
    if (client.id) {
      resp = await fetch(`http://localhost:3000/api/analytics/by-id/${encodeURIComponent(client.id)}`);
      if (!resp.ok) throw new Error('Сервер не отвечает или не найден');
      data = await resp.json();
      if (!data.stats && client.name) {
        resp = await fetch(`http://localhost:3000/api/analytics/${encodeURIComponent(client.name)}`);
        if (!resp.ok) throw new Error('Сервер не отвечает или не найден');
        data = await resp.json();
      }
    } else {
      resp = await fetch(`http://localhost:3000/api/analytics/${encodeURIComponent(client.name)}`);
      if (!resp.ok) throw new Error('Сервер не отвечает или не найден');
      data = await resp.json();
    }
    insertAnalyticsToMainSidebar(data.stats, client);
  } catch (e) {
    // Не показываем alert, просто не вставляем блок
  }
}

// --- MutationObserver для сайдбара ---
const mainSidebarObserver = new MutationObserver(() => {
  autoInsertAnalytics();
});
mainSidebarObserver.observe(document.body, { childList: true, subtree: true });
setTimeout(autoInsertAnalytics, 800);

// --- Переопределяем addAnalyticsButtonToChatHeader ---
function addAnalyticsButtonToChatHeader() {
  const header = document.querySelector('.chat-header_chatName__xl9eG');
  if (!header || document.getElementById('po-analytics-btn')) return;
  const btn = document.createElement('button');
  btn.id = 'po-analytics-btn';
  btn.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" style="vertical-align:middle;"><rect x="3" y="13" width="3" height="7" rx="1.5" fill="#00eaff"/><rect x="8.5" y="9" width="3" height="11" rx="1.5" fill="#00eaff"/><rect x="14" y="5" width="3" height="15" rx="1.5" fill="#00eaff"/></svg>';
  btn.title = 'Аналитика';
  btn.style = 'margin-left:14px;padding:4px 7px 4px 7px;background:#23272f;border:none;border-radius:8px;cursor:pointer;font-size:14px;box-shadow:0 2px 8px #00eaff44;transition:background 0.2s;display:inline-flex;align-items:center;justify-content:center;';
  btn.onmouseover = () => btn.style.background = '#1a222b';
  btn.onmouseout = () => btn.style.background = '#23272f';
  btn.onclick = async () => {
    const client = getClientNameAndId();
    if (!client.id && !client.name) return alert('Не найдено имя или ID клиента!');
    let resp, data;
    try {
      if (client.id) {
        resp = await fetch(`http://localhost:3000/api/analytics/by-id/${encodeURIComponent(client.id)}`);
        if (!resp.ok) throw new Error('Сервер не отвечает или не найден');
        data = await resp.json();
        if (!data.stats && client.name) {
          resp = await fetch(`http://localhost:3000/api/analytics/${encodeURIComponent(client.name)}`);
          if (!resp.ok) throw new Error('Сервер не отвечает или не найден');
          data = await resp.json();
        }
      } else {
        resp = await fetch(`http://localhost:3000/api/analytics/${encodeURIComponent(client.name)}`);
        if (!resp.ok) throw new Error('Сервер не отвечает или не найден');
        data = await resp.json();
      }
      insertAnalyticsToMainSidebar(data.stats, client);
    } catch (e) {
      alert('Ошибка запроса аналитики: ' + (e.message || e));
    }
  };
  header.parentElement.appendChild(btn);
}

// --- Кнопка AI Response возле каждого сообщения клиента ---
function addAIButtonsToClientMessages() {
  document.querySelectorAll('.chat-message_incoming__Ezoh8 .chat-message_content__GS5P8').forEach(content => {
    if (content.querySelector('.po-ai-msg-btn')) return; // уже есть кнопка
    const pre = content.querySelector('pre');
    if (!pre) return;
    const btn = document.createElement('button');
    btn.className = 'po-ai-msg-btn';
    btn.innerText = 'AI Response';
    btn.onclick = (e) => {
      e.stopPropagation();
      showAIModal(pre.innerText.trim());
    };
    content.appendChild(btn);
  });
}

// --- Стилизация кнопок AI Response ---
function styleAIMsgButtons() {
  document.querySelectorAll('.po-ai-msg-btn').forEach(btn => {
    btn.style.background = '#23272f';
    btn.style.color = '#fff';
    btn.style.border = 'none';
    btn.style.borderRadius = '8px';
    btn.style.fontSize = '13px';
    btn.style.padding = '4px 10px';
    btn.style.margin = '10px 0 0 0';
    btn.style.display = 'block';
    btn.style.width = '100px';
    btn.style.boxShadow = '0 0 4px 1px #00eaff33, 0 2px 8px #0002';
    btn.style.transition = 'background 0.2s, color 0.2s, box-shadow 0.2s';
    btn.style.float = 'none';
    btn.style.textAlign = 'center';
    btn.style.cursor = 'pointer';
    btn.style.position = 'relative';
    // Мягкий неоновый блик
    let glow = btn.querySelector('.po-ai-glow');
    if (!glow) {
      glow = document.createElement('span');
      glow.className = 'po-ai-glow';
      glow.style.position = 'absolute';
      glow.style.left = 0;
      glow.style.top = 0;
      glow.style.width = '100%';
      glow.style.height = '100%';
      glow.style.borderRadius = '8px';
      glow.style.pointerEvents = 'none';
      glow.style.boxShadow = '0 0 8px 2px #00eaff22, 0 0 16px 4px #00eaff11';
      glow.style.opacity = '0.4';
      glow.style.animation = 'po-ai-blink 2.2s linear infinite';
      btn.appendChild(glow);
    }
    glow.style.boxShadow = '0 0 8px 2px #00eaff22, 0 0 16px 4px #00eaff11';
    glow.style.opacity = '0.4';
    btn.onmouseover = () => {
      btn.style.background = '#313543';
      btn.style.color = '#90caf9';
      btn.style.boxShadow = '0 0 8px 2px #00eaff55, 0 2px 8px #0002';
      glow.style.opacity = '0.7';
    };
    btn.onmouseout = () => {
      btn.style.background = '#23272f';
      btn.style.color = '#fff';
      btn.style.boxShadow = '0 0 4px 1px #00eaff33, 0 2px 8px #0002';
      glow.style.opacity = '0.4';
    };
  });
  // Добавляем CSS-анимацию блика, если ещё не добавлена
  if (!document.getElementById('po-ai-blink-style')) {
    const style = document.createElement('style');
    style.id = 'po-ai-blink-style';
    style.innerHTML = `@keyframes po-ai-blink {
      0% { opacity: 0.4; filter: blur(0px); }
      40% { opacity: 0.7; filter: blur(1px); }
      60% { opacity: 0.4; filter: blur(0px); }
      100% { opacity: 0.4; filter: blur(0px); }
    }`;
    document.head.appendChild(style);
  }
}
const styleObserver = new MutationObserver(styleAIMsgButtons);
styleObserver.observe(document.body, { childList: true, subtree: true });
styleAIMsgButtons();

// MutationObserver для динамического добавления кнопки аналитики
const analyticsBtnObserver = new MutationObserver(addAnalyticsButtonToChatHeader);
analyticsBtnObserver.observe(document.body, { childList: true, subtree: true });
addAnalyticsButtonToChatHeader();

// MutationObserver для динамического добавления кнопок AI Response
const aiMsgBtnObserver = new MutationObserver(addAIButtonsToClientMessages);
aiMsgBtnObserver.observe(document.body, { childList: true, subtree: true });
addAIButtonsToClientMessages();

// --- Подсветка чатов без депозитов ---
async function highlightChatsWithoutDeposits() {
  // Собираем все элементы чатов
  const chatItems = document.querySelectorAll('.chats-list-item_container__o9_Ps');
  for (const item of chatItems) {
    // Получаем имя клиента из DOM
    const nameElem = item.querySelector('.chats-list-item_name__lchX8');
    if (!nameElem) continue;
    const clientName = nameElem.textContent.trim();
    // Проверяем кэш, чтобы не делать лишних запросов
    if (!item.dataset.poDepositChecked) {
      try {
        const resp = await fetch(`http://localhost:3000/api/analytics/${encodeURIComponent(clientName)}`);
        if (resp.ok) {
          const data = await resp.json();
          if (!data.stats || !data.stats.count) {
            // Нет депозитов — подсветить
            item.style.background = '#0d223a';
            item.style.color = '#fff';
            nameElem.style.color = '#00eaff';
          } else {
            // Сбросить стиль если есть депозиты
            item.style.background = '';
            item.style.color = '';
            nameElem.style.color = '';
          }
        }
      } catch {}
      item.dataset.poDepositChecked = '1';
    }
  }
}
// MutationObserver для списка чатов
const chatListObserver = new MutationObserver(() => {
  highlightChatsWithoutDeposits();
});
chatListObserver.observe(document.body, { childList: true, subtree: true });
setTimeout(highlightChatsWithoutDeposits, 1000);

// --- Вспомогательные функции для генерации сигналов ---
function randomFrom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// === Кнопка "Дать сигнал" рядом с кнопкой вложений в чате ===
(function addSignalButtonToChatInput() {
  function insertToChatInput(text) {
    const quill = document.querySelector('.chat-input_input__Om7Bh .ql-editor[contenteditable="true"]');
    if (quill) {
      quill.focus();
      document.execCommand('selectAll', false, null);
      document.execCommand('insertText', false, text);
    } else {
      const input = document.querySelector('textarea, input[type="text"]');
      if (input) {
        input.value = text;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
  }

  function tryAddButton() {
    // Ищем поле ввода сообщения
    const input = document.querySelector('.chat-input_input__Om7Bh .ql-editor[contenteditable="true"]');
    if (!input) return;
    
    // Ищем контейнер с кнопками действий
    const actionsContainer = input.closest('.chat-input_inputContainer__zPUXz');
    if (!actionsContainer) return;
    
    // Находим контейнер с кнопкой вложений (attachments)
    const attachmentsContainer = actionsContainer.querySelector('.chat-input_attachmentButton__eLg_7');
    if (!attachmentsContainer) return;
    
    // Проверяем, не добавлена ли уже кнопка сигнала
    if (document.getElementById('po-signal-btn')) return;
    
    // Создаем кнопку сигнала
    const btn = document.createElement('button');
    btn.id = 'po-signal-btn';
    btn.title = 'Дать сигнал';
    btn.type = 'button';
    btn.className = 'chat-input_button__F_Pvf';
    btn.style = 'background:none;border:none;padding:4px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;margin-right:4px;';
    btn.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M13 2L3 14H12L11 22L21 10H13L13 2Z" fill="#00eaff"/></svg>`;
    
    btn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      showSignalModal();
    };

    // Добавляем кнопку перед кнопкой вложений
    attachmentsContainer.parentElement.insertBefore(btn, attachmentsContainer);
  }

  // Наблюдатель за изменениями DOM для динамического добавления кнопки
  const obs = new MutationObserver(tryAddButton);
  obs.observe(document.body, { childList: true, subtree: true });
  setTimeout(tryAddButton, 1000);
})();

// === ВЫГРУЗКА ЧАТОВ В OBSIDIAN ===
// --- Парсер всех чатов ---
function collectAllChats() {
  const chatNodes = document.querySelectorAll('.chats-list-item_container__o9_Ps');
  const today = new Date().toISOString().slice(0, 10);
  window.chats = Array.from(chatNodes).map(node => {
    const nickname = node.querySelector('.chats-list-item_name__lchX8')?.innerText?.trim() || 'Без имени';
    const tags = Array.from(node.querySelectorAll('.chats-list-item_tag__urc0s')).map(t => t.innerText.trim());
    const lastMsg = node.querySelector('.chats-list-item_contentText__yAtHk span')?.innerText?.trim() || '';
    const time = node.querySelector('.chats-list-item_updateDate__xb_HK')?.innerText?.trim() || '';
    const chatHistory = [{
      text: lastMsg,
      from: 'client',
      time: time,
      date: today
    }];
    return {
      nickname,
      telegram: '',
      date: today,
      chatHistory,
      tags
    };
  });
  console.log('window.chats:', window.chats);
}

// --- Парсер текущего чата ---
function collectCurrentChat() {
  const nickname = document.querySelector('.chats-list-item_name__lchX8')?.innerText?.trim() || 'Без имени';
  const telegram = '';
  const today = new Date().toISOString().slice(0, 10);
  const msgNodes = document.querySelectorAll('.message-row, .chat-message, .chats-list-item_content___6Q_A');
  const chatHistory = Array.from(msgNodes).map(node => {
    const text = node.querySelector('.chats-list-item_contentText__yAtHk span')?.innerText?.trim()
      || node.querySelector('span')?.innerText?.trim()
      || node.innerText?.trim()
      || '';
    const time = node.querySelector('.chats-list-item_updateDate__xb_HK')?.innerText?.trim()
      || node.querySelector('.message-time')?.innerText?.trim()
      || '';
    let from = 'client';
    if (node.innerText?.toLowerCase().includes('ai response') || node.innerText?.toLowerCase().includes('manager')) {
      from = 'manager';
    }
    return { text, from, time, date: today };
  }).filter(m => m.text);
  window.currentChat = {
    nickname,
    telegram,
    date: today,
    chatHistory
  };
  console.log('window.currentChat:', window.currentChat);
}

// --- Кнопка "Выгрузить все чаты" ---
(function() {
  const searchBox = document.querySelector('input[placeholder*="Search"], input[placeholder*="Поиск"]');
  if (searchBox && !document.getElementById('exportAllChatsBtn')) {
    const btn = document.createElement('button');
    btn.id = 'exportAllChatsBtn';
    btn.innerText = '⬇️ Выгрузить все чаты в Obsidian';
    btn.style = 'width:100%;margin-bottom:8px;background:#0eaaff;color:#fff;font-weight:bold;padding:8px;border-radius:6px;border:none;cursor:pointer;';
    btn.onclick = async () => {
      collectAllChats();
      if (!window.chats || !window.chats.length) return alert('Нет чатов для выгрузки!');
      if (!confirm('Выгрузить все чаты в Obsidian?')) return;
      try {
        const resp = await fetch('http://localhost:3000/export-all-chats-to-obsidian', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chatList: window.chats })
        });
        const data = await resp.json();
        alert('Выгружено: ' + (data.results?.filter(r=>r.success).length || 0) + ' чатов!');
      } catch {
        alert('Ошибка соединения с backend!');
      }
    };
    searchBox.parentElement.prepend(btn);
  }
})();

// --- Кнопка "Выгрузить этот чат" ---
(function() {
  const chatHeader = document.querySelector('.chat-header, .chats-list-item_info__Y66Dn, .chats-list-item_title__qj1nt');
  if (chatHeader && !document.getElementById('exportOneChatBtn')) {
    const btn = document.createElement('button');
    btn.id = 'exportOneChatBtn';
    btn.innerText = '⬇️ Выгрузить этот чат в Obsidian';
    btn.style = 'margin-bottom:8px;background:#0eaaff;color:#fff;font-weight:bold;padding:8px;border-radius:6px;border:none;cursor:pointer;display:block;width:100%';
    btn.onclick = async () => {
      collectCurrentChat();
      if (!window.currentChat || !window.currentChat.chatHistory.length) return alert('Нет данных чата!');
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
      } catch {
        alert('Ошибка соединения с backend!');
      }
    };
    chatHeader.prepend(btn);
  }
})();
