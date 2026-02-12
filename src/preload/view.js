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
    applyRecipe();
});

function applyRecipe() {
    if (!recipe) return;

    // 1. Hide Elements
    if (recipe.hideElements && recipe.hideElements.length > 0) {
        const style = document.createElement('style');
        style.innerHTML = `${recipe.hideElements.join(', ')} { display: none !important; }`;
        document.head.appendChild(style);
        console.log('Applied hide styles');
    }

    // 2. Notification Watcher
    if (recipe.notifications) {
        setupNotificationWatcher(recipe.notifications);
    }

    // 3. Indexing / Scraping
    if (recipe.indexing) {
        setupIndexing(recipe.indexing, recipe.id);
    }
}

function setupIndexing(config, appId) {
    if (config.mode === 'dom') {
        const checkAndIndex = () => {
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
        };

        // Run initially and then on interval
        // Ideally use MutationObserver for efficiency, but interval is safer for "finished" loading state
        setInterval(checkAndIndex, config.interval || 10000);
        setTimeout(checkAndIndex, 2000); // Initial delay
    }
}

function setupNotificationWatcher(config) {
    if (config.mode === 'title') {
        const titleObserver = new MutationObserver(() => {
            const title = document.title;
            const match = title.match(config.pattern || /^\((\d+)\)/);
            const count = match ? parseInt(match[1], 10) : 0;
            ipcRenderer.send('notification-update', count);
        });
        titleObserver.observe(document.querySelector('title'), {
            subtree: true,
            characterData: true,
            childList: true
        });
    }
    // Add other modes (DOM selector) here if needed
}

// Request init
ipcRenderer.send('view-ready');
