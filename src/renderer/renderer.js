const { api } = window;

const recipes = [
    { id: 'google', name: 'Google', url: 'https://www.google.com', partition: 'persist:google' },
    { id: 'slack', name: 'Slack', url: 'https://app.slack.com/client', partition: 'persist:slack' },
    { id: 'notion', name: 'Notion', url: 'https://www.notion.so', partition: 'persist:notion' },
    { id: 'youtube', name: 'YouTube', url: 'https://www.youtube.com', partition: 'persist:youtube' }
];

const list = document.getElementById('recipe-list');

recipes.forEach(recipe => {
    const item = document.createElement('li');
    item.className = 'recipe-item';
    item.textContent = recipe.name;
    item.dataset.id = recipe.id;

    item.addEventListener('click', () => {
        // Handle UI active state
        document.querySelectorAll('.recipe-item').forEach(el => el.classList.remove('active'));
        item.classList.add('active');

        // Tell main process to switch view
        api.switchView(recipe.id);
    });

    list.appendChild(item);

    // Preload the view
    api.loadRecipe(recipe);
});

// Select the first one by default
if (recipes.length > 0) {
    // Small timeout to allow UI to settle
    setTimeout(() => {
        const firstItem = list.querySelector('.recipe-item');
        if (firstItem) firstItem.click();
    }, 100);
}
