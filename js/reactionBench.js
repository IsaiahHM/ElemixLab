(function () {
  window.ChemLab = window.ChemLab || {};

  const RX_STORAGE_KEY = 'atomlab_discovered_rx_v1';
  const SFX_STORAGE_KEY = 'atomlab_sfx_enabled_v1';

  function loadSet(key) {
    try {
      const raw = localStorage.getItem(key);
      return new Set(raw ? JSON.parse(raw) : []);
    } catch (_) {
      return new Set();
    }
  }

  function saveSet(key, set) {
    try {
      localStorage.setItem(key, JSON.stringify(Array.from(set)));
    } catch (_) {}
  }

  // Procedural Web Audio sound engine (zero external audio files!)
  class ReactionAudio {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      try {
        const saved = localStorage.getItem(SFX_STORAGE_KEY);
        if (saved === 'false') this.enabled = false;
      } catch (_) {}
    }

    setEnabled(val) {
      this.enabled = Boolean(val);
      try {
        localStorage.setItem(SFX_STORAGE_KEY, String(this.enabled));
      } catch (_) {}
    }

    _ensureCtx() {
      if (!this.enabled) return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    _createNoiseBuffer(ctx, durationSec) {
      const len = Math.floor(ctx.sampleRate * durationSec);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buf;
    }

    play(kind) {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime;

      if (kind === 'fizz' || kind === 'sizzle' || kind === 'foam') {
        const dur = kind === 'foam' ? 1.5 : 1.1;
        const src = ctx.createBufferSource();
        src.buffer = this._createNoiseBuffer(ctx, dur);

        const filter = ctx.createBiquadFilter();
        filter.type = kind === 'foam' ? 'bandpass' : 'highpass';
        filter.frequency.setValueAtTime(kind === 'sizzle' ? 2800 : kind === 'foam' ? 700 : 1800, now);
        if (kind === 'foam') {
          filter.frequency.exponentialRampToValueAtTime(1600, now + dur);
          filter.Q.value = 1.6;
        }

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(kind === 'foam' ? 0.14 : 0.11, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start(now);
        src.stop(now + dur);
      } else if (kind === 'boom' || kind === 'spark') {
        // Low pop + crisp crackle
        const osc = ctx.createOscillator();
        const gOsc = ctx.createGain();
        osc.type = kind === 'boom' ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(kind === 'boom' ? 160 : 520, now);
        osc.frequency.exponentialRampToValueAtTime(36, now + 0.32);
        gOsc.gain.setValueAtTime(kind === 'boom' ? 0.24 : 0.15, now);
        gOsc.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.connect(gOsc);
        gOsc.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.36);

        const noise = ctx.createBufferSource();
        noise.buffer = this._createNoiseBuffer(ctx, 0.55);
        const filt = ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.value = kind === 'spark' ? 3200 : 1200;
        const gN = ctx.createGain();
        gN.gain.setValueAtTime(0.16, now);
        gN.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        noise.connect(filt);
        filt.connect(gN);
        gN.connect(ctx.destination);
        noise.start(now);
        noise.stop(now + 0.56);
      } else {
        // Crystalline harmonic chime (precipitate / color shift / neutralization)
        const freqs = [523.25, 659.25, 783.99, 1046.5];
        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          const t0 = now + idx * 0.07;
          osc.frequency.setValueAtTime(f, t0);
          gain.gain.setValueAtTime(0.001, t0);
          gain.gain.linearRampToValueAtTime(0.08, t0 + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.72);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t0);
          osc.stop(t0 + 0.75);
        });
      }
    }
  }

  function hexToRgb(hex) {
    const clean = (hex || '#38bdf8').replace('#', '');
    const n = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function lerpColor(hexA, hexB, t) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    const r = Math.round(a.r + (b.r - a.r) * t);
    const g = Math.round(a.g + (b.g - a.g) * t);
    const bl = Math.round(a.b + (b.b - a.b) * t);
    return `rgb(${r}, ${g}, ${bl})`;
  }

  // Live 60fps Canvas Reaction Vessel Renderer
  class VesselCanvas {
    constructor(canvasEl) {
      this.canvas = canvasEl;
      this.ctx = canvasEl.getContext('2d');
      this.w = canvasEl.width;
      this.h = canvasEl.height;
      this.particles = [];
      this.activeEffect = null;
      this.effectStart = 0;
      this.liquidFrom = '#1e293b';
      this.liquidTo = '#1e293b';
      this.hasLiquid = false;
      this.precipLevel = 0;
      this.foamHeight = 0;
      this.rafId = null;
      this._loop = this._loop.bind(this);
      this._start();
    }

    _start() {
      if (!this.rafId && typeof requestAnimationFrame !== 'undefined') {
        this.rafId = requestAnimationFrame(this._loop);
      }
    }

    stop() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    setIdleState(hasReactants, colorHex) {
      this.activeEffect = null;
      this.particles = [];
      this.precipLevel = 0;
      this.foamHeight = 0;
      this.hasLiquid = hasReactants;
      this.liquidFrom = colorHex || '#38bdf8';
      this.liquidTo = colorHex || '#38bdf8';
    }

    triggerEffect(effect) {
      this.activeEffect = effect;
      this.effectStart = performance.now();
      this.hasLiquid = true;
      this.liquidFrom = effect.liquidBefore || '#38bdf8';
      this.liquidTo = effect.liquidAfter || '#2dd4bf';
      this.particles = [];
      this.precipLevel = 0;
      this.foamHeight = 0;

      // Seed initial dramatic burst
      const cx = this.w / 2;
      const baseY = this.h * 0.68;
      const burstCount = effect.type === 'spark-flash' ? 48 : effect.type === 'foam' ? 42 : 30;
      for (let i = 0; i < burstCount; i++) {
        this._spawnParticle(effect, cx, baseY, true);
      }
    }

    _spawnParticle(eff, cx, baseY, isInitial) {
      const spreadX = 68;
      if (eff.type === 'fizz') {
        this.particles.push({
          x: cx + (Math.random() - 0.5) * spreadX * 1.4,
          y: baseY + 35 - Math.random() * 45,
          vx: (Math.random() - 0.5) * 0.5,
          vy: -(1.2 + Math.random() * 2.4),
          r: 2.5 + Math.random() * 5,
          life: 1,
          decay: 0.011 + Math.random() * 0.012,
          color: eff.particleColor,
          wobble: Math.random() * Math.PI * 2
        });
      } else if (eff.type === 'flame') {
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 52,
          y: baseY - 6 + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 0.9,
          vy: -(1.8 + Math.random() * 3.1),
          r: 6 + Math.random() * 11,
          life: 1,
          decay: 0.02 + Math.random() * 0.022,
          color: Math.random() > 0.45 ? eff.particleColor : eff.secondaryColor
        });
      } else if (eff.type === 'spark-flash') {
        const ang = Math.random() * Math.PI * 2;
        const spd = (isInitial ? 2.5 : 1.4) + Math.random() * 4.5;
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 30,
          y: baseY - 12 + (Math.random() - 0.5) * 16,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.6,
          gravity: 0.12,
          r: 1.8 + Math.random() * 3.2,
          life: 1,
          decay: 0.018 + Math.random() * 0.02,
          color: Math.random() > 0.35 ? eff.particleColor : eff.secondaryColor
        });
      } else if (eff.type === 'precipitate') {
        this.particles.push({
          x: cx + (Math.random() - 0.5) * spreadX * 1.45,
          y: baseY - 32 + Math.random() * 20,
          vx: (Math.random() - 0.5) * 0.45,
          vy: 0.7 + Math.random() * 1.35,
          r: 2.2 + Math.random() * 3.5,
          life: 1,
          decay: 0.008 + Math.random() * 0.006,
          color: eff.particleColor
        });
      } else if (eff.type === 'foam') {
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 44,
          y: baseY - this.foamHeight * 0.7 + (Math.random() - 0.5) * 26,
          vx: (Math.random() - 0.5) * 1.2,
          vy: -(0.9 + Math.random() * 1.8),
          r: 6 + Math.random() * 12,
          life: 1,
          decay: 0.009 + Math.random() * 0.01,
          color: Math.random() > 0.3 ? eff.particleColor : eff.secondaryColor
        });
      } else if (eff.type === 'smoke') {
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 40,
          y: baseY - 8 + (Math.random() - 0.5) * 20,
          vx: (Math.random() - 0.5) * 0.85,
          vy: -(0.7 + Math.random() * 1.4),
          r: 10 + Math.random() * 16,
          life: 0.85,
          decay: 0.009 + Math.random() * 0.008,
          color: eff.particleColor
        });
      } else {
        // color-shift or glow-heat
        this.particles.push({
          x: cx + (Math.random() - 0.5) * spreadX * 1.3,
          y: baseY + 25 - Math.random() * 65,
          vx: (Math.random() - 0.5) * 1.1,
          vy: -(0.5 + Math.random() * 1.4),
          r: 3 + Math.random() * 5.5,
          life: 1,
          decay: 0.014 + Math.random() * 0.012,
          color: Math.random() > 0.5 ? eff.particleColor : eff.secondaryColor
        });
      }
    }

    _loop(now) {
      const ctx = this.ctx;
      const w = this.w;
      const h = this.h;
      const cx = w / 2;

      ctx.clearRect(0, 0, w, h);

      // Clip path of stylized Erlenmeyer lab flask
      const drawFlaskPath = () => {
        ctx.beginPath();
        ctx.moveTo(cx - 26, 26);
        ctx.lineTo(cx - 26, 76);
        ctx.lineTo(cx - 88, h - 36);
        ctx.quadraticCurveTo(cx - 94, h - 18, cx - 72, h - 18);
        ctx.lineTo(cx + 72, h - 18);
        ctx.quadraticCurveTo(cx + 94, h - 18, cx + 88, h - 36);
        ctx.lineTo(cx + 26, 76);
        ctx.lineTo(cx + 26, 26);
        ctx.closePath();
      };

      // Subtle dark glass fill
      ctx.save();
      drawFlaskPath();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fill();
      ctx.clip();

      const elapsed = this.activeEffect ? (now - this.effectStart) / 1000 : 0;
      const blendT = this.activeEffect ? Math.min(1, elapsed / 1.8) : 1;

      // Liquid body inside flask
      if (this.hasLiquid) {
        const liqColor = lerpColor(this.liquidFrom, this.liquidTo, blendT);
        const liqTop = h * 0.52;
        const grad = ctx.createLinearGradient(0, liqTop, 0, h - 18);
        grad.addColorStop(0, liqColor);
        grad.addColorStop(1, 'rgba(9, 16, 32, 0.55)');
        ctx.fillStyle = grad;
        ctx.globalAlpha = 0.78;
        ctx.fillRect(0, liqTop, w, h - liqTop);
        ctx.globalAlpha = 1;

        // Meniscus highlight
        ctx.beginPath();
        ctx.ellipse(cx, liqTop, 62, 5, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.fill();
      }

      // Flash glow for spark-flash & glow-heat
      if (this.activeEffect && (this.activeEffect.type === 'spark-flash' || this.activeEffect.type === 'glow-heat' || this.activeEffect.type === 'flame')) {
        const pulse = this.activeEffect.type === 'spark-flash' ? Math.max(0, 1 - elapsed * 1.4) : 0.35 + Math.sin(now * 0.008) * 0.14;
        if (pulse > 0.02) {
          const rg = ctx.createRadialGradient(cx, h * 0.62, 8, cx, h * 0.62, 105);
          rg.addColorStop(0, this.activeEffect.secondaryColor || '#fde047');
          rg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = pulse * 0.65;
          ctx.fillStyle = rg;
          ctx.fillRect(0, 0, w, h);
          ctx.globalAlpha = 1;
        }
      }

      // Precipitate crystal bed settling at bottom
      if (this.activeEffect && this.activeEffect.type === 'precipitate') {
        this.precipLevel = Math.min(26, elapsed * 9);
        if (this.precipLevel > 0.5) {
          ctx.fillStyle = this.activeEffect.particleColor;
          ctx.globalAlpha = 0.78;
          ctx.fillRect(0, h - 18 - this.precipLevel, w, this.precipLevel + 4);
          ctx.globalAlpha = 1;
        }
      }

      // Continuous particle spawning for 4.5 seconds
      if (this.activeEffect && elapsed < 4.5) {
        if (this.activeEffect.type === 'foam') {
          this.foamHeight = Math.min(115, elapsed * 58);
        }
        const rate = this.activeEffect.type === 'spark-flash' ? 1 : 2;
        for (let i = 0; i < rate; i++) {
          if (this.particles.length < 110) {
            this._spawnParticle(this.activeEffect, cx, h * 0.66, false);
          }
        }
      }

      // Update & draw particles inside flask
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.gravity) p.vy += p.gravity;
        if (p.wobble != null) {
          p.wobble += 0.14;
          p.x += Math.sin(p.wobble) * 0.6;
        }
        p.life -= p.decay;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // Overflow foam bubbles / smoke rising cleanly out of the flask neck!
      if (this.activeEffect && (this.activeEffect.type === 'foam' || this.activeEffect.type === 'smoke') && elapsed < 4.8) {
        this.particles.forEach((p) => {
          if (p.y < 80) {
            ctx.globalAlpha = Math.max(0, Math.min(0.85, p.life));
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r * 1.1, 0, Math.PI * 2);
            ctx.fill();
          }
        });
        ctx.globalAlpha = 1;
      }

      // Draw crisp glass flask outline, rim, and specular reflection
      drawFlaskPath();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Flask lip
      ctx.beginPath();
      ctx.roundRect(cx - 32, 20, 64, 8, 4);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
      ctx.lineWidth = 1.8;
      ctx.fill();
      ctx.stroke();

      // Glass reflection highlight
      ctx.beginPath();
      ctx.moveTo(cx - 16, 86);
      ctx.lineTo(cx - 66, h - 38);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.stroke();

      this.rafId = requestAnimationFrame(this._loop);
    }
  }

  class ReactionBenchController {
    constructor(rootEl, callbacks) {
      this.root = rootEl;
      this.callbacks = callbacks || {};
      this.discoveredRx = loadSet(RX_STORAGE_KEY);
      this.audio = new ReactionAudio();
      this.vessel = null;

      this.slotA = null; // reagent id string (e.g. 'water' or 'el:Na')
      this.slotB = null;
      this.activeReaction = null;
      this.pendingTriggerRx = null;
      this.shelfFilter = 'all';
      this.shelfQuery = '';
      this.draggingReagentId = null;
      this.initialized = false;
    }

    _resolveReagent(reagentId) {
      if (!reagentId) return null;
      if (reagentId.startsWith('el:')) {
        const sym = reagentId.slice(3);
        const el = window.ChemLab.ELEMENT_BY_SYMBOL[sym];
        if (!el) return null;
        const meta = window.ChemLab.CATEGORY_META[el.category];
        return {
          id: reagentId,
          isElement: true,
          formula: el.symbol,
          name: el.name,
          sub: `${meta.label} • #${el.number}`,
          color: el.cpk || meta.color,
          isStarter: window.ChemLab.STARTER_REAGENTS.includes(reagentId)
        };
      }
      const c = window.ChemLab.COMPOUNDS.find((x) => x.id === reagentId);
      if (!c) return null;
      const rm = window.ChemLab.RARITY_META[c.rarity] || { color: '#38bdf8' };
      return {
        id: c.id,
        isElement: false,
        formula: c.formula,
        name: c.name,
        sub: c.commonName,
        color: rm.color,
        isStarter: window.ChemLab.STARTER_REAGENTS.includes(c.id)
      };
    }

    _getAvailableReagentIds() {
      const set = new Set(window.ChemLab.STARTER_REAGENTS);
      if (this.callbacks.getDiscoveredCompounds) {
        this.callbacks.getDiscoveredCompounds().forEach((cid) => set.add(cid));
      }
      return Array.from(set);
    }

    init() {
      if (this.initialized) {
        this._renderShelf();
        return;
      }
      this.initialized = true;

      this.root.innerHTML = `
        <div class="rx-layout">
          <section class="inspector-card rx-result-banner" id="rx-result-banner" aria-live="polite"></section>

          <section class="rx-stage-card">
            <div class="chamber-toolbar">
              <div class="toolbar-left">
                <span class="toolbar-title">🧪 Reaction Vessel</span>
                <span class="muted-note">Mix two reagents (or one + 🔥 Heat) to discover reactions</span>
              </div>
              <div class="toolbar-right">
                <button type="button" class="btn-subtle" id="btn-rx-sfx" title="Toggle reaction sound effects">
                  ${this.audio.enabled ? '🔊 Sound On' : '🔇 Muted'}
                </button>
                <button type="button" class="btn-subtle" id="btn-rx-log">
                  📜 Reaction Log <span class="badge-count" id="rx-discovery-badge">${this.discoveredRx.size}/${window.ChemLab.REACTIONS.length}</span>
                </button>
                <button type="button" class="btn-subtle danger" id="btn-rx-clear">Clear Vessel</button>
              </div>
            </div>

            <div class="rx-stage-body">
              <div class="rx-slot-wrap">
                <div class="rx-slot-label">Reactant A</div>
                <div class="rx-drop-slot" id="rx-slot-a" data-slot="A"></div>
              </div>

              <div class="rx-plus-sign">+</div>

              <div class="rx-vessel-column">
                <div class="rx-vessel-wrap" id="rx-vessel-drop">
                  <canvas id="rx-vessel-canvas" width="240" height="230"></canvas>
                </div>
                <div class="rx-trigger-row">
                  <button type="button" class="rx-trigger-btn heat-btn" id="btn-trigger-heat" title="Apply thermal heat to the vessel">🔥 Heat</button>
                  <button type="button" class="rx-trigger-btn spark-btn" id="btn-trigger-spark" title="Ignite with an electrical spark">⚡ Spark</button>
                  <button type="button" class="btn-subtle hidden" id="btn-rx-replay">↻ Replay</button>
                </div>
              </div>

              <div class="rx-plus-sign">+</div>

              <div class="rx-slot-wrap">
                <div class="rx-slot-label">Reactant B <small>(optional for heat decomposition)</small></div>
                <div class="rx-drop-slot" id="rx-slot-b" data-slot="B"></div>
              </div>
            </div>
          </section>

          <section class="ptable-card rx-shelf-card">
            <div class="ptable-card-header">
              <div>
                <h2 class="section-heading">Reagent Shelf</h2>
                <p class="section-sub">Click or drag any reagent into Reactant A or B above. Discovering new compounds in the Molecule Builder unlocks them here too!</p>
              </div>
            </div>

            <div class="ptable-controls">
              <div class="ptable-search-wrap">
                <span class="search-icon">⌕</span>
                <input type="text" class="ptable-search" id="rx-shelf-search" placeholder="Search reagents (e.g. Vinegar, Sodium, Water)..." />
              </div>
              <div class="ptable-filters" id="rx-shelf-filters">
                <button type="button" class="filter-pill active" data-rfilter="all">All Available</button>
                <button type="button" class="filter-pill" data-rfilter="starter">★ Starter Kit</button>
                <button type="button" class="filter-pill" data-rfilter="discovered">✓ Discovered Compounds</button>
                <button type="button" class="filter-pill" data-rfilter="elements">⚛ Pure Elements</button>
              </div>
            </div>

            <div class="rx-shelf-grid" id="rx-shelf-grid"></div>
          </section>
        </div>

        <div class="modal-backdrop hidden" id="rx-log-modal" role="dialog" aria-modal="true" aria-labelledby="rx-log-title">
          <div class="modal-panel">
            <div class="modal-header">
              <div>
                <h3 id="rx-log-title">Mystery Reaction Log (${window.ChemLab.REACTIONS.length} Reactions)</h3>
                <p class="modal-sub">Undiscovered reactions keep their equations hidden! Click a mystery card for a clue, or click any discovered reaction to replay it.</p>
              </div>
              <button type="button" class="btn-icon-close" id="btn-close-rx-modal" aria-label="Close reaction log">✕</button>
            </div>
            <div class="modal-toolbar">
              <div class="catalog-clue-banner hidden" id="rx-log-clue" aria-live="polite"></div>
            </div>
            <div class="modal-body" id="rx-log-grid"></div>
          </div>
        </div>
      `;

      this.bannerEl = this.root.querySelector('#rx-result-banner');
      this.slotAEl = this.root.querySelector('#rx-slot-a');
      this.slotBEl = this.root.querySelector('#rx-slot-b');
      this.heatBtn = this.root.querySelector('#btn-trigger-heat');
      this.sparkBtn = this.root.querySelector('#btn-trigger-spark');
      this.replayBtn = this.root.querySelector('#btn-rx-replay');
      this.sfxBtn = this.root.querySelector('#btn-rx-sfx');
      this.rxBadgeEl = this.root.querySelector('#rx-discovery-badge');
      this.shelfGridEl = this.root.querySelector('#rx-shelf-grid');
      this.modalEl = this.root.querySelector('#rx-log-modal');
      this.modalGridEl = this.root.querySelector('#rx-log-grid');
      this.modalClueEl = this.root.querySelector('#rx-log-clue');

      this.vessel = new VesselCanvas(this.root.querySelector('#rx-vessel-canvas'));

      // Wire drag-and-drop on Slot A, Slot B, and Vessel
      [this.slotAEl, this.slotBEl, this.root.querySelector('#rx-vessel-drop')].forEach((zone) => {
        zone.addEventListener('dragover', (e) => {
          e.preventDefault();
          zone.classList.add('drag-over');
        });
        zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
        zone.addEventListener('drop', (e) => {
          e.preventDefault();
          zone.classList.remove('drag-over');
          const id = e.dataTransfer.getData('text/plain') || this.draggingReagentId;
          if (!id) return;
          if (zone === this.slotAEl) this.setSlot('A', id);
          else if (zone === this.slotBEl) this.setSlot('B', id);
          else this.addReagentAuto(id);
        });
      });

      this.heatBtn.addEventListener('click', () => this._applyTrigger('heat'));
      this.sparkBtn.addEventListener('click', () => this._applyTrigger('spark'));
      this.replayBtn.addEventListener('click', () => {
        if (this.activeReaction) {
          this.vessel.triggerEffect(this.activeReaction.effect);
          this.audio.play(this.activeReaction.effect.sound);
        }
      });

      this.sfxBtn.addEventListener('click', () => {
        this.audio.setEnabled(!this.audio.enabled);
        this.sfxBtn.textContent = this.audio.enabled ? '🔊 Sound On' : '🔇 Muted';
      });

      this.root.querySelector('#btn-rx-clear').addEventListener('click', () => this.clearVessel());
      this.root.querySelector('#btn-rx-log').addEventListener('click', () => this._openReactionLog());
      this.root.querySelector('#btn-close-rx-modal').addEventListener('click', () => this.modalEl.classList.add('hidden'));
      this.modalEl.addEventListener('click', (e) => {
        if (e.target === this.modalEl) this.modalEl.classList.add('hidden');
      });

      this.root.querySelector('#rx-shelf-search').addEventListener('input', (e) => {
        this.shelfQuery = e.target.value.trim().toLowerCase();
        this._renderShelf();
      });

      const filters = this.root.querySelector('#rx-shelf-filters');
      filters.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-rfilter]');
        if (!btn) return;
        this.shelfFilter = btn.dataset.rfilter;
        filters.querySelectorAll('button[data-rfilter]').forEach((b) => b.classList.toggle('active', b === btn));
        this._renderShelf();
      });

      this._renderSlots();
      this._renderShelf();
      this._renderBanner();
    }

    refreshShelf() {
      if (this.initialized) this._renderShelf();
    }

    preloadReactant(reagentId) {
      this.init();
      this.slotA = reagentId;
      this.slotB = null;
      this.activeReaction = null;
      this.pendingTriggerRx = null;
      this._evaluateCurrentMix();
    }

    addReagentAuto(reagentId) {
      if (!this.slotA) {
        this.slotA = reagentId;
      } else if (!this.slotB) {
        this.slotB = reagentId;
      } else {
        this.slotB = reagentId;
      }
      this._evaluateCurrentMix();
    }

    setSlot(which, reagentId) {
      if (which === 'A') this.slotA = reagentId;
      else this.slotB = reagentId;
      this._evaluateCurrentMix();
    }

    clearVessel() {
      this.slotA = null;
      this.slotB = null;
      this.activeReaction = null;
      this.pendingTriggerRx = null;
      this._updateTriggerHighlights(null);
      if (this.vessel) this.vessel.setIdleState(false);
      this._renderSlots();
      this._renderBanner();
    }

    _currentReactants() {
      const list = [];
      if (this.slotA) list.push(this.slotA);
      if (this.slotB) list.push(this.slotB);
      return list;
    }

    _evaluateCurrentMix() {
      this.activeReaction = null;
      this.pendingTriggerRx = null;
      this._renderSlots();

      const reactants = this._currentReactants();
      if (reactants.length === 0) {
        this._updateTriggerHighlights(null);
        this.vessel.setIdleState(false);
        this._renderBanner();
        return;
      }

      const key = window.ChemLab.makeReactionKey(reactants);
      const match = window.ChemLab.REACTION_BY_KEY[key] || null;

      if (match && match.trigger === 'room') {
        this._executeReaction(match);
        return;
      }

      if (match && (match.trigger === 'heat' || match.trigger === 'spark')) {
        this.pendingTriggerRx = match;
        this._updateTriggerHighlights(match.trigger);
        this.vessel.setIdleState(true, match.effect.liquidBefore);
        this._renderBanner();
        return;
      }

      this._updateTriggerHighlights(null);
      const firstR = this._resolveReagent(reactants[0]);
      this.vessel.setIdleState(true, firstR ? firstR.color : '#38bdf8');
      this._renderBanner();
    }

    _applyTrigger(triggerKind) {
      const reactants = this._currentReactants();
      if (reactants.length === 0) return;

      const key = window.ChemLab.makeReactionKey(reactants);
      const match = window.ChemLab.REACTION_BY_KEY[key] || null;

      if (match && (match.trigger === triggerKind || (match.trigger === 'heat' && triggerKind === 'spark') || (match.trigger === 'spark' && triggerKind === 'heat'))) {
        this._executeReaction(match);
        return;
      }

      // Friendly feedback if heating/sparking a non-reacting mix
      this.audio.play(triggerKind === 'spark' ? 'spark' : 'sizzle');
      this.vessel.triggerEffect({
        type: triggerKind === 'spark' ? 'spark-flash' : 'glow-heat',
        liquidBefore: '#1e293b',
        liquidAfter: '#1e293b',
        particleColor: triggerKind === 'spark' ? '#fde047' : '#fb923c',
        secondaryColor: '#f59e0b'
      });
      this._renderBanner(
        triggerKind === 'spark'
          ? '⚡ Sparked the vessel — no ignition or new compound formed with this mix. Try pairing Oxygen with Hydrogen, Methane, Magnesium, or Sulfur!'
          : '🔥 Heated the vessel — no thermal reaction occurred here. Try heating Limestone (CaCO₃) alone, or Iron + Sulfur!'
      );
    }

    _executeReaction(rx) {
      this.activeReaction = rx;
      this.pendingTriggerRx = null;
      this._updateTriggerHighlights(null);

      const isNewRx = !this.discoveredRx.has(rx.id);
      if (isNewRx) {
        this.discoveredRx.add(rx.id);
        saveSet(RX_STORAGE_KEY, this.discoveredRx);
        if (this.rxBadgeEl) {
          this.rxBadgeEl.textContent = `${this.discoveredRx.size}/${window.ChemLab.REACTIONS.length}`;
        }
        if (this.callbacks.onRxCountChange) {
          this.callbacks.onRxCountChange(this.discoveredRx.size);
        }
      }

      // Unlock any produced compounds in the 100-compound Discovery Catalog!
      const newlyUnlockedCompounds = [];
      if (this.callbacks.onUnlockCompound && Array.isArray(rx.unlockCompoundIds)) {
        rx.unlockCompoundIds.forEach((cid) => {
          const wasNew = this.callbacks.onUnlockCompound(cid);
          if (wasNew) newlyUnlockedCompounds.push(cid);
        });
      }
      if (newlyUnlockedCompounds.length > 0) {
        this._renderShelf();
      }

      this.vessel.triggerEffect(rx.effect);
      this.audio.play(rx.effect.sound);
      this._renderBanner(null, isNewRx, newlyUnlockedCompounds);
    }

    _updateTriggerHighlights(neededTrigger) {
      if (this.heatBtn) this.heatBtn.classList.toggle('pulse-ready', neededTrigger === 'heat');
      if (this.sparkBtn) this.sparkBtn.classList.toggle('pulse-ready', neededTrigger === 'spark');
      if (this.replayBtn) this.replayBtn.classList.toggle('hidden', !this.activeReaction);
    }

    _renderSlots() {
      const renderOne = (el, slotKey, id) => {
        const r = this._resolveReagent(id);
        if (!r) {
          el.classList.remove('filled');
          el.innerHTML = `<span class="slot-empty-text">Drop or click a reagent</span>`;
          return;
        }
        el.classList.add('filled');
        el.innerHTML = `
          <div class="slot-reagent-pill">
            <span class="slot-formula" style="color:${r.color}">${r.formula}</span>
            <div class="slot-names">
              <strong>${r.name}</strong>
              <small>${r.sub}</small>
            </div>
            <button type="button" class="slot-clear-x" data-clear="${slotKey}" aria-label="Remove reactant ${slotKey}">✕</button>
          </div>
        `;
        el.querySelector('.slot-clear-x').addEventListener('click', (e) => {
          e.stopPropagation();
          this.setSlot(slotKey, null);
        });
      };
      renderOne(this.slotAEl, 'A', this.slotA);
      renderOne(this.slotBEl, 'B', this.slotB);
    }

    _renderBanner(customNotice, isNewRx, newlyUnlockedIds) {
      if (!this.bannerEl) return;

      if (this.activeReaction) {
        const rx = this.activeReaction;
        const rm = window.ChemLab.RARITY_META[rx.rarity] || { color: '#4ade80', bg: 'rgba(74,222,128,0.14)', border: 'rgba(74,222,128,0.4)' };
        const unlockedPills = (newlyUnlockedIds || [])
          .map((cid) => window.ChemLab.COMPOUNDS.find((c) => c.id === cid))
          .filter(Boolean)
          .map((c) => `<span class="pill pill-new">🔓 Unlocked in Catalog: ${c.name} (${c.formula})</span>`)
          .join('');

        this.bannerEl.innerHTML = `
          <div class="inspector-compound">
            <div class="res-col res-col-summary">
              <div class="comp-badges">
                <span class="pill" style="background:${rm.bg}; color:${rm.color}; border-color:${rm.border}">${rx.rarity}</span>
                <span class="pill pill-bond">${rx.reactionType}</span>
                <span class="pill pill-topic">${rx.effect.badge}</span>
                ${isNewRx ? '<span class="pill pill-new">✨ New Reaction!</span>' : ''}
              </div>
              <h2 class="comp-title">${rx.name}</h2>
              <div class="rx-equation-box">${rx.equation}</div>
            </div>

            <div class="res-col res-col-details">
              <div class="info-block first-block">
                <div class="info-block-title">🔬 What Just Happened?</div>
                <p>${rx.explanation}</p>
              </div>
              ${unlockedPills ? `<div class="comp-badges" style="margin-top:10px">${unlockedPills}</div>` : ''}
            </div>
          </div>
        `;
        return;
      }

      if (this.pendingTriggerRx) {
        const need = this.pendingTriggerRx.trigger === 'spark' ? '⚡ Spark' : '🔥 Heat';
        this.bannerEl.innerHTML = `
          <div class="rx-banner-hint ready-trigger">
            <div class="comp-badges"><span class="pill pill-warn">Energy Required</span></div>
            <h3>Ready to React — Press ${need}!</h3>
            <p>These reactants sit quietly at room temperature, but they have stored chemical energy waiting for activation. Click the glowing <strong>${need}</strong> button below the vessel!</p>
          </div>
        `;
        return;
      }

      const reactants = this._currentReactants();
      if (customNotice) {
        this.bannerEl.innerHTML = `
          <div class="rx-banner-hint">
            <div class="comp-badges"><span class="pill pill-neutral">Lab Observation</span></div>
            <p>${customNotice}</p>
          </div>
        `;
        return;
      }

      if (reactants.length === 0) {
        this.bannerEl.innerHTML = `
          <div class="inspector-empty">
            <div class="inspector-empty-intro">
              <div class="inspector-empty-badge">REACTION BENCH</div>
              <h3>Mix Reagents &amp; Watch Real Chemistry Happen</h3>
              <p>Click or drag reagents from the shelf below into Reactant A and Reactant B. Some react instantly at room temperature, while combustion &amp; decomposition need 🔥 Heat or ⚡ Spark!</p>
            </div>
            <div class="starter-recipes">
              <div class="starter-label">Classic Experiments to Discover</div>
              <div class="starter-grid">
                <div class="rx-idea-card"><strong>🫧 Fizz &amp; Foam</strong><small>Try an acid with a carbonate, or Peroxide + an iodide catalyst!</small></div>
                <div class="rx-idea-card"><strong>⚡ Sparks &amp; Flames</strong><small>Try Alkali metals in Water, or fuels + Oxygen + ⚡ Spark!</small></div>
                <div class="rx-idea-card"><strong>❄️ Precipitates</strong><small>Try Silver Nitrate + Salt, or CO₂ + Limewater!</small></div>
              </div>
            </div>
          </div>
        `;
        return;
      }

      if (reactants.length === 1) {
        const r1 = this._resolveReagent(reactants[0]);
        this.bannerEl.innerHTML = `
          <div class="rx-banner-hint">
            <div class="comp-badges"><span class="pill pill-topic">${r1.formula} Loaded</span></div>
            <h3>${r1.name} is in the Vessel</h3>
            <p>Pick a second reagent from the shelf below to mix with <strong>${r1.name}</strong> — or test if it decomposes with <strong>🔥 Heat</strong>!</p>
          </div>
        `;
        return;
      }

      const rA = this._resolveReagent(reactants[0]);
      const rB = this._resolveReagent(reactants[1]);
      this.bannerEl.innerHTML = `
        <div class="rx-banner-hint">
          <div class="comp-badges"><span class="pill pill-neutral">No Reaction at Room Temp</span></div>
          <h3>${rA.name} + ${rB.name}</h3>
          <p>These two don’t react vigorously at room temperature. Try pressing <strong>🔥 Heat</strong> or <strong>⚡ Spark</strong>, or try pairing an acid with a base/carbonate, a reactive metal with water/acid, or a fuel with Oxygen!</p>
        </div>
      `;
    }

    _renderShelf() {
      if (!this.shelfGridEl) return;
      const ids = this._getAvailableReagentIds();
      const items = ids
        .map((id) => this._resolveReagent(id))
        .filter(Boolean)
        .filter((item) => {
          if (this.shelfFilter === 'starter' && !item.isStarter) return false;
          if (this.shelfFilter === 'discovered') {
            const disc = this.callbacks.getDiscoveredCompounds ? this.callbacks.getDiscoveredCompounds() : new Set();
            if (item.isElement || !disc.has(item.id)) return false;
          }
          if (this.shelfFilter === 'elements' && !item.isElement) return false;
          if (this.shelfQuery) {
            const hay = `${item.name} ${item.sub} ${item.formula}`.toLowerCase();
            if (!hay.includes(this.shelfQuery)) return false;
          }
          return true;
        });

      if (items.length === 0) {
        this.shelfGridEl.innerHTML = `<div class="catalog-empty">No reagents match that filter — build more compounds in the Molecule Builder to unlock them here!</div>`;
        return;
      }

      this.shelfGridEl.innerHTML = items
        .map(
          (item) => `
          <button type="button" class="reagent-tile" draggable="true" data-reagent-id="${item.id}">
            <span class="reagent-dot" style="background:${item.color}"></span>
            <span class="reagent-formula">${item.formula}</span>
            <span class="reagent-name">${item.name}</span>
            <span class="reagent-sub">${item.sub}</span>
          </button>
        `
        )
        .join('');

      this.shelfGridEl.querySelectorAll('.reagent-tile').forEach((tile) => {
        const rid = tile.dataset.reagentId;
        tile.addEventListener('click', () => this.addReagentAuto(rid));
        tile.addEventListener('dragstart', (e) => {
          this.draggingReagentId = rid;
          e.dataTransfer.setData('text/plain', rid);
          e.dataTransfer.effectAllowed = 'copy';
        });
        tile.addEventListener('dragend', () => {
          this.draggingReagentId = null;
        });
      });
    }

    _openReactionLog() {
      if (this.modalClueEl) this.modalClueEl.classList.add('hidden');
      this.modalGridEl.innerHTML = window.ChemLab.REACTIONS.map((rx) => {
        const found = this.discoveredRx.has(rx.id);
        const rm = window.ChemLab.RARITY_META[rx.rarity] || { color: '#4ade80', bg: 'rgba(74,222,128,0.14)', border: 'rgba(74,222,128,0.4)' };
        return `
          <button type="button" class="catalog-card ${found ? 'discovered' : 'locked'}" data-rx-id="${rx.id}">
            <div class="catalog-card-top">
              <span class="catalog-rarity-badge" style="color:${rm.color}; background:${rm.bg}; border-color:${rm.border}">${rx.rarity}</span>
              <span class="catalog-status">${found ? '✓ Discovered' : '🔒 Mystery'}</span>
            </div>
            <div class="catalog-name">${found ? rx.name : rx.reactionType}</div>
            <div class="catalog-common">${found ? rx.equation : `Trigger: ${rx.trigger === 'room' ? 'Room Temp' : rx.trigger === 'heat' ? '🔥 Heat' : '⚡ Spark'}`}</div>
            <div class="catalog-meta">${found ? rx.effect.badge : 'Click for a non-spoiler clue'}</div>
          </button>
        `;
      }).join('');

      this.modalGridEl.querySelectorAll('.catalog-card').forEach((card) => {
        card.addEventListener('click', () => {
          const rx = window.ChemLab.REACTIONS.find((x) => x.id === card.dataset.rxId);
          if (!rx) return;
          if (this.discoveredRx.has(rx.id)) {
            this.slotA = rx.reactants[0] || null;
            this.slotB = rx.reactants[1] || null;
            this._renderSlots();
            this._executeReaction(rx);
            this.modalEl.classList.add('hidden');
          } else if (this.modalClueEl) {
            this.modalClueEl.innerHTML = `🔍 <strong>${rx.reactionType} (${rx.rarity}) Clue:</strong> ${rx.clue}`;
            this.modalClueEl.classList.remove('hidden');
          }
        });
      });

      this.modalEl.classList.remove('hidden');
    }
  }

  window.ChemLab.ReactionBenchController = ReactionBenchController;
})();
