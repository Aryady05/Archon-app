const { ipcRenderer } = require('electron');

console.log('View preload loaded');

// We need to know which recipe we are.
// In a real app, we might pass this via query param or IPC.
// For now, let's ask the main process for our config based on current URL? 
// Or better: The main process sends us our config on load.

let recipe = null;

ipcRenderer.on('init-recipe', (event, data) => {
    console.log('Received recipe init:', data);
    recipe = data;
    try {
        applyRecipe();
    } catch (err) {
        ipcRenderer.send('log-error', {
            error: err.message,
            context: `Recipe Apply: ${recipe.id}`
        });
    }
});

function applyRecipe() {
    if (!recipe) return;

    // 1. Hide Elements
    try {
        if (recipe.hideElements && recipe.hideElements.length > 0) {
            const style = document.createElement('style');
            style.innerHTML = `${recipe.hideElements.join(', ')} { display: none !important; }`;
            document.head.appendChild(style);
            console.log('Applied hide styles');
        }
    } catch (err) {
        ipcRenderer.send('log-error', {
            error: err.message,
            context: `Style Injection: ${recipe.id}`
        });
    }

    // 2. Notification Watcher
    try {
        if (recipe.notifications) {
            setupNotificationWatcher(recipe.notifications);
        }
    } catch (err) {
        ipcRenderer.send('log-error', {
            error: err.message,
            context: `Notification Watcher: ${recipe.id}`
        });
    }

    // 3. Indexing / Scraping
    try {
        if (recipe.indexing) {
            setupIndexing(recipe.indexing, recipe.id);
        }
    } catch (err) {
        ipcRenderer.send('log-error', {
            error: err.message,
            context: `Indexing Setup: ${recipe.id}`
        });
    }
}

function setupIndexing(config, appId) {
    if (config.mode === 'dom') {
        const checkAndIndex = () => {
            try {
                const items = document.querySelectorAll(config.selector);
                items.forEach(item => {
                    const titleEl = item.querySelector(config.titleSelector);
                    const contentEl = item.querySelector(config.contentSelector);
                    const urlEl = item.querySelector(config.urlSelector);

                    if (titleEl && urlEl) {
                        const data = {
                            appId: appId,
                            type: 'search_result', // schema specific
                            title: titleEl.innerText,
                            content: contentEl ? contentEl.innerText : '',
                            url: urlEl.href
                        };
                        // Send to main process
                        ipcRenderer.send('index-data', data);
                    }
                });
            } catch (err) {
                // Throttle indexing errors to avoid log spamming
                console.warn('Indexing tick failed', err);
            }
        };

        // Run initially and then on interval
        setInterval(checkAndIndex, config.interval || 10000);
        setTimeout(checkAndIndex, 2000); // Initial delay
    }
}

function setupNotificationWatcher(config) {
    if (config.mode === 'title') {
        const checkTitle = () => {
            try {
                const title = document.title;
                const match = title.match(config.pattern || /^\((\d+)\)/);
                const count = match ? parseInt(match[1], 10) : 0;
                ipcRenderer.send('notification-update', count);
            } catch (err) {
                console.error('Title check failed', err);
            }
        };

        const titleTag = document.querySelector('title');
        if (titleTag) {
            const titleObserver = new MutationObserver(checkTitle);
            titleObserver.observe(titleTag, {
                subtree: true,
                characterData: true,
                childList: true
            });
        } else {
            // Fallback for SPA sites that might delay title tag creation
            setInterval(checkTitle, 5000);
        }
    }
}

// Request init
ipcRenderer.send('view-ready');
