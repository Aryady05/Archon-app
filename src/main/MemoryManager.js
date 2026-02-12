const { BrowserView } = require('electron');

class MemoryManager {
    constructor(viewManager, suspendThresholdMs = 15 * 60 * 1000) { // Default 15 mins
        this.viewManager = viewManager;
        this.suspendThresholdMs = suspendThresholdMs;
        this.lastAccessed = new Map();

        // Start monitoring
        this.interval = setInterval(() => this.checkSuspension(), 60 * 1000); // Check every minute
    }

    updateActivity(appId) {
        this.lastAccessed.set(appId, Date.now());
    }

    updateThreshold(minutes) {
        this.suspendThresholdMs = minutes * 60 * 1000;
        console.log(`[MemoryManager] Threshold updated to ${minutes} minutes.`);
    }

    checkSuspension() {
        const now = Date.now();
        const activeAppId = this.viewManager.activeViewId;

        this.lastAccessed.forEach((timestamp, appId) => {
            // Don't suspend the active app
            if (appId === activeAppId) return;

            if (now - timestamp > this.suspendThresholdMs) {
                console.log(`[MemoryManager] App ${appId} inactive for ${Math.round((now - timestamp) / 60000)}m. Suspending...`);
                this.viewManager.suspendView(appId);
                this.lastAccessed.delete(appId); // Stop tracking until accessed again
            }
        });
    }

    stop() {
        clearInterval(this.interval);
    }
}

module.exports = MemoryManager;
