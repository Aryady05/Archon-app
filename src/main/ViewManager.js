const { BrowserView } = require('electron');
const path = require('path');
const MemoryManager = require('./MemoryManager');

class ViewManager {
    constructor(windowManager) {
        console.log('Initializing ViewManager');
        this.windowManager = windowManager;
        this.views = new Map(); // recipeId -> BrowserView
        this.activeViewId = null;
        this.isIncognito = false;
        this.globalUserAgent = null;
        this.globalCustomCss = null;
        this.recipes = [];
        try {
            this.recipes = require('../recipes'); // Load recipes
            console.log('Loaded recipes:', this.recipes.length);
        } catch (error) {
            console.error('Failed to load recipes:', error);
        }

        // Initialize Memory Manager (10 minutes threshold for now)
        this.memoryManager = new MemoryManager(this, 10 * 60 * 1000);

        // Default layout config
        this.layoutConfig = {
            sidebarPosition: 'left',
            compactMode: 'false'
        };
    }

    updateLayoutConfig(key, value) {
        this.layoutConfig[key] = value;
        // Re-layout active view
        this.handleResize();
    }

    getAppList() {
        return this.recipes.map(r => ({ id: r.id, name: r.name, url: r.url, iconUrl: r.iconUrl }));
    }

    createView(recipe) {
        if (this.views.has(recipe.id)) {
            return; // Already exists
        }

        const view = new BrowserView({
            webPreferences: {
                nodeIntegration: false,
                contextIsolation: true,
                partition: this.isIncognito ? `incognito:${recipe.id}` : `persist:${recipe.partition || 'default'}`,
                sandbox: false, // Need ipcRenderer in preload
                preload: path.join(__dirname, '../preload/view.js')
            },
            backgroundColor: '#fff'
        });

        // User Agent Spoofing for compatibility (WhatsApp, Discord, etc.)
        const defaultUA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
        view.webContents.setUserAgent(this.globalUserAgent || recipe.userAgent || defaultUA);

        view.webContents.loadURL(recipe.url);

        // Inject Custom CSS
        view.webContents.on('did-finish-load', () => {
            if (this.globalCustomCss) {
                view.webContents.insertCSS(this.globalCustomCss);
            }
            if (recipe.customCSS) {
                view.webContents.insertCSS(recipe.customCSS);
            }
        });

        this.views.set(recipe.id, view);

        // Store recipe on the view object for easy access if needed, or just look up
        // view.recipe = recipe; 

        view.webContents.on('ipc-message', (event, channel, ...args) => {
            if (channel === 'view-ready') {
                view.webContents.send('init-recipe', recipe);
            }
            if (channel === 'notification-update') {
                // Forward to window manager / main
                this.windowManager.handleNotification(recipe.id, args[0]);
            }
        });

        // Initial auto-switch if it's the first one
        if (!this.activeViewId) {
            this.switchView(recipe.id);
        }
    }

    suspendView(recipeId) {
        const view = this.views.get(recipeId);
        if (view) {
            // If it's currently attached to the window (shouldn't be if inactive, but safety check)
            if (this.activeViewId === recipeId) {
                this.windowManager.removeBrowserView(view);
                this.activeViewId = null;
            }

            // Destroy the WebContents to free memory
            // Note: This kills the process. State is lost unless saved.
            try {
                // view.webContents.destroy(); // Optional: destroy contents explicitly if needed
                // BrowserView doesn't have a simple 'destroy', we just let it be GC'd 
                // but we DO need to destroy the webContents to stop the process.
                // Actually, just dropping the reference might not be enough in Electron.
                // Best practice: 
                if (!view.webContents.isDestroyed()) {
                    view.webContents.close(); // or destroy()
                }
            } catch (e) {
                console.error(`Error suspending view ${recipeId}:`, e);
            }

            this.views.delete(recipeId);
            console.log(`View ${recipeId} suspended (destroyed).`);
        }
    }

    setSpellcheck(enabled) {
        const { session } = require('electron');
        // Enable for default session
        session.defaultSession.setSpellCheckerEnabled(enabled);

        // Iterate all recipes and enable for persistent sessions too
        const partitions = new Set(this.recipes.map(r => `persist:${r.partition || 'default'}`));
        partitions.forEach(partition => {
            session.fromPartition(partition).setSpellCheckerEnabled(enabled);
        });
        console.log(`[ViewManager] Spellcheck set to: ${enabled}`);
    }

    setGlobalUserAgent(ua) {
        this.globalUserAgent = ua;
        // Apply to default session
        require('electron').session.defaultSession.setUserAgent(ua || '');
        console.log(`[ViewManager] Global User Agent set to: ${ua || 'default'}`);
    }

    setGlobalCustomCss(css) {
        this.globalCustomCss = css;
        // Apply to all existing views immediately
        this.views.forEach(view => {
            view.webContents.insertCSS(css || '');
        });
        console.log(`[ViewManager] Global Custom CSS updated.`);
    }

    async clearCache() {
        const { session } = require('electron');
        // Clear cache for default session
        await session.defaultSession.clearCache();
        console.log('[ViewManager] Default session cache cleared.');

        // Clear cache for all persistent partitions
        const partitions = new Set(this.recipes.map(r => `persist:${r.partition || 'default'}`));
        for (const partition of partitions) {
            await session.fromPartition(partition).clearCache();
            console.log(`[ViewManager] Cache cleared for partition: ${partition}`);
        }
    }

    switchView(recipeId) {
        // notify memory manager
        this.memoryManager.updateActivity(recipeId);

        let view = this.views.get(recipeId);

        // Dynamic optimizations: If view doesn't exist, create it
        if (!view) {
            console.log(`View ${recipeId} not found, creating dynamically...`);
            const recipe = this.recipes.find(r => r.id === recipeId);
            if (recipe) {
                this.createView(recipe);
                view = this.views.get(recipeId);
            } else {
                console.error(`Recipe ${recipeId} not found`);
                return;
            }
        }

        if (this.activeViewId && this.activeViewId !== recipeId) {
            const oldView = this.views.get(this.activeViewId);
            if (oldView) {
                this.windowManager.removeBrowserView(oldView);
            }
        }

        this.activeViewId = recipeId;
        this.windowManager.setBrowserView(view);
        this.updateViewBounds(view);
    }

    handleResize() {
        if (this.activeViewId) {
            const view = this.views.get(this.activeViewId);
            if (view) {
                this.updateViewBounds(view);
            }
        }
    }

    updateViewBounds(view) {
        const { width, height } = this.windowManager.getNativeWindow().getContentBounds(); // Use content bounds (client area)
        const headerHeight = 40; // Title bar height

        const isCompact = this.layoutConfig.compactMode === 'true' || this.layoutConfig.compactMode === true;
        const sidebarWidth = isCompact ? 50 : 60;

        let x = 0;
        let w = width;

        if (this.layoutConfig.sidebarPosition === 'right') {
            x = 0;
            w = width - sidebarWidth;
        } else {
            // Left sidebar
            x = sidebarWidth;
            w = width - sidebarWidth;
        }

        view.setBounds({
            x: Math.round(x),
            y: headerHeight,
            width: Math.round(w),
            height: height - headerHeight
        });
        // Ensure autore-size is correct
        view.setAutoResize({ width: true, height: true, horizontal: true, vertical: true });
    }

    toggleView(show) {
        if (!this.activeViewId) return;
        const view = this.views.get(this.activeViewId);
        if (view) {
            if (show) {
                this.updateViewBounds(view);
            } else {
                // Hide view by setting size to 0 or moving offscreen (safer)
                view.setBounds({ x: 0, y: 0, width: 0, height: 0 });
            }
        }
    }
    handleCrash(webContents) {
        const recipeId = this.getRecipeIdByWebContents(webContents);
        if (recipeId) {
            console.error(`View ${recipeId} crashed!`);

            // Remove the crashed view from the window immediately
            const view = this.views.get(recipeId);
            if (this.activeViewId === recipeId) {
                this.windowManager.removeBrowserView(view);
            }

            // We don't delete it from map yet? 
            // If we delete it, switchView will create a NEW one. 
            // So yes, delete it.
            this.views.delete(recipeId);

            // Notify Renderer to update UI (show restart button)
            this.windowManager.getNativeWindow().webContents.send('app-crashed', recipeId);
        }
    }

    getRecipeIdByWebContents(webContents) {
        for (const [id, view] of this.views.entries()) {
            if (view.webContents === webContents || view.webContents.id === webContents.id) {
                return id;
            }
        }
        return null;
    }
}

module.exports = ViewManager;
