const { BrowserView, session } = require('electron');
const path = require('path');
const MemoryManager = require('./MemoryManager');

const LAYOUT = {
    HEADER_HEIGHT: 40,
    SIDEBAR_WIDTH: 60,
    COMPACT_SIDEBAR_WIDTH: 50,
    DEFAULT_UA: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
};

class ViewManager {
    constructor(windowManager) {
        console.log('[ViewManager] Initializing');
        this.windowManager = windowManager;
        this.views = new Map(); // recipeId -> BrowserView
        this.activeViewId = null;
        this.isIncognito = false;
        this.globalUserAgent = null;
        this.globalCustomCss = null;

        this.recipes = this.loadRecipes();

        // Initialize Memory Manager (10 minutes threshold)
        this.memoryManager = new MemoryManager(this, 10 * 60 * 1000);

        this.layoutConfig = {
            sidebarPosition: 'left',
            compactMode: 'false'
        };
        this.safeMode = false;
    }

    setSafeMode(enabled) {
        this.safeMode = enabled;
        console.log(`[ViewManager] Safe Mode: ${enabled ? 'ON (Recipe injection disabled)' : 'OFF'}`);
    }

    loadRecipes() {
        try {
            const recipes = require('../recipes');
            console.log(`[ViewManager] Loaded ${recipes.length} recipes`);
            return recipes;
        } catch (error) {
            console.error('[ViewManager] Failed to load recipes:', error);
            return [];
        }
    }

    updateLayoutConfig(key, value) {
        this.layoutConfig[key] = value;
        this.handleResize();
    }

    getAppList() {
        return this.recipes.map(({ id, name, url, iconUrl }) => ({ id, name, url, iconUrl }));
    }

    createView(recipe) {
        if (this.views.has(recipe.id)) return;

        const view = new BrowserView({
            webPreferences: {
                nodeIntegration: false,
                contextIsolation: true,
                partition: this.isIncognito ? `incognito:${recipe.id}` : `persist:${recipe.partition || 'default'}`,
                sandbox: false,
                preload: path.join(__dirname, '../preload/view.js')
            },
            backgroundColor: '#fff'
        });

        const userAgent = this.globalUserAgent || recipe.userAgent || LAYOUT.DEFAULT_UA;
        view.webContents.setUserAgent(userAgent);
        view.webContents.loadURL(recipe.url);

        view.webContents.on('did-finish-load', () => {
            if (this.globalCustomCss) view.webContents.insertCSS(this.globalCustomCss);
            if (recipe.customCSS) view.webContents.insertCSS(recipe.customCSS);
        });

        this.views.set(recipe.id, view);

        view.webContents.on('ipc-message', (event, channel, ...args) => {
            if (channel === 'view-ready') {
                if (!this.safeMode) {
                    view.webContents.send('init-recipe', recipe);
                } else {
                    console.log(`[ViewManager] Safe Mode active: Skipping recipe for ${recipe.id}`);
                }
            }
            if (channel === 'notification-update') {
                this.windowManager.handleNotification(recipe.id, args[0]);
            }
        });

        if (!this.activeViewId) {
            this.switchView(recipe.id);
        }
    }

    suspendView(recipeId) {
        const view = this.views.get(recipeId);
        if (!view) return;

        if (this.activeViewId === recipeId) {
            this.windowManager.removeBrowserView(view);
            this.activeViewId = null;
        }

        try {
            if (!view.webContents.isDestroyed()) {
                view.webContents.close();
            }
        } catch (e) {
            console.error(`[ViewManager] Error suspending ${recipeId}:`, e);
        }

        this.views.delete(recipeId);
        console.log(`[ViewManager] Suspended ${recipeId}`);
    }

    setSpellcheck(enabled) {
        session.defaultSession.setSpellCheckerEnabled(enabled);

        const partitions = new Set(this.recipes.map(r => `persist:${r.partition || 'default'}`));
        partitions.forEach(partition => {
            session.fromPartition(partition).setSpellCheckerEnabled(enabled);
        });
    }

    setGlobalUserAgent(ua) {
        this.globalUserAgent = ua;
        session.defaultSession.setUserAgent(ua || '');
    }

    setGlobalCustomCss(css) {
        this.globalCustomCss = css;
        this.views.forEach(view => {
            view.webContents.insertCSS(css || '');
        });
    }

    async clearCache() {
        await session.defaultSession.clearCache();
        const partitions = new Set(this.recipes.map(r => `persist:${r.partition || 'default'}`));
        for (const partition of partitions) {
            await session.fromPartition(partition).clearCache();
        }
    }

    switchView(recipeId) {
        this.memoryManager.updateActivity(recipeId);

        let view = this.views.get(recipeId);

        if (!view) {
            const recipe = this.recipes.find(r => r.id === recipeId);
            if (recipe) {
                this.createView(recipe);
                view = this.views.get(recipeId);
            } else {
                return;
            }
        }

        if (this.activeViewId && this.activeViewId !== recipeId) {
            const oldView = this.views.get(this.activeViewId);
            if (oldView) this.windowManager.removeBrowserView(oldView);
        }

        this.activeViewId = recipeId;
        this.windowManager.setBrowserView(view);
        this.updateViewBounds(view);
    }

    handleResize() {
        if (this.activeViewId) {
            const view = this.views.get(this.activeViewId);
            if (view) this.updateViewBounds(view);
        }
    }

    updateViewBounds(view) {
        const { width, height } = this.windowManager.getNativeWindow().getContentBounds();
        const isCompact = String(this.layoutConfig.compactMode) === 'true';
        const sidebarWidth = isCompact ? LAYOUT.COMPACT_SIDEBAR_WIDTH : LAYOUT.SIDEBAR_WIDTH;

        const x = this.layoutConfig.sidebarPosition === 'right' ? 0 : sidebarWidth;
        const w = width - sidebarWidth;

        view.setBounds({
            x: Math.round(x),
            y: LAYOUT.HEADER_HEIGHT,
            width: Math.round(w),
            height: height - LAYOUT.HEADER_HEIGHT
        });

        view.setAutoResize({ width: true, height: true, horizontal: true, vertical: true });
    }

    toggleView(show) {
        if (!this.activeViewId) return;
        const view = this.views.get(this.activeViewId);
        if (view) {
            if (show) {
                this.updateViewBounds(view);
            } else {
                view.setBounds({ x: 0, y: 0, width: 0, height: 0 });
            }
        }
    }

    handleCrash(webContents) {
        const recipeId = this.getRecipeIdByWebContents(webContents);
        if (recipeId) {
            console.error(`[ViewManager] View ${recipeId} crashed!`);
            const view = this.views.get(recipeId);
            if (this.activeViewId === recipeId) {
                this.windowManager.removeBrowserView(view);
            }
            this.views.delete(recipeId);
            this.windowManager.getNativeWindow().webContents.send('app-crashed', recipeId);
        }
    }

    getRecipeIdByWebContents(webContents) {
        for (const [id, view] of this.views.entries()) {
            if (view.webContents.id === webContents.id) return id;
        }
        return null;
    }
}

module.exports = ViewManager;
