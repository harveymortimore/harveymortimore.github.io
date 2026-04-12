/**
 * Terminal Component — Evidence Board & Ghost Cards
 * Renders the investigation terminal view.
 */

const renderEvidence = () => {
    const state = appStore.getState();
    const container = document.querySelector('[data-hook="evidence-list-container"]');
    const tpl = getTemplate('tpl-evidence-btn');
    if (!container || !tpl) return;

    const possibleIds = getPossibleEvidenceIds();

    container.textContent = '';

    for (const item of state.evidenceData) {
        const clone = tpl.content.cloneNode(true);
        const btn = clone.querySelector('.evidence-btn');

        btn.dataset.evidenceId = item.id;

        const stateVal = state.activeEvidence[item.id];
        const isPossible = possibleIds.has(item.id);

        if (!isPossible) {
            // Forcefully disabled by system - HARD LOCK (LOCKED RED)
            btn.classList.add('evidence-btn--impossible');
        } else if (stateVal === 1) {
            // User confirmed (GREEN CIRCLE)
            btn.classList.add('evidence-btn--checked');
        } else if (stateVal === 2) {
            // Manually ruled out by user - (INTERACTIVE GRAY)
            btn.classList.add('evidence-btn--ruled-out');
        }

        const icon = clone.querySelector('[data-hook="icon"]');
        if (item.icon) icon.setAttribute('data-lucide', item.icon);
        else icon.remove();

        clone.querySelector('[data-hook="text"]').textContent = item.name.toUpperCase();

        container.appendChild(clone);
    }

    if (window.lucide) lucide.createIcons();
};

const renderGhosts = () => {
    const state = appStore.getState();
    const container = document.querySelector('[data-hook="ghost-list-container"]');
    const matchCount = document.querySelector('[data-hook="match-count"]');
    const tplCard = getTemplate('tpl-ghost-card');
    const tplTag = getTemplate('tpl-tag-pill');
    const tplEvItem = getTemplate('tpl-evidence-item');

    if (!container || !tplCard || !tplTag || !tplEvItem) return;

    const evaluatedGhosts = getEvaluatedGhosts();
    const validCount = evaluatedGhosts.filter(g => !g.isTotalImpossible).length;

    container.textContent = '';

    if (matchCount) {
        matchCount.textContent = `${validCount} MATCH${validCount === 1 ? '' : 'ES'} FOUND`;
    }

    for (const ghost of evaluatedGhosts) {
        const clone = tplCard.content.cloneNode(true);
        const cardNode = clone.querySelector('.ghost-card');
        cardNode.dataset.ghostName = ghost.name;
        cardNode.dataset.action = 'toggle-ghost';
        cardNode.style.cursor = 'pointer';

        // Apply danger level
        if (ghost.dangerLevel) {
            cardNode.classList.remove('ghost-card--danger-low', 'ghost-card--danger-medium', 'ghost-card--danger-high');
            cardNode.classList.add(`ghost-card--danger-${ghost.dangerLevel}`);
        }

        if (ghost.evImpossible) cardNode.classList.add('ghost-card--ev-impossible');
        if (ghost.isManuallyRuledOut) cardNode.classList.add('ghost-card--manual-impossible');

        const title = clone.querySelector('[data-hook="title"]');
        title.textContent = ghost.name.toUpperCase();
        if (ghost.isManuallyRuledOut) title.classList.add('ghost-card__title--strike');

        const tagsContainer = clone.querySelector('[data-hook="tags-container"]');
        for (const t of ghost.tags) {
            const tagClone = tplTag.content.cloneNode(true);
            tagClone.querySelector('.tag-pill').textContent = t;
            tagsContainer.appendChild(tagClone);
        }

        injectMarkdownText(clone.querySelector('[data-hook="strength"]'), ghost.strength);
        injectMarkdownText(clone.querySelector('[data-hook="weakness"]'), ghost.weakness);

        const evContainer = clone.querySelector('[data-hook="evidence-container"]');
        for (const eId of ghost.evidence) {
            const evObj = state.evidenceData.find(e => e.id === eId);
            if (!evObj) continue;

            const evClone = tplEvItem.content.cloneNode(true);
            evClone.querySelector('[data-hook="icon"]').setAttribute('data-lucide', evObj.icon);
            evClone.querySelector('[data-hook="text"]').textContent =
                (ghost.name === 'The Mimic' && eId === 'ghost_orb') ? 'FAKE ORBS' : evObj.name.toUpperCase();

            evContainer.appendChild(evClone);
        }

        container.appendChild(clone);
    }

    if (window.lucide) lucide.createIcons();
};

// Subscriptions
appStore.subscribe('DATA_LOADED', () => { renderEvidence(); renderGhosts(); });
appStore.subscribe('EVIDENCE_UPDATED', () => { renderEvidence(); renderGhosts(); });
appStore.subscribe('GHOSTS_UPDATED', () => { renderEvidence(); renderGhosts(); });
appStore.subscribe('INVESTIGATION_RESET', () => { renderEvidence(); renderGhosts(); });
