// js/components/terminal-timers.js

class AdvancedTimer {
  constructor(config = {}) {
    this.id = config.id || 'timer';
    this.maxTimeMs = config.maxTimeMs || 60000;
    this.type = config.type || 'linear'; // 'linear' or 'circular'
    this.updateHook = config.updateHook || null;
    
    this.elapsedMs = 0;
    this.startTime = null;
    this.animationFrame = null;
    this.isRunning = false;

    this.DOM = {
      readout: document.getElementById(`${this.id}-readout`),
      fill: document.getElementById(`${this.id}-fill`),
      btn: document.getElementById(`${this.id}-btn`) || document.getElementById(`${this.id}-start-btn`)
    };

    if (this.DOM.btn) {
      this.DOM.btn.addEventListener('click', () => {
        if (this.isRunning) this.pause();
        else this.start();
      });
    }
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.startTime = performance.now() - this.elapsedMs;
    
    if (this.DOM.btn) {
      if (this.DOM.btn.classList.contains('core-btn')) {
        this.DOM.btn.innerHTML = '<i data-lucide="pause"></i> RUNNING...';
      } else {
        this.DOM.btn.innerHTML = 'PAUSE';
        this.DOM.btn.classList.add('active');
      }
      if (window.lucide) window.lucide.createIcons();
    }
    
    const tick = (now) => {
      this.elapsedMs = now - this.startTime;
      this.updateUI();

      if (this.elapsedMs >= this.maxTimeMs) {
        this.elapsedMs = this.maxTimeMs;
        this.updateUI();
        this.pause();
        return;
      }

      if (this.isRunning) {
        this.animationFrame = requestAnimationFrame(tick);
      }
    };

    this.animationFrame = requestAnimationFrame(tick);
  }

  pause() {
    this.isRunning = false;
    cancelAnimationFrame(this.animationFrame);
    if (this.DOM.btn) {
      if (this.DOM.btn.classList.contains('core-btn')) {
        this.DOM.btn.innerHTML = '<i data-lucide="play"></i> RESUME';
      } else {
        this.DOM.btn.innerHTML = 'RESUME';
        this.DOM.btn.classList.remove('active');
      }
      if (window.lucide) window.lucide.createIcons();
    }
  }

  reset() {
    this.isRunning = false;
    cancelAnimationFrame(this.animationFrame);
    this.elapsedMs = 0;
    if (this.DOM.btn) {
      if (this.DOM.btn.classList.contains('core-btn')) {
        this.DOM.btn.innerHTML = '<i data-lucide="play"></i> INITIATE';
      } else {
        this.DOM.btn.innerHTML = 'START / RESET';
        this.DOM.btn.classList.remove('active');
      }
      if (window.lucide) window.lucide.createIcons();
    }
    this.updateUI();
  }

  updateUI() {
    if (!this.DOM.readout) return;

    const totalSeconds = Math.floor(this.elapsedMs / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const ms = Math.floor((this.elapsedMs % 1000) / 10);
    const pad = (num, size) => num.toString().padStart(size, '0');

    this.DOM.readout.textContent = `${pad(minutes, 2)}:${pad(seconds, 2)}.${pad(ms, 2)}`;

    let pct = this.elapsedMs / this.maxTimeMs;
    if (pct > 1) pct = 1;

    if (this.type === 'circular') {
      if (this.DOM.fill) {
        // SVG max dasharray ~534 (R=85 * 2 * PI)
        const offset = 534 * (1 - pct);
        this.DOM.fill.style.strokeDashoffset = offset;
      }
    } else {
      if (this.DOM.fill) {
        this.DOM.fill.style.width = `${pct * 100}%`;
      }
    }

    if (this.updateHook) this.updateHook(this.elapsedMs, totalSeconds);
  }
}

const TerminalDashboard = {
  timers: {},
  ghosts: [],

  async init() {
    this.initTimers();
    this.bindGlobalActions();
    await this.initSmartGrid();
  },

  initTimers() {
    // 1. Smudge Timer (Circular)
    this.timers.smudge = new AdvancedTimer({
      id: 'smudge',
      maxTimeMs: 180000,
      type: 'circular',
      updateHook: (elapsed, totalSeconds) => {
        const module = document.getElementById('smudge-timer-module');
        const status = document.getElementById('smudge-status');
        if (!module || !status) return;

        if (totalSeconds < 60) {
          module.setAttribute('data-state', 'safe');
          status.textContent = 'SAFE (NO HUNTS)';
        } else if (totalSeconds >= 60 && totalSeconds < 90) {
          module.setAttribute('data-state', 'warning');
          status.textContent = 'DEMON CAN HUNT';
        } else if (totalSeconds >= 90 && totalSeconds < 180) {
          module.setAttribute('data-state', 'critical');
          status.textContent = 'STANDARD GHOSTS CAN HUNT';
        } else if (totalSeconds >= 180) {
          module.setAttribute('data-state', 'critical');
          status.textContent = 'SPIRIT CAN HUNT (MAX)';
        }
      }
    });

    const smudgeAbortBtn = document.getElementById('smudge-reset-btn');
    if (smudgeAbortBtn) smudgeAbortBtn.addEventListener('click', () => this.timers.smudge.reset());

    // 2. Cooldown Timer (Linear)
    this.timers.cooldown = new AdvancedTimer({
      id: 'cooldown',
      maxTimeMs: 25000,
      type: 'linear'
    });
    
    // Initial UI state setup for the non-0 start defaults
    this.timers.cooldown.updateUI();
  },

  bindGlobalActions() {
    const startAllBtn = document.getElementById('global-start-btn');
    const stopAllBtn = document.getElementById('global-stop-btn');

    if (startAllBtn) {
      startAllBtn.addEventListener('click', () => {
        Object.values(this.timers).forEach(timer => timer.start());
      });
    }

    if (stopAllBtn) {
      stopAllBtn.addEventListener('click', () => {
        Object.values(this.timers).forEach(timer => timer.reset());
      });
    }
  },

  async initSmartGrid() {
    try {
      const resp = await fetch('js/data/ghosts.json');
      if (!resp.ok) return;
      this.ghosts = await resp.json();
      
      this.renderGhostGrid();
      this.bindSanitySlider();
    } catch (e) {
      console.error('Failed to load ghosts for Smart Grid', e);
    }
  },

  renderGhostGrid() {
    const grid = document.getElementById('ghost-grid');
    if (!grid) return;
    
    grid.innerHTML = '';
    this.ghosts.forEach(ghost => {
      // Parse threshold from string, e.g. "50% Average Sanity"
      let thresholdMatch = ghost.technical.hunt_threshold.match(/(\d+)%/);
      let threshold = thresholdMatch ? parseInt(thresholdMatch[1]) : 50;
      
      const item = document.createElement('div');
      item.className = 'ghost-grid-item';
      
      if (ghost.name === 'Demon') {
        item.innerHTML = `${ghost.name.toUpperCase()} <span class="ability-tag">!</span>`;
        item.classList.add('ghost-grid-item--ability');
      } else {
        item.textContent = ghost.name.toUpperCase();
      }

      item.dataset.threshold = threshold;
      item.dataset.ghost = ghost.name;
      
      grid.appendChild(item);
    });
    
    // initial update
    this.updateGhostGrid(100);
  },

  bindSanitySlider() {
    const slider = document.getElementById('sanity-slider');
    const valDisplay = document.getElementById('sanity-val');
    
    if (!slider || !valDisplay) return;

    // Force default 100% on load
    slider.value = 100;
    valDisplay.textContent = 100;

    slider.addEventListener('input', (e) => {
      const sanity = parseInt(e.target.value);
      valDisplay.textContent = sanity;
      this.updateGhostGrid(sanity);
    });
  },

  updateGhostGrid(currentSanity) {
    const items = document.querySelectorAll('.ghost-grid-item');
    items.forEach(item => {
      const threshold = parseInt(item.dataset.threshold);
      // If current sanity is equal or LOWER than ghost's threshold, it CAN hunt
      if (currentSanity <= threshold) {
        item.setAttribute('data-active', 'true');
      } else {
        item.setAttribute('data-active', 'false');
      }
    });
  }
};

document.addEventListener('DOMContentLoaded', () => {
  TerminalDashboard.init();
});
