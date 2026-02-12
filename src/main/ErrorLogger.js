const fs = require('fs');
const path = require('path');
const { app } = require('electron');

class ErrorLogger {
    constructor() {
        this.logPath = path.join(app.getPath('userData'), 'error.log');
    }

    log(error, context = '') {
        const timestamp = new Date().toISOString();
        const errorMessage = error instanceof Error ? error.stack || error.message : JSON.stringify(error);
        const logEntry = `[${timestamp}] [${context}] ${errorMessage}\n----------------------------------------\n`;

        fs.appendFile(this.logPath, logEntry, (err) => {
            if (err) console.error('Failed to write to error log:', err);
        });

        console.error(`[ErrorLogger] ${context}:`, errorMessage);
    }
}

module.exports = new ErrorLogger();
