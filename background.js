// Фоновый скрипт для расширения
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "saveToKnowledgeBase",
    title: "Сохранить в базу",
    contexts: ["selection"]
  });
  chrome.contextMenus.create({
    id: "requestAIAnswer",
    title: "Запросить ответ",
    contexts: ["selection"]
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "saveToKnowledgeBase") {
    chrome.tabs.sendMessage(tab.id, { action: "saveToKnowledgeBase", text: info.selectionText });
  }
  if (info.menuItemId === "requestAIAnswer") {
    chrome.tabs.sendMessage(tab.id, { action: "requestAIAnswer", text: info.selectionText });
  }
});

// Открытие popup как отдельного окна по запросу из content.js
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'openPopup') {
    chrome.windows.create({
      url: chrome.runtime.getURL('popup.html'),
      type: 'popup',
      width: 420,
      height: 600
    });
  }
});
