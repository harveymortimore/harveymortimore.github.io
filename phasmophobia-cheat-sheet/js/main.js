const initTheme = () => {
  const saved = localStorage.getItem('theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

  const effectiveTheme = saved || (prefersDark ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', effectiveTheme);

  // Sync icon
  window.addEventListener('load', () => {
    const icon = document.querySelector('[data-hook="theme-icon"]');
    if (icon) {
        icon.setAttribute('data-lucide', effectiveTheme === 'dark' ? 'moon' : 'sun');
        if (window.lucide) lucide.createIcons();
    }
  });
};

const toggleTheme = () => {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const current = document.documentElement.getAttribute('data-theme') || (prefersDark ? 'dark' : 'light');
    const next = current === 'dark' ? 'light' : 'dark';

    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);

    // Update icon
    const icon = document.querySelector('[data-hook="theme-icon"]');
    if (icon) {
        icon.setAttribute('data-lucide', next === 'dark' ? 'moon' : 'sun');
        if (window.lucide) lucide.createIcons();
    }
};

const switchMode = (modeName) => {
    const titles = {
        'terminal': 'FIELD_KIT',
        'database': 'DATABASE',
        'dossier': 'DOSSIER'
    };

    const sidebarTitle = document.querySelector('[data-hook="sidebar-title"]');
    if (sidebarTitle && titles[modeName]) {
        sidebarTitle.textContent = titles[modeName];
    }

    // Handle mode-specific visibility (e.g. Reset only in Terminal)
    const filterEls = document.querySelectorAll('[data-mode-filter]');
    for (const el of filterEls) {
        if (el.dataset.modeFilter === modeName) el.classList.remove('d-none');
        else el.classList.add('d-none');
    }

    const sidebars = document.querySelectorAll('nav[data-hook^="sidebar-"]');
    let activeSidebar = null;
    for (const nav of sidebars) {
        if (nav.dataset.hook === `sidebar-${modeName}`) {
            nav.classList.remove('d-none');
            activeSidebar = nav;
        } else {
            nav.classList.add('d-none');
        }
    }

    const modeLinks = document.querySelectorAll('[data-action="switch-mode"]');
    for (const link of modeLinks) {
        if (link.dataset.mode === modeName) link.classList.add('navbar__link--active');
        else link.classList.remove('navbar__link--active');
    }

    if (activeSidebar) {
        const firstViewLink = activeSidebar.querySelector('[data-action="switch-view"]');
        if (firstViewLink) switchView(firstViewLink, firstViewLink.dataset.view);
    }
};

const switchView = (el, viewId) => {
    const parentNav = el.closest('[data-hook^="sidebar-"]');
    if (parentNav) {
        const items = parentNav.querySelectorAll('[data-action="switch-view"]');
        for (const item of items) item.classList.remove('sidebar__item--active');
    }
    el.classList.add('sidebar__item--active');

    const allViews = document.querySelectorAll('[data-hook="view-content"]');
    for (const view of allViews) {
        if (view.dataset.id === viewId) {
            view.classList.remove('d-none');
            view.classList.add('view-panel--active');
        } else {
            view.classList.add('d-none');
            view.classList.remove('view-panel--active');
        }
    }
    if (viewId === 'terminal-ghosts' && typeof renderTerminalGhosts === 'function') {
        const searchInput = document.querySelector('[data-action="terminal-ghost-search"]');
        renderTerminalGhosts(searchInput ? searchInput.value.toLowerCase() : '');
        renderTerminalGhostReader();
    }

    if (viewId === 'database-library' && typeof renderLibraryList === 'function') {
        const searchInput = document.querySelector('[data-action="library-search"]');
        renderLibraryList(searchInput ? searchInput.value.toLowerCase() : '');
        renderLibraryReader();
    }

    if (window.lucide) {
        lucide.createIcons();
    }
};

const setupGlobalEvents = () => {
    document.addEventListener('click', (e) => {
        const actionEl = e.target.closest('[data-action]');
        if (!actionEl) return;
        
        e.preventDefault();
        
        const action = actionEl.dataset.action;
        switch (action) {
            case 'switch-mode':
                switchMode(actionEl.dataset.mode);
                break;
            case 'switch-view':
                switchView(actionEl, actionEl.dataset.view);
                break;
            case 'toggle-theme':
                toggleTheme();
                break;
            case 'toggle-evidence':
                actions.toggleEvidence(actionEl.dataset.evidenceId);
                break;
            case 'toggle-ghost':
                actions.toggleManualRuleout(actionEl.dataset.ghostName);
                break;
            case 'reset':
                actions.resetInvestigation();
                break;
            case 'select-library-ghost':
                actions.setLibraryGhost(actionEl.dataset.ghostName);
                break;
            case 'select-terminal-ghost':
                actions.setTerminalGhost(actionEl.dataset.ghostName);
                break;
            case 'toggle-ghost-group':
                // Do nothing if group is empty
                if (parseInt(actionEl.dataset.ghostCount || 0) === 0) return;

                // Hybrid Toggle: Transition locally for smoothness
                const groupEl = actionEl.closest('.library-group');
                if (groupEl) groupEl.classList.toggle('is-collapsed');
                actions.toggleGhostGroup(actionEl.dataset.groupTitle);
                break;
            case 'scroll-to-group':
                const targetId = `group-${actionEl.dataset.group.toLowerCase().replace(' ', '-')}`;
                const targetNode = document.getElementById(targetId);
                const scrollParent = actionEl.closest('[data-hook="terminal-entity-list"]');
                const summaryBar = scrollParent ? scrollParent.querySelector('.library-summary') : null;
                
                if (targetNode && scrollParent) {
                    const offset = summaryBar ? summaryBar.offsetHeight : 48;
                    scrollParent.scrollTo({
                        top: targetNode.offsetTop - offset,
                        behavior: 'smooth'
                    });
                }
                break;
        }
    });

    document.addEventListener('input', (e) => {
        const actionEl = e.target.closest('[data-action]');
        if (!actionEl) return;
        
        const action = actionEl.dataset.action;
        if (action === 'library-search' && typeof renderLibraryList === 'function') {
            renderLibraryList(actionEl.value.toLowerCase());
        }
        if (action === 'terminal-ghost-search' && typeof renderTerminalGhosts === 'function') {
            renderTerminalGhosts(actionEl.value.toLowerCase());
        }
    });
};

/* --- Landing Page Boot Sequence --- */
const initLandingPage = () => {
    const overlay = document.getElementById('landing-overlay');
    const enterBtn = document.getElementById('landing-enter-btn');
    const skipBtn = document.getElementById('landing-skip-btn');
    const ctaWrap = document.getElementById('landing-cta');
    const protocol = document.getElementById('landing-protocol');
    const bootLines = Array.from(document.querySelectorAll('#boot-sequence .landing__boot-line'));

    if (!overlay || !enterBtn) return;

    let bootAborted = false;

    // Build DOM for each boot line
    bootLines.forEach((line) => {
        const dotType = line.dataset.bootDot || 'muted';
        const label = line.dataset.bootLabel || 'PROCESSING';

        const dot = document.createElement('span');
        dot.className = `landing__boot-dot landing__boot-dot--${dotType}`;
        line.appendChild(dot);

        const labelSpan = document.createElement('span');
        labelSpan.className = 'landing__boot-label';
        labelSpan.textContent = label + '...';
        line.appendChild(labelSpan);

        const status = document.createElement('span');
        status.className = 'landing__boot-status landing__boot-status--loading';
        status.textContent = '[ 0% ]';

        const asset = document.createElement('span');
        asset.className = 'landing__boot-asset';
        asset.textContent = 'READY';

        line.appendChild(asset);
        line.appendChild(status);

        const progress = document.createElement('div');
        progress.className = 'landing__boot-progress';
        progress.style.width = '0%';
        line.appendChild(progress);
    });

    // --- Kinetic D.O.T.S. Matrix Simulation Logic ---
    const initDotsMatrix = () => {
        const grid = document.getElementById('dots-grid');
        const ghost = document.getElementById('dots-ghost');
        const coords = document.getElementById('dots-coords');
        const status = document.getElementById('dots-status');
        
        if (!grid) return;

        // 1) Populate 300 kinetic laser dots in a 'Volume Projector' field
        const dots = [];
        for (let i = 0; i < 300; i++) {
            const dot = document.createElement('div');
            dot.className = 'landing__dots-dot';
            
            // Random position in the field
            const top = Math.random() * 100;
            const left = Math.random() * 100;
            dot.style.top = `${top}%`;
            dot.style.left = `${left}%`;
            
            // Kinetic orbit vars
            const radius = 5 + Math.random() * 15;
            const duration = 15 + Math.random() * 20;
            const delay = Math.random() * -duration;
            
            dot.style.setProperty('--orbit-radius', `${radius}px`);
            dot.style.animation = `dots-orbit ${duration}s linear infinite`;
            dot.style.animationDelay = `${delay}s`;

            grid.appendChild(dot);
            dots.push(dot);
        }

        // Ghost AI States
        let ghostState = 'wander';
        ghost.setAttribute('data-state', ghostState);

        const updateGhostAI = () => {
            const roll = Math.random();
            if (roll > 0.9) ghostState = 'dash';
            else if (roll > 0.7) ghostState = 'hidden';
            else ghostState = 'wander';

            ghost.setAttribute('data-state', ghostState);
            
            if (ghostState === 'hidden') ghost.classList.remove('is-visible');
            else ghost.classList.add('is-visible');

            // Schedule next AI check
            const nextCheck = ghostState === 'dash' ? 2000 : 8000 + Math.random() * 5000;
            setTimeout(updateGhostAI, nextCheck);
        };
        updateGhostAI();

        let dotsInterval = setInterval(() => {
            if (bootAborted) {
                clearInterval(dotsInterval);
                return;
            }

            const doneCount = bootLines.filter(l => l.classList.contains('boot--done')).length;
            const progress = doneCount / bootLines.length;

            // 2) Wake up dots based on progress
            const activeCount = Math.floor(progress * dots.length);
            dots.forEach((dot, i) => {
                if (i < activeCount) dot.classList.add('is-active');
                else dot.classList.remove('is-active');
            });

            // 3) Update status based on progress / state
            if (ghostState === 'dash') {
                status.textContent = 'HIGH_VELOCITY_MOTION';
                status.style.color = '#f43f5e'; // Rose
            } else if (ghostState === 'wander') {
                status.textContent = 'SPECTRAL_MOTION_DETECTED';
                status.style.color = '#22c55e';
            } else {
                status.textContent = 'SCANNING_IDLE';
                status.style.color = 'rgba(34, 197, 94, 0.4)';
            }

            // 4) Distortion Logic (Proximity to Ghost)
            if (ghostState !== 'hidden') {
                const ghostRect = ghost.getBoundingClientRect();
                const gridRect = grid.getBoundingClientRect();
                
                if (coords) {
                    const x = ((ghostRect.left - gridRect.left) / gridRect.width * 10).toFixed(1);
                    const y = ((ghostRect.top - gridRect.top) / gridRect.height * 10).toFixed(1);
                    coords.textContent = `POS [${x}, ${y}]`;
                }

                dots.forEach(dot => {
                    const dotRect = dot.getBoundingClientRect();
                    const dx = dotRect.left - (ghostRect.left + ghostRect.width / 2);
                    const dy = dotRect.top - (ghostRect.top + ghostRect.height / 2);
                    const dist = Math.sqrt(dx * dx + dy * dy);

                    if (dist < 70) {
                        dot.classList.add('is-distorted');
                        dot.style.setProperty('--jitter-x', `${(Math.random() - 0.5) * 8}px`);
                        dot.style.setProperty('--jitter-y', `${(Math.random() - 0.5) * 8}px`);
                    } else {
                        dot.classList.remove('is-distorted');
                    }
                });
            } else {
                dots.forEach(d => d.classList.remove('is-distorted'));
                if (coords) coords.textContent = 'POS [---, ---]';
            }

            // NOTE: We no longer clearInterval(dotsInterval) so the ghost logic persists!
        }, 80);
    };

    initDotsMatrix();

    /**
     * Load a single boot line's real resources with animated progress.
     * Fetches all URLs in data-boot-resources, animates the percentage
     * as each resource completes.
     */
    const loadBootLine = (line) => {
        return new Promise((resolve) => {
            const status = line.querySelector('.landing__boot-status');
            const progress = line.querySelector('.landing__boot-progress');
            const assetLabel = line.querySelector('.landing__boot-asset');
            const resourceList = (line.dataset.bootResources || '').split(',').filter(Boolean);
            
            // Reduced buffer to 200ms so fast loads finish quickly
            const minDuration = 200; 
            const startTime = performance.now();

            line.classList.add('boot--active');
            if (assetLabel) assetLabel.textContent = 'SYNC_START';

            if (resourceList.length === 0) {
                markLineDone(line, status, progress, assetLabel);
                setTimeout(resolve, 80);
                return;
            }

            let loaded = 0;
            const total = resourceList.length;

            const updateProgress = (url) => {
                const pct = Math.round((loaded / total) * 100);
                if (status) status.textContent = `[ ${pct}% ]`;
                if (progress) progress.style.width = `${pct}%`;
                if (assetLabel && url) {
                    const filename = url.split('/').pop();
                    assetLabel.textContent = `FETCH: ${filename}`;
                }
            };

            // Fetch all resources for this line
            const fetches = resourceList.map(url =>
                fetch(url, { cache: 'force-cache' })
                    .then(res => {
                        if (!res.ok) throw new Error(`${res.status}`);
                        loaded++;
                        updateProgress(url);
                    })
                    .catch(() => {
                        loaded++;
                        updateProgress(url);
                    })
            );

            Promise.all(fetches).then(async () => {
                const elapsed = performance.now() - startTime;
                if (elapsed < minDuration) {
                    await new Promise(r => setTimeout(r, minDuration - elapsed));
                }
                
                markLineDone(line, status, progress, assetLabel);
                setTimeout(resolve, 60);
            });
        });
    };

    const markLineDone = (line, status, progress, assetLabel) => {
        line.classList.remove('boot--active');
        line.classList.add('boot--done');
        if (status) {
            status.textContent = '[ DONE ]';
            status.classList.remove('landing__boot-status--loading');
            status.classList.add('landing__boot-status--done');
        }
        if (progress) progress.style.width = '100%';
        if (assetLabel) assetLabel.textContent = 'SYNC_COMPLETE';
    };

    const revealCTA = async () => {
        // Clear any pending skip button timer
        if (window.skipBtnTimer) clearTimeout(window.skipBtnTimer);
        
        // Hide skip button
        if (skipBtn) skipBtn.classList.add('landing__skip--hidden');

        await new Promise(r => setTimeout(r, 150));
        if (ctaWrap) {
            ctaWrap.classList.remove('landing__cta-wrap--hidden');
            ctaWrap.classList.add('landing__cta-wrap--visible');
        }
        await new Promise(r => setTimeout(r, 100));
        if (protocol) {
            protocol.classList.remove('landing__protocol--hidden');
            protocol.classList.add('landing__protocol--visible');
        }
    };

    // Run boot sequence
    const runBootSequence = async () => {
        await new Promise(r => setTimeout(r, 400));

        // 1) Dynamic Asset Discovery: Fetch manifest
        let manifestAssets = [];
        try {
            const manifestRes = await fetch('assets/manifest.json');
            if (manifestRes.ok) {
                manifestAssets = await manifestRes.json();
            }
        } catch (e) {
            console.warn("Asset manifest not found, falling back to hardcoded defaults.");
        }

        // 2) Inject manifest assets into the "FIELD MEDIA" boot line
        if (manifestAssets.length > 0) {
            const mediaLine = bootLines.find(l => (l.dataset.bootLabel || '').includes('FIELD MEDIA'));
            if (mediaLine) {
                mediaLine.dataset.bootResources = manifestAssets.join(',');
            }
        }

        // Start skip button timer (Only shows after 6s of loading)
        if (skipBtn) {
            window.skipBtnTimer = setTimeout(() => {
                const isComplete = ctaWrap && ctaWrap.classList.contains('landing__cta-wrap--visible');
                if (!bootAborted && !isComplete) {
                    skipBtn.classList.add('landing__skip--visible');
                }
            }, 6000);
        }

        for (const line of bootLines) {
            if (bootAborted) return;
            await loadBootLine(line);
        }

        if (!bootAborted) revealCTA();
    };

    runBootSequence();

    // === SKIP BUTTON ===
    if (skipBtn) {
        skipBtn.addEventListener('click', () => {
            bootAborted = true;

            // Instantly mark all lines as done
            bootLines.forEach(line => {
                const status = line.querySelector('.landing__boot-status');
                const progress = line.querySelector('.landing__boot-progress');
                line.classList.remove('boot--active');
                line.classList.add('boot--done');
                if (status) {
                    status.textContent = '[ DONE ]';
                    status.classList.remove('landing__boot-status--loading');
                    status.classList.add('landing__boot-status--done');
                }
                if (progress) progress.style.width = '100%';
                line.style.opacity = '1';
                line.style.transform = 'translateX(0)';
            });

            revealCTA();
        });
    }

    // === DECONSTRUCT EXIT ANIMATION (Integrity Breach) ===
    const deconstructAndEnter = () => {
        const appShell = document.getElementById('app-shell');
        const dotsConsole = document.getElementById('dots-console');
        const dotsStatus = document.getElementById('dots-status');

        // 1) Trigger System Breach (Pulse & Flicker)
        overlay.classList.add('landing--deconstructing');
        
        // Target elements
        const header = overlay.querySelector('.landing__header');
        const footer = overlay.querySelector('.landing__footer');
        const sideLabel = overlay.querySelector('.landing__side-label');
        const glows = overlay.querySelectorAll('.landing__glow');

        // 2) The Destruction Sequence (Cascading "Avalanche" Timing)
        
        // t=50ms: D.O.T.S. Matrix begins its high-intensity implosion early
        setTimeout(() => {
            if (dotsConsole) dotsConsole.classList.add('is-deconstructing');
            if (dotsStatus) {
                dotsStatus.textContent = 'TERMINATING_SYSTEM_ACCESS';
                dotsStatus.style.color = '#f43f5e';
            }
        }, 50);

        // t=100ms: Initial Shred of outer UI
        setTimeout(() => {
            if (header) header.classList.add('decon--shred');
            if (footer) footer.classList.add('decon--shred');
            if (sideLabel) sideLabel.classList.add('decon--shred');
            glows.forEach(g => g.classList.add('decon--shred'));
        }, 100);

        // t=200ms: Cascading shred of boot lines (Tight 25ms intervals)
        setTimeout(() => {
            bootLines.forEach((line, i) => {
                setTimeout(() => line.classList.add('decon--shred'), i * 25);
            });
            if (protocol) protocol.classList.add('decon--shred');
        }, 200);

        // t=450ms: CTA shred (the final core element)
        setTimeout(() => {
            if (ctaWrap) ctaWrap.classList.add('decon--shred');
        }, 450);

        // t=750ms: FINAL OVERLOAD & CRT REVEAL (Forensic Blue/White)
        setTimeout(() => {
            overlay.classList.add('decon--crt-collapse');

            // Final transition to app shell
            setTimeout(() => {
                overlay.classList.add('landing--hidden');

                if (appShell) {
                    appShell.classList.remove('app-shell--hidden');
                    appShell.classList.add('app-shell--visible');
                }

                overlay.addEventListener('transitionend', () => {
                    overlay.style.display = 'none';
                }, { once: true });
            }, 400); // 400ms match for the new CRT duration
        }, 750);
    };

    enterBtn.addEventListener('click', deconstructAndEnter);
};

document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initLandingPage();
    setupGlobalEvents();
    actions.loadInvestigationData();
});
