const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
    loadRecipe: (recipe) => ipcRenderer.send('load-recipe', recipe),
    switchView: (recipeId) => ipcRenderer.send('switch-view', recipeId),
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

    // System Info
    versions: process.versions,
    platform: process.platform
});
