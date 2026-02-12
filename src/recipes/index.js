module.exports = [
    {
        id: 'google',
        name: 'Google',
        url: 'https://www.google.com',
        partition: 'google',
        iconUrl: 'https://cdn.simpleicons.org/google/white',
        hideElements: ['input[name="btnI"]'], // Hide "I'm Feeling Lucky" button as test
        notifications: {
            mode: 'title', // Extract from title "(1) ..."
            pattern: /^\((\d+)\)/
        },
        indexing: {
            mode: 'dom',
            selector: 'div.g', // Standard Google result container
            titleSelector: 'h3',
            contentSelector: 'div[style*="-webkit-line-clamp"]', // Snippet (approx)
            urlSelector: 'a',
            interval: 5000 // Check every 5s
        }
    },
    {
        id: 'discord',
        name: 'Discord',
        url: 'https://discord.com/app',
        partition: 'discord',
        iconUrl: 'https://cdn.simpleicons.org/discord/white',
        // Hide server sidebar to use our global sidebar instead
        hideElements: ['nav[aria-label="Servers sidebar"]'],
        notifications: {
            mode: 'title',
            pattern: /^\((\d+)\)/
        }
    },
    {
        id: 'whatsapp',
        name: 'WhatsApp',
        url: 'https://web.whatsapp.com',
        partition: 'whatsapp',
        iconUrl: 'https://cdn.simpleicons.org/whatsapp/white',
        // WhatsApp Web is tricky with classes, but we can try hiding the header or specific panels
        // hiding the main header: header
        hideElements: [],
        notifications: {
            mode: 'title',
            pattern: /^\((\d+)\)/
        }
    },
    {
        id: 'reddit',
        name: 'Reddit',
        url: 'https://www.reddit.com',
        partition: 'reddit',
        iconUrl: 'https://cdn.simpleicons.org/reddit/white',
        hideElements: ['#left-sidebar-container'], // Hide mod/nav sidebar
        notifications: {
            mode: 'title',
            pattern: /^\((\d+)\)/
        }
    },
    {
        id: 'youtube',
        name: 'YouTube',
        url: 'https://www.youtube.com',
        partition: 'youtube',
        iconUrl: 'https://cdn.simpleicons.org/youtube/white',
        hideElements: ['#masthead-ad'], // Example ad id
        notifications: {
            mode: 'title',
            pattern: /^\((\d+)\)/
        }
    },
    {
        id: 'chatgpt',
        name: 'ChatGPT',
        url: 'https://chatgpt.com',
        partition: 'chatgpt',
        iconUrl: 'https://cdn.simpleicons.org/openai/white',
        hideElements: [],
        notifications: {
            mode: 'title',
            pattern: /^\((\d+)\)/
        }
    }
];
