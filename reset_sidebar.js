const sqlite3 = require('sqlite3').verbose();
const path = require('node:path');
const os = require('node:os');

const dbPath = path.join(os.homedir(), 'AppData', 'Roaming', 'web-workspace-os', 'workspace.db');
const db = new sqlite3.Database(dbPath);

console.log('Opening database at:', dbPath);

db.run(`INSERT INTO settings (key, value) VALUES ('sidebarPosition', 'left') 
        ON CONFLICT(key) DO UPDATE SET value='left'`, (err) => {
    if (err) {
        console.error('Error updating sidebar position:', err);
    } else {
        console.log('Successfully set sidebarPosition to "left"');
    }
    db.close();
});
