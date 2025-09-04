const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const dbPath = path.join(__dirname, 'knowledge-base', 'knowledge.db');
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}
const db = new Database(dbPath);

// Создание таблицы заметок с embedding
// embedding — массив чисел (vector), храним как JSON
const init = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      keywords TEXT,
      tags TEXT,
      date TEXT,
      source TEXT,
      embedding TEXT
    );
  `);
};

// Добавить заметку
const addNote = (note) => {
  const stmt = db.prepare(`INSERT INTO notes (question, answer, keywords, tags, date, source, embedding) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  stmt.run(note.question, note.answer, note.keywords, note.tags, note.date, note.source, JSON.stringify(note.embedding));
};

// Поиск похожих вопросов по embedding (косинусное сходство)
const searchByEmbedding = (embedding, limit = 3) => {
  const notes = db.prepare('SELECT * FROM notes WHERE embedding IS NOT NULL').all();
  const similarities = notes.map(n => {
    const emb = JSON.parse(n.embedding);
    const sim = cosineSimilarity(embedding, emb);
    return { ...n, similarity: sim };
  });
  return similarities.sort((a, b) => b.similarity - a.similarity).slice(0, limit);
};

function cosineSimilarity(a, b) {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

init();

module.exports = { db, init, addNote, searchByEmbedding };
