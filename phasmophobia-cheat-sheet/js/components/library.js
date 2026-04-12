/**
 * Library Component — Database Ghost Encyclopedia
 * Renders the ghost list sidebar and detail reader pane.
 */

window.renderLibraryList = (filterTerm = '') => {
    const state = appStore.getState();
    const listContainer = document.querySelector('[data-hook="library-entity-list"]');
    const tpl = getTemplate('tpl-library-item');
    if (!listContainer || !tpl) return;

    listContainer.textContent = '';
    const ghosts = getAlphabeticalGhosts();

    for (const ghost of ghosts) {
        if (filterTerm && !ghost.name.toLowerCase().includes(filterTerm)) continue;

        const clone = tpl.content.cloneNode(true);
        const item = clone.querySelector('.library-item');

        if (state.currentLibraryGhost === ghost.name) {
            item.classList.add('library-item--active');
        }
        item.textContent = ghost.name;
        item.dataset.ghostName = ghost.name;

        listContainer.appendChild(clone);
    }

    if (window.lucide) lucide.createIcons();
};

window.renderLibraryReader = () => {
    const state = appStore.getState();
    const reader = document.querySelector('[data-hook="library-reader"]');
    renderGhostDossier(reader, state.currentLibraryGhost);
};

// Subscriptions
appStore.subscribe('DATA_LOADED', () => {
    renderLibraryList();
    renderLibraryReader();
});

appStore.subscribe('LIBRARY_GHOST_SELECTED', () => {
    const searchInput = document.querySelector('[data-action="library-search"]');
    renderLibraryList(searchInput ? searchInput.value.toLowerCase() : '');
    renderLibraryReader();
});
