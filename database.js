const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

function createDatabase(filename = process.env.DATABASE_PATH || path.join(__dirname, 'data', 'users.sqlite')) {
    if (filename !== ':memory:') {
        fs.mkdirSync(path.dirname(path.resolve(filename)), { recursive: true });
    }

    const database = new Database(filename);
    database.pragma('journal_mode = WAL');
    database.pragma('foreign_keys = ON');
    database.exec(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE COLLATE NOCASE,
            password_hash TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    `);
    return database;
}

module.exports = { createDatabase };