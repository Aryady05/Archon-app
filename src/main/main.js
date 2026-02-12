const { app, BrowserWindow, ipcMain, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');
const DataManager = require('./DataManager');
const WindowManager = require('./WindowManager');
const ViewManager = require('./ViewManager');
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
    backgroundColor: '#1a1a1a',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  splashWindow.loadFile(path.join(__dirname, '../static/splash.html'));

  splashWindow.on('closed', () => {
    splashWindow = null;
  });
}

function createWindow() {
  // Show Splash first
  createSplashWindow();

  dataManager = new DataManager();
  mainWindow = new WindowManager();
  viewManager = new ViewManager(mainWindow);

  // Set initial opacity to 0 for fade-in
  const win = mainWindow.getNativeWindow();
  win.setOpacity(0);

  win.once('ready-to-show', () => {
    // Artificial delay for splash effect if needed, or just proceed
    // If initialization is too fast, splash might flicker. Let's ensure at least a small delay or just wait for load.
    // Given the request "Bootloading... initializing database... loading UI recipes", we simulate this flow naturally.

    setTimeout(() => {
      if (splashWindow) {
        splashWindow.close();
      }

      win.show();

      // Fade in animation (approx 500ms)
      let opacity = 0;
      const fadeStep = 0.05; // 20 steps
      const intervalTime = 500 / 20; // 25ms

      const fadeInterval = setInterval(() => {
        opacity += fadeStep;
        if (opacity >= 1) {
          opacity = 1;
          clearInterval(fadeInterval);
        }
        win.setOpacity(opacity);
      }, intervalTime);

    }, 1500); // Optional: keep splash for at least 1.5s so user sees it
  });

  // Load from Vite dev server in development, or local file in production
  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
  if (isDev) {
    console.log('Loading URL: http://localhost:5173');
    const loadURL = () => {
      mainWindow.getNativeWindow().loadURL('http://localhost:5173').then(() => {
        console.log('Window loaded URL successfully');
      }).catch(e => {
        console.error('Failed to load URL, retrying in 1s:', e);
        setTimeout(loadURL, 1000);
      });
    };
    loadURL();
  } else {
    console.log('Loading file: dist/index.html');
    mainWindow.getNativeWindow().loadFile(path.join(__dirname, '../../dist/index.html'));
  }

  // Ensure viewManager knows about the window resize
  mainWindow.onResize = () => {
    viewManager.handleResize();
  };

  ipcMain.on('switch-view', (event, recipeId) => {
    viewManager.switchView(recipeId);
  });

  // Alias for tab switching as requested
  ipcMain.on('switch-tab', (event, appId) => {
    viewManager.switchView(appId);
  });

  // Data / Search IPC
  ipcMain.on('index-data', (event, data) => {
    dataManager.indexItem(data);
  });

  ipcMain.handle('search-query', async (event, query) => {
    return await dataManager.search(query);
  });

  ipcMain.on('load-recipe', (event, recipe) => {
    viewManager.createView(recipe);
  });

  ipcMain.handle('get-apps', () => {
    return viewManager.getAppList();
  });

  // Settings IPC
  ipcMain.handle('get-settings', async () => {
    const settings = await dataManager.getSettings();
    if (settings) {
      if (settings.sidebarPosition) viewManager.updateLayoutConfig('sidebarPosition', settings.sidebarPosition);
      if (settings.compactMode) viewManager.updateLayoutConfig('compactMode', settings.compactMode);
      if (settings.theme) viewManager.updateLayoutConfig('theme', settings.theme); // Not used yet but good for future
    }
    return settings;
  });

  ipcMain.on('save-setting', (event, { key, value }) => {
    dataManager.saveSetting(key, value);
    // If layout setting changes, update views
    if (key === 'sidebarPosition' || key === 'compactMode') {
      const isRight = (key === 'sidebarPosition' && value === 'right');
      // We'd need to pass full settings or just specific updates to viewManager
      // For simplicity, let's just trigger a re-layout in ViewManager if we had a method
      // But ViewManager needs the current settings state.
      // Let's implement updateLayout in ViewManager.
      viewManager.updateLayoutConfig(key, value);
    }
    if (key === 'incognitoMode') {
      viewManager.setIncognitoMode(value === 'true' || value === true);
    }
  });

  ipcMain.on('clear-cache', async () => {
    await viewManager.clearCache();
  });

  // Behavior IPCs
  ipcMain.on('update-hibernation', (event, minutes) => {
    viewManager.memoryManager.updateThreshold(minutes);
  });

  ipcMain.on('toggle-startup', (event, enabled) => {
    app.setLoginItemSettings({
      openAtLogin: enabled
    });
  });

  // Simple shortcut re-registration (just for demo, ideally validate)
  ipcMain.on('update-shortcut', (event, { action, shortcut }) => {
    // Unregister old if needed (we'd need to store old one, skip for now or unregisterAll)
    // For now, let's just register/overwrite. Real implementation needs robust key management.
    try {
      globalShortcut.register(shortcut, () => {
        if (action === 'search') mainWindow.getNativeWindow().webContents.send('toggle-search');
        // ... strict mapping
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
  });

  ipcMain.on('toggle-settings-view', (event, showSettings) => {
    // If showSettings is true, we want to HIDE the view (confusing naming in plan, let's correspond to UI state)
    // If settings are OPEN (true), browser view should be HIDDEN (false)
    viewManager.toggleView(!showSettings);
  });

  // Error Logging IPC
  ipcMain.on('log-error', (event, { error, context }) => {
    errorLogger.log(error, `RENDERER: ${context || 'Unknown Base'}`);
  });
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

  // Register shortcuts for switching views (Cmd/Ctrl + 1, 2, ...)
  // We need to wait for apps to be loaded or just register generic ones
  globalShortcut.register('CommandOrControl+1', () => {
    // viewManager.switchView(viewManager.getAppList()[0]?.id); 
    // Better to use the public channel logic if possible or just call method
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
