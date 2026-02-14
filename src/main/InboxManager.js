const { ipcMain } = require('electron');

class InboxManager {
    constructor(viewManager, windowManager) {
        this.viewManager = viewManager;
        this.windowManager = windowManager;
        this.messages = new Map(); // recipeId -> Message[]
        this.pollingIntervals = new Map(); // recipeId -> Interval
        this.POLL_frequency = 5000; // 5 seconds

        this.init();
    }

    init() {
        ipcMain.handle('get-inbox-messages', () => this.getAllMessages());

        // Listen for view creation to start polling
        // We'll need to hook into ViewManager for this, or just poll existing views periodically
        setInterval(() => this.pollAllViews(), this.POLL_frequency);
    }

    async pollAllViews() {
        // Iterate over all active views in ViewManager
        for (const [recipeId, view] of this.viewManager.views) {
            const recipe = this.viewManager.recipes.find(r => r.id === recipeId);
            if (!recipe || !recipe.inbox) continue;

            try {
                // Execute scraper in the view
                const result = await view.webContents.executeJavaScript(`(${recipe.inbox?.scraper.toString()})()`);

                if (result && Array.isArray(result)) {
                    this.updateMessages(recipeId, result);
                }
            } catch (error) {
                console.warn(`[InboxManager] Failed to scrape ${recipeId}:`, error.message);
            }
        }
    }

    updateMessages(recipeId, newMessages) {
        // Simple overwrite for now, could be smarter (merge/dedup)
        this.messages.set(recipeId, newMessages);
        this.notifyRenderer();
    }

    getAllMessages() {
        const allMessages = [];
        for (const [recipeId, msgs] of this.messages) {
            allMessages.push(...msgs.map(m => ({ ...m, recipeId })));
        }
        return allMessages.sort((a, b) => b.timestamp - a.timestamp);
    }

    notifyRenderer() {
        const win = this.windowManager.getNativeWindow();
        if (win && !win.isDestroyed()) {
            win.webContents.send('inbox-update', this.getAllMessages());
        }
    }
}

module.exports = InboxManager;
