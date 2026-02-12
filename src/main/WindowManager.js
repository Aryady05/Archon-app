const { BrowserWindow } = require('electron');
const path = require('path');

class WindowManager {
    constructor() {
        this.window = new BrowserWindow({
            width: 1200,
            height: 800,
            show: false, // Start hidden for splash screen
            titleBarStyle: 'hidden',
            titleBarOverlay: {
                color: '#2d2d2d',
                symbolColor: '#ffffff',
                height: 40
            },
            webPreferences: {
                nodeIntegration: false,
                contextIsolation: true,
                preload: path.join(__dirname, '../preload/preload.js'),
            },
        });

        // this.window.loadFile(path.join(__dirname, '../renderer/index.html'));

        // Optional: Open DevTools for debugging
        // this.window.webContents.openDevTools();

        this.onResize = null;

        this.window.on('resize', () => {
            if (this.onResize) this.onResize();
        });

        this.window.on('maximize', () => {
            if (this.onResize) this.onResize();
        });

        this.window.on('unmaximize', () => {
            if (this.onResize) this.onResize();
        });
    }

    getBounds() {
        return this.window.getBounds();
    }

    getContentBounds() {
        return this.window.getContentBounds();
    }

    setBrowserView(view) {
        this.window.setBrowserView(view);
    }

    removeBrowserView(view) {
        this.window.removeBrowserView(view);
    }

    getNativeWindow() {
        return this.window;
    }

    handleNotification(appId, count) {
        this.window.webContents.send('notification-update', { appId, count });
    }
}

module.exports = WindowManager;
