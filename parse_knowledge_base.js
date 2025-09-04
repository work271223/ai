// parse_knowledge_base.js
// Функция для парсинга базы знаний Obsidian (KnowledgeBase/реакции.md)
const fs = require('fs');
const path = require('path');

function parseKnowledgeBase(filePath) {
  const text = fs.readFileSync(filePath, 'utf8');
  const categories = {};
  let current = null;
  text.split(/\r?\n/).forEach(line => {
    if (line.startsWith('## ')) {
      current = line.replace('## ', '').trim();
      categories[current] = [];
    } else if (line.startsWith('- ') && current) {
      categories[current].push(line.replace('- ', '').trim());
    }
  });
  return categories;
}

module.exports = parseKnowledgeBase;
