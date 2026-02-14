const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
    loadRecipe: (recipe) => ipcRenderer.send('load-recipe', recipe),
    switchView: (recipeId) => ipcRenderer.send('switch-view', recipeId),
    setSecondaryView: (recipeId) => ipcRenderer.send('set-secondary-view', recipeId),
    toggleSplit: () => ipcRenderer.send('toggle-split'),
    getApps: () => ipcRenderer.invoke('get-apps'),
    onShortcutSwitch: (callback) => ipcRenderer.on('shortcut-switch', (event, id) => callback(id)),
    onNotificationUpdate: (callback) => ipcRenderer.on('notification-update', (event, data) => callback(data)),

    // Search APIs
    search: (query) => ipcRenderer.invoke('search-query', query),
    onToggleSearch: (callback) => ipcRenderer.on('toggle-search', () => callback()),

    // Settings API
    getSettings: () => ipcRenderer.invoke('get-settings'),
    saveSetting: (key, value) => ipcRenderer.send('save-setting', { key, value }),
    toggleSettingsView: (isOpen) => ipcRenderer.send('toggle-settings-view', isOpen),
    clearCache: () => ipcRenderer.send('clear-cache'),

    // Order API
    getAppOrder: () => ipcRenderer.invoke('get-app-order'),
    saveAppOrder: (order) => ipcRenderer.send('save-app-order', order),

    // Behavior API
    updateHibernation: (minutes) => ipcRenderer.send('update-hibernation', minutes),
    toggleStartup: (enabled) => ipcRenderer.send('toggle-startup', enabled),
    updateShortcut: (action, shortcut) => ipcRenderer.send('update-shortcut', { action, shortcut }),

    // Language API
    updateSpellcheck: (enabled) => ipcRenderer.send('update-spellcheck', enabled),

    // Advanced API
    updateAdvanced: (type, value) => ipcRenderer.send('update-advanced', { type, value }),

    // Error Logging
    logError: (error, context) => ipcRenderer.send('log-error', { error, context }),
    onAppCrashed: (callback) => ipcRenderer.on('app-crashed', (event, id) => callback(id)),
    onSplitUpdated: (callback) => ipcRenderer.on('split-updated', (event, data) => callback(data)),
    onSettingsOverlay: (callback) => ipcRenderer.on('settings-overlay', (event, data) => callback(data)),

    // Native Polish
    showContextMenu: (template) => ipcRenderer.send('show-context-menu', template),
    reloadApp: (id) => ipcRenderer.send('reload-view', id),
    clearNotifications: (id) => ipcRenderer.send('clear-notifications', id),
    showAppLibrary: (xy) => ipcRenderer.send('show-app-library', xy),
    hideAppLibrary: () => ipcRenderer.send('hide-app-library'),
    togglePin: (id) => ipcRenderer.send('toggle-pin', id),
    onAppListUpdate: (callback) => ipcRenderer.on('app-list-updated', (event, apps) => callback(apps)),
    onContextMenuCommand: (callback) => ipcRenderer.on('context-menu-command', (event, command, data) => callback(command, data)),

    // Inbox API
    getInboxMessages: () => ipcRenderer.invoke('get-inbox-messages'),
    onInboxUpdate: (callback) => ipcRenderer.on('inbox-update', (event, messages) => callback(messages)),

    // System Info
    versions: process.versions,
    platform: process.platform
});
