/**
 * Terminal Ghosts Component — Live Investigation Encyclopedia
 * Renders the grouped ghost list and the detailed reader pane for evidence tracking.
 */

window.renderTerminalGhosts = (filterTerm = '') => {
    const state = appStore.getState();
    const listContainer = document.querySelector('[data-hook="terminal-entity-list"]');
    const itemTpl = getTemplate('tpl-library-item');
    const headerTpl = getTemplate('tpl-library-group-header');

    if (!listContainer || !itemTpl || !headerTpl) return;

    listContainer.textContent = '';
    const ghosts = getEvaluatedGhosts();

    // Grouping logic based on sortTier from state evaluation
    const groups = [
        { title: 'POSSIBLE', ghosts: ghosts.filter(g => g.sortTier === 0) },
        { title: 'RULED-OUT', ghosts: ghosts.filter(g => g.sortTier === 1) },
        { title: 'IMPOSSIBLE', ghosts: ghosts.filter(g => g.sortTier === 2) }
    ];

    // 1. Render Summary Bar
    const summaryBar = document.createElement('div');
    summaryBar.className = 'library-summary';
    
    groups.forEach(group => {
        const item = document.createElement('div');
        item.className = `library-summary__item library-summary__item--${group.title.toLowerCase().replace(' ', '-')}`;
        item.dataset.action = 'scroll-to-group';
        item.dataset.group = group.title;
        
        item.innerHTML = `
            <span class="library-summary__label">${group.title}</span>
            <span class="library-summary__value">${group.ghosts.length}</span>
        `;
        summaryBar.appendChild(item);
    });
    listContainer.appendChild(summaryBar);

    groups.forEach(group => {
        // Only show groups that have ghosts matching the filter (or all if no filter)
        const visibleGhosts = group.ghosts.filter(g =>
            !filterTerm || g.name.toLowerCase().includes(filterTerm)
        );

        const isEmpty = visibleGhosts.length === 0;
        const isCollapsed = !!state.collapsedGroups[group.title] || isEmpty;

        // Render Group Wrapper
        const groupWrapper = document.createElement('div');
        groupWrapper.className = 'library-group';
        groupWrapper.id = `group-${group.title.toLowerCase().replace(' ', '-')}`;
        if (isCollapsed) groupWrapper.classList.add('is-collapsed');

        // 1. Render Header
        const headerClone = headerTpl.content.cloneNode(true);
        const headerEl = headerClone.querySelector('[data-hook="group-header"]');
        
        headerEl.querySelector('[data-hook="title"]').textContent = group.title;
        headerEl.querySelector('[data-hook="count"]').textContent = group.ghosts.length;
        
        headerEl.dataset.action = 'toggle-ghost-group';
        headerEl.dataset.groupTitle = group.title;
        headerEl.dataset.ghostCount = group.ghosts.length;

        const colorClass = `library-group-header--${group.title.toLowerCase().replace(' ', '-')}`;
        headerEl.classList.add(colorClass);

        groupWrapper.appendChild(headerClone);

        // 2. Render Content Container
        const contentContainer = document.createElement('div');
        contentContainer.className = 'library-group__content';

        const contentInner = document.createElement('div');
        contentInner.className = 'library-group__inner';

        visibleGhosts.forEach(ghost => {
            const itemClone = itemTpl.content.cloneNode(true);
            const item = itemClone.querySelector('.library-item');

            item.textContent = ghost.name;
            item.dataset.ghostName = ghost.name;
            item.dataset.action = 'select-terminal-ghost';

            if (state.currentTerminalGhost === ghost.name) {
                item.classList.add('library-item--active');
            }

            if (ghost.sortTier === 2) item.classList.add('library-item--impossible');
            if (ghost.sortTier === 1) item.classList.add('library-item--believed-not');

            contentInner.appendChild(itemClone);
        });

        contentContainer.appendChild(contentInner);
        groupWrapper.appendChild(contentContainer);
        listContainer.appendChild(groupWrapper);
    });

    if (window.lucide) lucide.createIcons();
};

window.renderTerminalGhostReader = () => {
    const state = appStore.getState();
    const reader = document.querySelector('[data-hook="terminal-reader"]');
    renderGhostDossier(reader, state.currentTerminalGhost, { highlightCollected: true });
};

// Subscriptions
appStore.subscribe('DATA_LOADED', () => {
    renderTerminalGhosts();
    renderTerminalGhostReader();
});

appStore.subscribe('EVIDENCE_UPDATED', () => {
    const searchInput = document.querySelector('[data-action="terminal-ghost-search"]');
    renderTerminalGhosts(searchInput ? searchInput.value.toLowerCase() : '');
});

appStore.subscribe('GHOSTS_UPDATED', () => {
    const searchInput = document.querySelector('[data-action="terminal-ghost-search"]');
    renderTerminalGhosts(searchInput ? searchInput.value.toLowerCase() : '');
});

appStore.subscribe('TERMINAL_GHOST_SELECTED', () => {
    const searchInput = document.querySelector('[data-action="terminal-ghost-search"]');
    renderTerminalGhosts(searchInput ? searchInput.value.toLowerCase() : '');
    renderTerminalGhostReader();
});

appStore.subscribe('INVESTIGATION_RESET', () => {
    renderTerminalGhosts();
    renderTerminalGhostReader();
});
