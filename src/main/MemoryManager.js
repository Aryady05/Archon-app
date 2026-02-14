const { BrowserView } = require('electron');

class MemoryManager {
    constructor(viewManager, suspendThresholdMs = 5 * 60 * 1000) {
        this.viewManager = viewManager;
        this.suspendThresholdMs = suspendThresholdMs;
        this.lastAccessed = new Map();
        this.maxConcurrentApps = 5;
        this.isSplitMode = false;

        // Start monitoring
        this.interval = setInterval(() => this.checkSuspension(), 60 * 1000);
    }

    setSplitMode(enabled) {
        this.isSplitMode = enabled;
        this.maxConcurrentApps = enabled ? 2 : 5;
        console.log(`[MemoryManager] Split Mode: ${enabled}. Limit: ${this.maxConcurrentApps}`);
        if (enabled) {
            // Immediately clean up background apps when entering split mode
            this.maintainConcurrencyLimit();
        }
    }

    updateActivity(appId) {
        this.lastAccessed.set(appId, Date.now());
        // Check if we exceed max apps immediately on switch
        this.maintainConcurrencyLimit(appId);
    }

    updateThreshold(minutes) {
        this.suspendThresholdMs = minutes * 60 * 1000;
        console.log(`[MemoryManager] Threshold updated to ${minutes} minutes.`);
    }

    maintainConcurrencyLimit(activeAppId) {
        const activeViews = Array.from(this.viewManager.views.keys());
        const protectedIds = this.viewManager.getActiveIds(); // Helper to get primary + secondary

        if (activeViews.length > this.maxConcurrentApps) {
            // Find the oldest accessed app that is NOT the current one
            let oldestAppId = null;
            let oldestTime = Infinity;

            for (const appId of activeViews) {
                if (protectedIds.includes(appId)) continue;

                const lastTime = this.lastAccessed.get(appId) || 0;
                if (lastTime < oldestTime) {
                    oldestTime = lastTime;
                    oldestAppId = appId;
                }
            }

            if (oldestAppId) {
                console.log(`[MemoryManager] Exceeded max apps (${this.maxConcurrentApps}). Suspending oldest: ${oldestAppId}`);
                this.viewManager.suspendView(oldestAppId);
                this.lastAccessed.delete(oldestAppId);
            }
        }
    }

    checkSuspension() {
        const now = Date.now();
        const protectedIds = this.viewManager.getActiveIds();

        this.lastAccessed.forEach((timestamp, appId) => {
            if (protectedIds.includes(appId)) return;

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
