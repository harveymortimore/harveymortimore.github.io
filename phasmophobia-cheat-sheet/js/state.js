/**
 * State Management & Data Logic
 */

class PubSubStore {
    constructor(initialState) {
        this._state = initialState;
        this.listeners = {};
    }

    subscribe(event, callback) {
        if (!this.listeners[event]) {
            this.listeners[event] = [];
        }
        this.listeners[event].push(callback);
    }

    publish(event, data = {}) {
        if (!this.listeners[event]) return;
        for (const callback of this.listeners[event]) {
            callback(data);
        }
    }

    getState() {
        return this._state;
    }

    setState(newState, eventToPublish) {
        this._state = { ...this._state, ...newState };
        if (eventToPublish) {
            this.publish(eventToPublish, this._state);
        }
    }
}

// 1. Initialize State
const appStore = new PubSubStore({
    evidenceData: [],
    ghostsData: [],
    activeEvidence: {},
    manualRuledOut: {},
    currentLibraryGhost: null,
    currentTerminalGhost: null,
    collapsedGroups: {}
});

/**
 * Global UI Utilities
 */
window.injectMarkdownText = (element, text) => {
    if (!element || !text) return;
    element.textContent = '';
    const parts = text.split(/\*\*([^*]+)\*\*/g);
    for (const [i, part] of parts.entries()) {
        if (i % 2 === 1) {
            const span = document.createElement('span');
            span.className = 'txt-highlight';
            span.textContent = part;
            element.appendChild(span);
        } else if (part) {
            element.appendChild(document.createTextNode(part));
        }
    }
};

window.injectHighlightValue = (element, text) => {
    if (!element || !text) return;
    element.textContent = '';
    const match = text.match(/(\d+(?:\.\d+)?(?:%|\s?m\/s))/);
    if (match) {
        const parts = text.split(match[0]);
        if (parts[0]) element.appendChild(document.createTextNode(parts[0]));

        const span = document.createElement('span');
        span.className = 'diag-huge';
        span.textContent = match[0];
        element.appendChild(span);

        if (parts[1]) element.appendChild(document.createTextNode(parts[1]));
    } else {
        element.textContent = text;
    }
};

/**
 * Forensic Data Helpers
 */
const normalizeSortName = (name) => name.toLowerCase().trim();

const getEvaluatedGhosts = () => {
    const state = appStore.getState();
    const ghosts = state.ghostsData;
    const required = Object.keys(state.activeEvidence).filter(k => state.activeEvidence[k] === 1);
    const ruledOut = Object.keys(state.activeEvidence).filter(k => state.activeEvidence[k] === 2);

    const evaluated = ghosts.map(ghost => {
        let evImpossible = false;
        for (const req of required) {
            if (!ghost.evidence.includes(req)) evImpossible = true;
        }
        for (const ruled of ruledOut) {
            if (ghost.evidence.includes(ruled)) evImpossible = true;
        }

        const isManuallyRuledOut = !!state.manualRuledOut[ghost.name];

        let sortTier = 0;
        if (evImpossible) sortTier = 2;
        else if (isManuallyRuledOut) sortTier = 1;

        return { ...ghost, isTotalImpossible: sortTier > 0, evImpossible, isManuallyRuledOut, sortTier };
    });

    return evaluated.sort((a, b) => {
        if (a.sortTier === b.sortTier) {
            return normalizeSortName(a.name).localeCompare(normalizeSortName(b.name));
        }
        return a.sortTier - b.sortTier;
    });
};

const getAlphabeticalGhosts = () => {
    const state = appStore.getState();
    return [...state.ghostsData].sort((a, b) => {
        return normalizeSortName(a.name).localeCompare(normalizeSortName(b.name));
    });
};

// Template cache — populated once after templates load
const _tplCache = {};
const getTemplate = (id) => {
    if (_tplCache[id]) return _tplCache[id];
    const tpl = document.querySelector(`[data-id="app-templates"] #${id}`) || document.getElementById(id);
    if (tpl) _tplCache[id] = tpl;
    return tpl;
};

// 3. Action Dispatchers
const actions = {
    loadInvestigationData: async () => {
        try {
            const templateFiles = [
                'evidence-btn.html', 'ghost-card.html', 'tag-pill.html',
                'evidence-item.html', 'library-item.html',
                'library-reader.html', 'giant-evidence-pill.html'
            ];

            const templateContainer = document.querySelector('[data-id="app-templates"]');
            if (templateContainer) {
                await Promise.all(templateFiles.map(async (file) => {
                    const res = await fetch(`templates/${file}`);
                    const html = await res.text();
                    const parser = new DOMParser();
                    const doc = parser.parseFromString(html, 'text/html');
                    for (const node of Array.from(doc.head.childNodes)) templateContainer.appendChild(node.cloneNode(true));
                    for (const node of Array.from(doc.body.childNodes)) templateContainer.appendChild(node.cloneNode(true));
                }));
            }

            const evRes = await fetch('js/data/evidence.json');
            const evidenceData = await evRes.json();

            const ghRes = await fetch('js/data/ghosts.json');
            const ghostsData = await ghRes.json();

            const activeEvidence = {};
            for (const e of evidenceData) {
                activeEvidence[e.id] = 0;
            }

            appStore.setState({ evidenceData, ghostsData, activeEvidence }, 'DATA_LOADED');
        } catch (e) {
            console.error("Failed to load investigation data");
        }
    },

    toggleEvidence: (id) => {
        const state = appStore.getState();
        const currentVal = state.activeEvidence[id];
        const nextVal = (currentVal + 1) % 3;
        const newEvidence = { ...state.activeEvidence, [id]: nextVal };
        appStore.setState({ activeEvidence: newEvidence }, 'EVIDENCE_UPDATED');
    },

    toggleManualRuleout: (ghostName) => {
        const state = appStore.getState();
        const next = { ...state.manualRuledOut };
        if (next[ghostName]) delete next[ghostName];
        else next[ghostName] = true;
        appStore.setState({ manualRuledOut: next }, 'GHOSTS_UPDATED');
    },

    setLibraryGhost: (ghostName) => {
        appStore.setState({ currentLibraryGhost: ghostName }, 'LIBRARY_GHOST_SELECTED');
    },

    setTerminalGhost: (ghostName) => {
        appStore.setState({ currentTerminalGhost: ghostName }, 'TERMINAL_GHOST_SELECTED');
    },

    resetInvestigation: () => {
        const state = appStore.getState();
        const activeEvidence = {};
        if (state.evidenceData) {
            for (const e of state.evidenceData) {
                activeEvidence[e.id] = 0;
            }
        }
        appStore.setState({
            activeEvidence,
            manualRuledOut: {},
            currentLibraryGhost: null,
            currentTerminalGhost: null,
            collapsedGroups: {}
        }, 'INVESTIGATION_RESET');
    },

    toggleGhostGroup: (groupTitle) => {
        const state = appStore.getState();
        const next = { ...state.collapsedGroups };
        next[groupTitle] = !next[groupTitle];
        appStore.setState({ collapsedGroups: next }, 'GHOST_GROUP_TOGGLED');
    }
};

/**
 * Shared Dossier Renderer
 */
window.renderGhostDossier = (container, ghostName, options = {}) => {
    if (!appStore) return;
    const state = appStore.getState();
    const tplReader = getTemplate('tpl-library-reader');
    const tplTag = getTemplate('tpl-tag-pill');
    const tplGiPill = getTemplate('tpl-giant-evidence-pill');

    if (!container || !tplReader) return;

    if (!ghostName) {
        container.textContent = '';
        const placeholder = document.createElement('div');
        placeholder.className = 'library-placeholder';
        const icon = document.createElement('i');
        icon.setAttribute('data-lucide', 'file-search');
        icon.className = 'library-placeholder__icon';
        const title = document.createElement('h2');
        title.className = 'library-placeholder__title';
        title.textContent = 'AWAITING SELECTION';
        placeholder.appendChild(icon);
        placeholder.appendChild(title);
        container.appendChild(placeholder);
        if (window.lucide) lucide.createIcons();
        return;
    }

    const ghost = state.ghostsData.find(g => g.name === ghostName);
    if (!ghost) return;

    container.textContent = '';
    const clone = tplReader.content.cloneNode(true);

    const iconImg = clone.querySelector('[data-hook="ghost-icon"]');
    const iconWrap = clone.querySelector('.giant-entity-card__icon-wrap');
    if (iconImg) {
        const sanitizedName = ghost.name.toLowerCase().replace(/^the\s+/, '').replace(/\s+/g, '_');
        
        // Add loading state
        if (iconWrap) iconWrap.classList.add('is-loading');
        iconImg.classList.remove('is-loaded');

        iconImg.src = `assets/icons/${sanitizedName}.webp`;
        iconImg.alt = `${ghost.name} Portrait`;

        iconImg.onload = () => {
            if (iconWrap) iconWrap.classList.remove('is-loading');
            iconImg.classList.add('is-loaded');
        };

        iconImg.onerror = () => {
            iconImg.src = 'assets/icons/silhouette.webp';
            if (iconWrap) {
                iconWrap.classList.remove('is-loading');
                iconWrap.classList.add('is-silhouette');
            }
            iconImg.classList.add('is-loaded');
            iconImg.onerror = null;
        };
    }

    clone.querySelector('[data-hook="title"]').textContent = ghost.name.toUpperCase();
    clone.querySelector('[data-hook="lore"]').textContent = ghost.lore;

    const tagsContainer = clone.querySelector('[data-hook="tags-container"]');
    if (tplTag) {
        for (const t of ghost.tags) {
            const tagClone = tplTag.content.cloneNode(true);
            const pill = tagClone.querySelector('.tag-pill');
            pill.textContent = t;
            tagsContainer.appendChild(tagClone);
        }
    }

    if (window.injectMarkdownText) {
        injectMarkdownText(clone.querySelector('[data-hook="strength"]'), ghost.strength);
        injectMarkdownText(clone.querySelector('[data-hook="weakness"]'), ghost.weakness);
        injectMarkdownText(clone.querySelector('[data-hook="behavior"]'), ghost.technical.behavioral_quirk);
        injectMarkdownText(clone.querySelector('[data-hook="quirk"]'), ghost.technical.evidence_quirk);
    }

    if (window.injectHighlightValue) {
        injectHighlightValue(clone.querySelector('[data-hook="threshold"]'), ghost.technical.hunt_threshold);
        injectHighlightValue(clone.querySelector('[data-hook="speed"]'), ghost.technical.hunt_speed);
    }

    const evContainer = clone.querySelector('[data-hook="evidence-container"]');
    if (tplGiPill) {
        for (const eId of ghost.evidence) {
            const evObj = state.evidenceData.find(e => e.id === eId);
            if (!evObj) continue;

            const isConfirmed = state.activeEvidence[eId] === 1; // 1 = Circled
            const isRuledOut = state.activeEvidence[eId] === 2; // 2 = Crossed
            const isFake = (ghost.name === 'The Mimic' && eId === 'ghost_orb');
            const possibleIds = getPossibleEvidenceIds();
            const isImpossible = !possibleIds.has(eId);

            const evClone = tplGiPill.content.cloneNode(true);
            const pillDiv = evClone.querySelector('.giant-evidence-pill');
            const label = evClone.querySelector('[data-hook="label"]');

            evClone.querySelector('[data-hook="icon"]').setAttribute('data-lucide', evObj.icon);
            evClone.querySelector('[data-hook="text"]').textContent = isFake ? 'GHOST ORBS' : evObj.name.toUpperCase();

            if (isFake) {
                pillDiv.classList.add('giant-evidence-pill--fake');
                if (label) {
                    label.textContent = 'FAKE EVIDENCE — GHOST ABILITY';
                    label.classList.add('is-visible');
                }
            } else if (isConfirmed && options.highlightCollected) {
                pillDiv.classList.add('giant-evidence-pill--collected');
                if (label) {
                    label.textContent = 'EVIDENCE SECURED';
                    label.classList.add('is-visible');
                }
            } else if (isImpossible && options.highlightCollected) {
                pillDiv.classList.add('giant-evidence-pill--impossible');
                if (label) {
                    label.textContent = 'EVIDENCE IMPOSSIBLE';
                    label.classList.add('is-visible');
                }
            } else if (isRuledOut && options.highlightCollected) {
                pillDiv.classList.add('giant-evidence-pill--excluded');
                if (label) {
                    label.textContent = 'EVIDENCE RULED-OUT';
                    label.classList.add('is-visible');
                }
            }

            pillDiv.title = isFake ? 'Pseudo-evidence generated by ability' : evObj.name;
            evContainer.appendChild(evClone);
        }
    }

    container.appendChild(clone);
    if (window.lucide) lucide.createIcons();
};

const getPossibleEvidenceIds = () => {
    const state = appStore.getState();
    const ghosts = state.ghostsData;

    // We ONLY consider candidates based on Positive (1) evidence 
    // and manual ghost-card rule-outs. 
    // We EXPLICITLY ignore manual evidence rule-outs (2) for the purpose 
    // of deciding which BUTTONS to lock-red.
    const required = Object.keys(state.activeEvidence).filter(k => state.activeEvidence[k] === 1);

    const possibleGhosts = ghosts.filter(ghost => {
        // 1) Must have all required evidence
        for (const req of required) {
            if (!ghost.evidence.includes(req)) return false;
        }
        // 2) Must not be manually ruled out via Ghost Card
        if (state.manualRuledOut[ghost.name]) return false;

        return true;
    });

    const possibleEvidence = new Set();
    for (const ghost of possibleGhosts) {
        if (ghost.evidence) {
            for (const evId of ghost.evidence) {
                possibleEvidence.add(evId);
            }
        }
    }
    return possibleEvidence;
};

// Handle Global Exports
window.appStore = appStore;
window.actions = actions;
window.getEvaluatedGhosts = getEvaluatedGhosts;
window.getAlphabeticalGhosts = getAlphabeticalGhosts;
window.getPossibleEvidenceIds = getPossibleEvidenceIds;
window.getTemplate = getTemplate;
