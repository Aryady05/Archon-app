const { BrowserView, session, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const MemoryManager = require('./MemoryManager');

const LAYOUT = {
    HEADER_HEIGHT: 40,
    SIDEBAR_WIDTH: 60,
    COMPACT_SIDEBAR_WIDTH: 50,
    DEFAULT_UA: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
};

class ViewManager {
    constructor(windowManager, dataManager) {
        console.log('[ViewManager] Initializing');
        this.windowManager = windowManager;
        this.dataManager = dataManager;
        this.views = new Map(); // recipeId -> BrowserView
        this.iconCache = new Map(); // recipeId -> base64/url
        this.activeViewId = null;
        this.secondaryViewId = null;
        this.isIncognito = false;
        this.globalUserAgent = null;
        this.globalCustomCss = null;

        this.globalCustomCss = null;
        this.pinnedApps = null; // Will be loaded from DB

        this.recipes = this.loadRecipes();
        this.loadPinnedApps();

        // Initialize Memory Manager (10 minutes threshold)
        this.memoryManager = new MemoryManager(this, 10 * 60 * 1000);

        this.layoutConfig = {
            sidebarPosition: 'left',
            compactMode: 'false'
        };
        this.safeMode = false;
        this.appLibraryView = null;
        this.appLibraryHideTimer = null;
    }

    createAppLibraryView() {
        if (this.appLibraryView) return;

        this.appLibraryView = new BrowserView({
            webPreferences: {
                nodeIntegration: true,
                contextIsolation: false, // For simple IPC
                sandbox: false,
                backgroundThrottling: false
            },
            backgroundColor: '#2d2d2d' // Match theme
        });

        this.appLibraryView.webContents.loadFile(path.join(__dirname, '../static/dropdown.html'));

        // Inject Apps
        this.appLibraryView.webContents.on('did-finish-load', () => {
            const apps = this.getAppList();
            this.appLibraryView.webContents.send('init-dropdown', apps);
        });
    }

    showAppLibrary(x, y) {
        if (!this.appLibraryView) this.createAppLibraryView();

        // Cancel any pending hide
        if (this.appLibraryHideTimer) {
            clearTimeout(this.appLibraryHideTimer);
            this.appLibraryHideTimer = null;
        }

        const win = this.windowManager.getNativeWindow();
        win.addBrowserView(this.appLibraryView);
        this.windowManager.setTopView(this.appLibraryView); // Ensure on top

        // Position: x, y passed from renderer (bottom-left of button)
        // Fixed width/height for now
        this.appLibraryView.setBounds({
            x: Math.round(x),
            y: Math.round(y),
            width: 200,
            height: 300 // Max height, CSS handles scroll
        });
    }

    hideAppLibrary() {
        if (this.appLibraryView) {
            this.windowManager.removeBrowserView(this.appLibraryView);
        }
    }

    scheduleHideAppLibrary() {
        if (this.appLibraryHideTimer) clearTimeout(this.appLibraryHideTimer);
        this.appLibraryHideTimer = setTimeout(() => {
            this.hideAppLibrary();
        }, 300); // 300ms grace period
    }

    cancelHideAppLibrary() {
        if (this.appLibraryHideTimer) {
            clearTimeout(this.appLibraryHideTimer);
            this.appLibraryHideTimer = null;
        }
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



    // New method to preload icons
    async loadIcons() {
    console.log('[ViewManager] Preloading icons...');
    const promises = this.recipes.map(async (recipe) => {
        if (recipe.iconUrl && !recipe.iconUrl.startsWith('http')) {
            try {
                const iconPath = path.join(__dirname, '../static', recipe.iconUrl);
                const iconData = await fs.promises.readFile(iconPath); // Async read
                const base64 = iconData.toString('base64');
                const mime = recipe.iconUrl.endsWith('.svg') ? 'image/svg+xml' : 'image/png';
                this.iconCache.set(recipe.id, `data:${mime};base64,${base64}`);
            } catch (e) {
                console.error(`[ViewManager] Failed to load local icon for ${recipe.id}:`, e);
            }
        } else if (recipe.iconUrl) {
            this.iconCache.set(recipe.id, recipe.iconUrl);
        }
    });
    await Promise.all(promises);
    console.log(`[ViewManager] Create cached ${this.iconCache.size} icons`);
}

updateLayoutConfig(key, value) {
    this.layoutConfig[key] = value;
    this.handleResize();
}

getAppList() {
    return this.recipes.map(({ id, name, url, iconUrl, pinned }) => {
        let processedIconUrl = this.iconCache.get(id) || iconUrl;

        // Check dynamic pinned state if initialized
        const isPinned = this.pinnedApps ? this.pinnedApps.includes(id) : pinned;

        return { id, name, url, iconUrl: processedIconUrl, pinned: isPinned };
    });
}

    async loadPinnedApps() {
    if (this.dataManager) {
        this.pinnedApps = await this.dataManager.getPinnedApps();
        // If nothing in DB, default to recipes (initially pinned ones)
        if (!this.pinnedApps) {
            this.pinnedApps = this.recipes.filter(r => r.pinned).map(r => r.id);
        }
    }
}

    async togglePin(appId) {
    if (!this.pinnedApps) {
        // Initialize from default recipes if not yet loaded
        this.pinnedApps = this.recipes.filter(r => r.pinned).map(r => r.id);
    }

    if (this.pinnedApps.includes(appId)) {
        this.pinnedApps = this.pinnedApps.filter(id => id !== appId);
    } else {
        this.pinnedApps.push(appId);
    }

    // Persist
    this.dataManager.savePinnedApps(this.pinnedApps);

    // Notify Renderer (Sidebar + App Library)
    const apps = this.getAppList();
    this.windowManager.getNativeWindow().webContents.send('app-list-updated', apps);

    // Update App Library View if it exists
    if (this.appLibraryView && !this.appLibraryView.webContents.isDestroyed()) {
        this.appLibraryView.webContents.send('init-dropdown', apps);
    }
}

createView(recipe) {
    if (this.views.has(recipe.id)) return;

    const view = new BrowserView({
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            partition: this.isIncognito ? `incognito:${recipe.id}` : `persist:${recipe.partition || 'default'}`,
            sandbox: true,
            preload: path.join(__dirname, '../preload/view.js')
        },
        backgroundColor: '#fff'
    });

    // Navigation Security: Handle external links
    view.webContents.on('will-navigate', (event, url) => {
        try {
            const origin = new URL(recipe.url).origin;
            if (!url.startsWith(origin)) {
                event.preventDefault();
                shell.openExternal(url);
                console.log(`[ViewManager] Blocked internal navigation to external URL: ${url}`);
            }
        } catch (e) {
            console.error('[ViewManager] Navigation check failed:', e);
        }
    });

    view.webContents.setWindowOpenHandler(({ url }) => {
        shell.openExternal(url);
        console.log(`[ViewManager] Opening external window: ${url}`);
        return { action: 'deny' };
    });

    // Permission Security: Block sensitive permissions
    view.webContents.session.setPermissionRequestHandler((webContents, permission, callback) => {
        const allowedPermissions = ['notifications', 'fullscreen'];
        if (allowedPermissions.includes(permission)) {
            callback(true);
        } else {
            console.warn(`[ViewManager] Denied permission request: ${permission} for ${recipe.id}`);
            callback(false);
        }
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

    if (recipeId === 'inbox') {
        // Hide current view
        if (this.activeViewId && this.views.has(this.activeViewId)) {
            const currentView = this.views.get(this.activeViewId);
            if (currentView) this.windowManager.removeBrowserView(currentView);
        }
        this.activeViewId = 'inbox';
        return;
    }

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

    // Handle old views
    const oldIds = this.getActiveIds();
    if (oldIds.includes(recipeId)) {
        this.windowManager.setTopView(view);
        // Ensure bounds are correct just in case
        this.updateViewBounds(view);
        return;
    }

    // Standard Single View Switch
    // 1. If split is active -> Clear secondary
    if (this.secondaryViewId) {
        const secView = this.views.get(this.secondaryViewId);
        if (secView) this.windowManager.removeBrowserView(secView);
        this.secondaryViewId = null;
        this.memoryManager.setSplitMode(false);

        // Notify Renderer about split clear
        this.windowManager.getNativeWindow().webContents.send('split-updated', {
            primaryId: recipeId, // Will be set below
            secondaryId: null
        });
    }

    // 2. Remove old primary if it exists
    if (this.activeViewId && this.activeViewId !== recipeId) {
        const activeView = this.views.get(this.activeViewId);
        if (activeView) this.windowManager.removeBrowserView(activeView);
    }

    // 3. Set new primary
    this.activeViewId = recipeId;
    this.windowManager.setBrowserView(view); // Use addBrowserView internally now
    this.updateViewBounds(view);
}

setSecondaryView(recipeId) {
    if (!this.activeViewId || this.activeViewId === recipeId) return;

    // Load if needed
    let view = this.views.get(recipeId);
    if (!view) {
        const recipe = this.recipes.find(r => r.id === recipeId);
        if (recipe) this.createView(recipe);
        view = this.views.get(recipeId);
    }

    if (this.secondaryViewId && this.secondaryViewId !== recipeId) {
        const oldSec = this.views.get(this.secondaryViewId);
        if (oldSec) this.windowManager.removeBrowserView(oldSec);
    }

    this.secondaryViewId = recipeId;
    this.memoryManager.setSplitMode(true);
    this.windowManager.setBrowserView(view); // Add the second view

    // Notify Renderer
    this.windowManager.getNativeWindow().webContents.send('split-updated', {
        primaryId: this.activeViewId,
        secondaryId: this.secondaryViewId
    });

    // Resize both
    this.handleResize();
}

toggleSplit() {
    if (this.secondaryViewId) {
        const secView = this.views.get(this.secondaryViewId);
        if (secView) this.windowManager.removeBrowserView(secView);
        this.secondaryViewId = null;
        this.memoryManager.setSplitMode(false);

        this.windowManager.getNativeWindow().webContents.send('split-updated', {
            primaryId: this.activeViewId,
            secondaryId: null
        });

        this.handleResize();
    }
}

handleResize() {
    this.getActiveIds().forEach(id => {
        const view = this.views.get(id);
        if (view) this.updateViewBounds(view);
    });
}

getActiveIds() {
    const ids = [];
    if (this.activeViewId) ids.push(this.activeViewId);
    if (this.secondaryViewId) ids.push(this.secondaryViewId);
    return ids;
}

updateViewBounds(view) {
    const { width, height } = this.windowManager.getNativeWindow().getContentBounds();
    const isCompact = String(this.layoutConfig.compactMode) === 'true';
    const sidebarWidth = isCompact ? LAYOUT.COMPACT_SIDEBAR_WIDTH : LAYOUT.SIDEBAR_WIDTH;

    const availableWidth = width - sidebarWidth;
    const xOffset = this.layoutConfig.sidebarPosition === 'right' ? 0 : sidebarWidth;
    const availableHeight = height - LAYOUT.HEADER_HEIGHT;

    const viewId = this.getRecipeIdByWebContents(view.webContents);

    if (this.secondaryViewId && (viewId === this.activeViewId || viewId === this.secondaryViewId)) {
        // SPLIT MODE BOUNDS
        const splitWidth = Math.floor(availableWidth / 2);
        const isPrimary = viewId === this.activeViewId;

        view.setBounds({
            x: Math.round(isPrimary ? xOffset : xOffset + splitWidth),
            y: LAYOUT.HEADER_HEIGHT,
            width: Math.round(splitWidth),
            height: Math.round(availableHeight)
        });
    } else {
        // FULL SCREEN BOUNDS
        view.setBounds({
            x: Math.round(xOffset),
            y: LAYOUT.HEADER_HEIGHT,
            width: Math.round(availableWidth),
            height: Math.round(availableHeight)
        });
    }

    view.setAutoResize({ width: true, height: true, horizontal: true, vertical: true });
}

    async toggleView(show) {
    if (!this.activeViewId) return;
    const view = this.views.get(this.activeViewId);

    if (view) {
        if (show) {
            // Restore View: Tell renderer to clear overlay
            this.windowManager.getNativeWindow().webContents.send('settings-overlay', { show: false });

            // Show Views
            // Small delay to prevent flash of white before overlay clears (optional, but good for polish)
            setTimeout(() => {
                this.updateViewBounds(view);
                if (this.secondaryViewId) {
                    const secView = this.views.get(this.secondaryViewId);
                    if (secView) this.updateViewBounds(secView);
                }
            }, 50);
        } else {
            // Hide View: Capture screenshot first
            try {
                const image = await view.webContents.capturePage();
                const dataUrl = image.toDataURL();

                // Send screenshot to renderer
                this.windowManager.getNativeWindow().webContents.send('settings-overlay', {
                    show: true,
                    screenshot: dataUrl
                });

                // Hide Views (move offscreen)
                view.setBounds({ x: -9999, y: 0, width: 0, height: 0 });
                if (this.secondaryViewId) {
                    const secView = this.views.get(this.secondaryViewId);
                    if (secView) secView.setBounds({ x: -9999, y: 0, width: 0, height: 0 });
                }
            } catch (e) {
                console.error('Failed to capture screenshot for settings overlay:', e);
                // Fallback: just hide
                view.setBounds({ x: 0, y: 0, width: 0, height: 0 });
            }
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

reloadView(id) {
    const view = this.views.get(id);
    if (view) {
        view.webContents.reload();
    }
}

    get activeRecipes() {
    return this.recipes;
}
}

module.exports = ViewManager;
