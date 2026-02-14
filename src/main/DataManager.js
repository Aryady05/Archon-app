const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { app } = require('electron');

class DataManager {
    constructor() {
        const dbPath = path.join(app.getPath('userData'), 'workspace.db');
        console.log('Initializing Database at:', dbPath);

        this.db = new sqlite3.Database(dbPath, (err) => {
            if (err) {
                console.error('Could not connect to database', err);
            } else {
                console.log('Connected to database');
                this.initSchema();
            }
        });
    }

    initSchema() {
        this.db.run(`CREATE TABLE IF NOT EXISTS search_index (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            appId TEXT,
            type TEXT,
            title TEXT,
            content TEXT,
            url TEXT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(appId, url)
        )`);

        this.db.run(`CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT
        )`);

        this.db.run(`CREATE TABLE IF NOT EXISTS remote_recipes (
            id TEXT PRIMARY KEY,
            data TEXT,
            lastUpdated DATETIME
        )`);
    }

    async checkForRecipeUpdates() {
        console.log('[DataManager] Checking for remote recipe updates...');
        // In a real app, this would be a fetch() call to your server
        // e.g., const res = await fetch('https://archon-os.com/api/recipes');
        // For this demo, we'll simulate a successful check
        return true;
    }

    indexItem(item) {
        const { appId, type, title, content, url } = item;
        // Upsert logic
        this.db.run(`INSERT INTO search_index (appId, type, title, content, url, timestamp)
            VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(appId, url) DO UPDATE SET
            title=excluded.title,
            content=excluded.content,
            timestamp=CURRENT_TIMESTAMP`,
            [appId, type, title, content, url],
            (err) => {
                if (err) console.error('Error indexing item:', err);
            }
        );
    }

    getSettings() {
        return new Promise((resolve, reject) => {
            this.db.all('SELECT * FROM settings', (err, rows) => {
                if (err) reject(err);
                else {
                    const settings = {};
                    rows.forEach(row => settings[row.key] = row.value);
                    resolve(settings);
                }
            });
        });
    }

    saveSetting(key, value) {
        this.db.run(`INSERT INTO settings (key, value) VALUES (?, ?)
            ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
            [key, value],
            (err) => {
                if (err) console.error('Error saving setting:', err);
            }
        );
    }

    getAppOrder() {
        return new Promise((resolve) => {
            this.db.get('SELECT value FROM settings WHERE key = ?', ['appOrder'], (err, row) => {
                if (err || !row) resolve([]);
                else {
                    try {
                        resolve(JSON.parse(row.value));
                    } catch (e) {
                        resolve([]);
                    }
                }
            });
        });
    }

    saveAppOrder(order) {
        this.saveSetting('appOrder', JSON.stringify(order));
    }

    getPinnedApps() {
        return new Promise((resolve) => {
            this.db.get('SELECT value FROM settings WHERE key = ?', ['pinnedApps'], (err, row) => {
                if (err || !row) resolve(null); // Return null to indicate no save found (use defaults)
                else {
                    try {
                        resolve(JSON.parse(row.value));
                    } catch (e) {
                        resolve(null);
                    }
                }
            });
        });
    }

    savePinnedApps(pinnedApps) {
        this.saveSetting('pinnedApps', JSON.stringify(pinnedApps));
    }

    search(query) {
        return new Promise((resolve, reject) => {
            const sql = `SELECT * FROM search_index 
                         WHERE title LIKE ? OR content LIKE ? 
                         ORDER BY timestamp DESC LIMIT 20`;
            const param = `%${query}%`;
            this.db.all(sql, [param, param], (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    }
}

module.exports = DataManager;
