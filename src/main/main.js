const { app, BrowserWindow, ipcMain, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');
const DataManager = require('./DataManager');
const ViewManager = require('./ViewManager');
const WindowManager = require('./WindowManager');
const InboxManager = require('./InboxManager');
const errorLogger = require('./ErrorLogger');

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (require('electron-squirrel-startup')) {
  app.quit();
}

let mainWindow;
let splashWindow;
let dataManager;
let viewManager;

function createSplashWindow() {
  splashWindow = new BrowserWindow({
    width: 340,
    height: 340,
    transparent: false,
    frame: false,
    alwaysOnTop: true,
    resizable: false,
    center: true,
    backgroundColor: '#0b1120',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });

  splashWindow.loadFile(path.join(__dirname, '../static/splash.html'));

  splashWindow.on('closed', () => {
    splashWindow = null;
  });
}

function setupIpcHandlers(dataManager, viewManager, mainWindow) {
  // --- View Management ---
  ipcMain.on('switch-view', (event, recipeId) => {
    viewManager.switchView(recipeId);
  });

  ipcMain.on('set-secondary-view', (event, recipeId) => {
    viewManager.setSecondaryView(recipeId);
  });

  ipcMain.on('toggle-split', (event) => {
    viewManager.toggleSplit();
  });

  ipcMain.on('load-recipe', (event, recipe) => {
    viewManager.createView(recipe);
  });

  ipcMain.handle('get-apps', () => {
    return viewManager.getAppList();
  });

  ipcMain.on('toggle-settings-view', (event, showSettings) => {
    viewManager.toggleView(!showSettings);
  });

  ipcMain.handle('get-app-order', async () => {
    return await dataManager.getAppOrder();
  });

  ipcMain.on('save-app-order', (event, order) => {
    dataManager.saveAppOrder(order);
  });

  // --- Data & Search ---
  ipcMain.on('index-data', (event, data) => {
    dataManager.indexItem(data);
  });

  ipcMain.handle('search-query', async (event, query) => {
    return await dataManager.search(query);
  });

  // --- Settings ---
  ipcMain.handle('get-settings', async () => {
    const settings = await dataManager.getSettings();
    if (settings) {
      if (settings.sidebarPosition) viewManager.updateLayoutConfig('sidebarPosition', settings.sidebarPosition);
      if (settings.compactMode) viewManager.updateLayoutConfig('compactMode', settings.compactMode);
      if (settings.theme) viewManager.updateLayoutConfig('theme', settings.theme);
      if (settings.safeMode) viewManager.setSafeMode(settings.safeMode === 'true');
    }
    return settings;
  });

  ipcMain.on('save-setting', (event, { key, value }) => {
    dataManager.saveSetting(key, value);
    if (['sidebarPosition', 'compactMode'].includes(key)) {
      viewManager.updateLayoutConfig(key, value);
    }
    if (key === 'incognitoMode') {
      viewManager.setIncognitoMode(value === 'true' || value === true);
    }
  });

  ipcMain.on('clear-cache', async () => {
    await viewManager.clearCache();
  });

  ipcMain.on('reload-view', (event, id) => {
    viewManager.reloadView(id);
  });

  ipcMain.on('show-context-menu', (event, template) => {
    const { Menu, MenuItem } = require('electron');
    const menu = Menu.buildFromTemplate(template.map(item => {
      if (item.action) {
        item.click = () => event.sender.send('context-menu-command', item.action, item.data);
      }
      return item;
    }));
    menu.popup({ window: BrowserWindow.fromWebContents(event.sender) });
  });

  ipcMain.on('show-app-library', (event, { x, y }) => {
    viewManager.showAppLibrary(x, y);
  });

  ipcMain.on('toggle-pin', (event, appId) => {
    viewManager.togglePin(appId);
  });

  ipcMain.on('hide-app-library', () => {
    viewManager.scheduleHideAppLibrary();
  });

  ipcMain.on('dropdown-hover', () => {
    viewManager.cancelHideAppLibrary();
  });

  ipcMain.on('dropdown-leave', () => {
    viewManager.scheduleHideAppLibrary();
  });

  ipcMain.on('app-selected', (event, appId) => {
    viewManager.switchView(appId);
    viewManager.hideAppLibrary();
  });

  ipcMain.on('toggle-startup', (event, enabled) => {
    app.setLoginItemSettings({ openAtLogin: enabled });
  });

  ipcMain.on('update-shortcut', (event, { action, shortcut }) => {
    try {
      globalShortcut.register(shortcut, () => {
        if (action === 'search') mainWindow.getNativeWindow().webContents.send('toggle-search');
      });
    } catch (e) {
      console.error('Failed to register shortcut', e);
    }
  });

  ipcMain.on('update-spellcheck', (event, enabled) => {
    viewManager.setSpellcheck(enabled);
  });

  ipcMain.on('update-advanced', (event, { type, value }) => {
    if (type === 'userAgent') viewManager.setGlobalUserAgent(value);
    if (type === 'customCss') viewManager.setGlobalCustomCss(value);
    if (type === 'safeMode') viewManager.setSafeMode(value === 'true' || value === true);
  });

  ipcMain.on('check-recipe-updates', async () => {
    await dataManager.checkForRecipeUpdates();
  });

  ipcMain.on('log-error', (event, { error, context }) => {
    errorLogger.log(error, `RENDERER: ${context || 'Unknown Base'}`);
  });
}

function createWindow() {
  createSplashWindow();

  mainWindow = new WindowManager();
  dataManager = new DataManager();
  viewManager = new ViewManager(mainWindow, dataManager);

  // Set initial opacity to 0 for fade-in
  const win = mainWindow.getNativeWindow();
  win.setOpacity(0);

  win.once('ready-to-show', () => {
    setTimeout(() => {
      if (splashWindow) splashWindow.close();
      win.show();

      // Fade in animation (approx 500ms)
      let opacity = 0;
      const fadeStep = 0.05;
      const intervalTime = 25; // 500ms / 20 steps

      const fadeInterval = setInterval(() => {
        opacity += fadeStep;
        if (opacity >= 1) {
          opacity = 1;
          clearInterval(fadeInterval);
        }
        win.setOpacity(opacity);
      }, intervalTime);
    }, 1500);
  });

  // Load content
  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
  if (isDev) {
    const loadURL = () => {
      mainWindow.getNativeWindow().loadURL('http://localhost:5173').catch(() => {
        setTimeout(loadURL, 1000);
      });
    };
    loadURL();
  } else {
    mainWindow.getNativeWindow().loadFile(path.join(__dirname, '../../dist/index.html'));
  }

  mainWindow.onResize = () => viewManager.handleResize();

  // Initialize all IPC handlers
  setupIpcHandlers(dataManager, viewManager, mainWindow);
}

app.whenReady().then(() => {
  console.log('App is ready');
  createWindow();
  console.log('Window created');

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });

  // Register shortcuts
  globalShortcut.register('CommandOrControl+1', () => {
    const app = viewManager.getAppList()[0];
    if (app) {
      viewManager.switchView(app.id);
      mainWindow.getNativeWindow().webContents.send('shortcut-switch', app.id);
    }
  });
  globalShortcut.register('CommandOrControl+2', () => {
    const app = viewManager.getAppList()[1];
    if (app) {
      viewManager.switchView(app.id);
      mainWindow.getNativeWindow().webContents.send('shortcut-switch', app.id);
    }
  });

  globalShortcut.register('CommandOrControl+K', () => {
    mainWindow.getNativeWindow().webContents.send('toggle-search');
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('render-process-gone', (event, webContents, details) => {
  errorLogger.log(`Process Gone: ${details.reason} (Exit Code: ${details.exitCode})`, 'MAIN PROCESS MONITOR');

  if (viewManager) {
    viewManager.handleCrash(webContents);
  }
});

app.on('child-process-gone', (event, details) => {
  errorLogger.log(`Child Process Gone: ${details.type} - ${details.reason} (Exit Code: ${details.exitCode})`, 'MAIN PROCESS MONITOR');
});
