(function () {
  window.ChemLab = window.ChemLab || {};

  const STORAGE_KEY = 'atomlab_discovered_v1';

  function loadDiscovered() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return new Set(raw ? JSON.parse(raw) : []);
    } catch (_) {
      return new Set();
    }
  }

  function saveDiscovered(set) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(set)));
    } catch (_) {}
  }

  class LabController {
    constructor(rootEl, onProgressChange) {
      this.root = rootEl;
      this.onProgressChange = onProgressChange;
      this.discovered = loadDiscovered();
      this.chamber = null;
      this.ptable = null;
      this.reactionBench = null;
      this.activeSubTab = 'build'; // 'build' | 'react'
      this.initialized = false;
    }

    init() {
      if (this.initialized) return;
      this.initialized = true;

      this.root.innerHTML = `
        <div class="lab-subtab-bar" role="tablist" aria-label="Molecule Lab modes">
          <button type="button" class="lab-subtab active" data-subtab="build" role="tab" aria-selected="true">
            ⚛ Build Molecules
          </button>
          <button type="button" class="lab-subtab" data-subtab="react" role="tab" aria-selected="false">
            🧪 Reaction Bench <span class="badge-count" id="subtab-rx-count">0/${window.ChemLab.REACTIONS.length}</span>
          </button>
        </div>

        <div class="lab-layout" id="lab-build-panel">
          <section class="inspector-card results-banner" id="lab-inspector" aria-live="polite"></section>

          <section class="chamber-card">
            <div class="chamber-toolbar">
              <div class="toolbar-left">
                <span class="toolbar-title">Synthesis Chamber</span>
                <div class="quick-presets" aria-label="Quick molecule examples">
                  <button type="button" class="preset-chip" data-preset="water">H₂O</button>
                  <button type="button" class="preset-chip" data-preset="carbon-dioxide">CO₂</button>
                  <button type="button" class="preset-chip" data-preset="sodium-chloride">NaCl</button>
                  <button type="button" class="preset-chip" data-preset="methane">CH₄</button>
                  <button type="button" class="preset-chip" data-preset="ammonia">NH₃</button>
                  <button type="button" class="preset-chip" data-preset="oxygen-gas">O₂</button>
                </div>
              </div>
              <div class="toolbar-right">
                <label class="toggle-chip" title="Show unshared lone pairs and partial charges">
                  <input type="checkbox" id="toggle-lone-pairs" checked />
                  <span>Lone Pairs</span>
                </label>
                <button type="button" class="btn-subtle auto-bond-btn hidden" id="btn-auto-bond" title="Reset custom links back to automatic chemical bonding">↻ Auto-Bond</button>
                <button type="button" class="btn-subtle" id="btn-recipe-book">
                  📖 Catalog <span class="badge-count" id="lab-discovery-badge">${this.discovered.size}/${window.ChemLab.COMPOUNDS.length}</span>
                </button>
                <button type="button" class="btn-subtle danger" id="btn-clear-chamber">Clear</button>
              </div>
            </div>
            <div class="chamber-canvas-area" id="lab-chamber-mount"></div>
            <div class="chamber-footer-tip">
              <span><strong>Tip:</strong> Drag an element near another atom to <em>chain them together</em>, drag any atom over to a different element to <em>switch its link</em>, or click a bond line to edit it.</span>
            </div>
          </section>

          <section class="ptable-card">
            <div class="ptable-card-header">
              <div>
                <h2 class="section-heading">Interactive Periodic Table</h2>
                <p class="section-sub">Drag any of the 118 elements up into the synthesis chamber above, or click a tile to add (or swap a selected atom).</p>
              </div>
            </div>
            <div id="lab-ptable-mount"></div>
          </section>
        </div>

        <div id="lab-react-panel" class="hidden"></div>

        <div class="modal-backdrop hidden" id="recipe-modal" role="dialog" aria-modal="true" aria-labelledby="recipe-modal-title">
          <div class="modal-panel">
            <div class="modal-header">
              <div>
                <h3 id="recipe-modal-title">Compound Discovery Catalog (${window.ChemLab.COMPOUNDS.length} Compounds)</h3>
                <p class="modal-sub">Formulas are hidden! Experiment in the Synthesis Chamber to discover each compound and see how rare it is. Click any discovered compound to reload it.</p>
              </div>
              <button type="button" class="btn-icon-close" id="btn-close-modal" aria-label="Close catalog">✕</button>
            </div>
            <div class="modal-toolbar">
              <input type="text" class="ptable-search modal-search" id="catalog-search" placeholder="Search by name, common name, or rarity (e.g. Water, Baking Soda, Rare, Exotic)..." aria-label="Search compounds" />
              <div class="modal-filter-pills" id="catalog-filters">
                <button type="button" class="filter-pill active" data-cfilter="all">All (${window.ChemLab.COMPOUNDS.length})</button>
                <button type="button" class="filter-pill" data-cfilter="discovered">✓ Discovered</button>
                <button type="button" class="filter-pill" data-cfilter="rarity-Common"><span class="cat-dot" style="background:#4ade80"></span>Common</button>
                <button type="button" class="filter-pill" data-cfilter="rarity-Uncommon"><span class="cat-dot" style="background:#38bdf8"></span>Uncommon</button>
                <button type="button" class="filter-pill" data-cfilter="rarity-Rare"><span class="cat-dot" style="background:#c084fc"></span>Rare</button>
                <button type="button" class="filter-pill" data-cfilter="rarity-Exotic"><span class="cat-dot" style="background:#fbbf24"></span>Exotic</button>
                <button type="button" class="filter-pill" data-cfilter="covalent">Covalent</button>
                <button type="button" class="filter-pill" data-cfilter="ionic">Ionic</button>
                <button type="button" class="filter-pill" data-cfilter="acid-base">Acids &amp; Bases</button>
                <button type="button" class="filter-pill" data-cfilter="organic">Organic</button>
                <button type="button" class="filter-pill" data-cfilter="metallic">Alloys</button>
              </div>
              <div class="catalog-clue-banner hidden" id="catalog-clue-banner" aria-live="polite"></div>
            </div>
            <div class="modal-body" id="recipe-modal-grid"></div>
          </div>
        </div>
      `;

      const chamberMount = this.root.querySelector('#lab-chamber-mount');
      const ptableMount = this.root.querySelector('#lab-ptable-mount');
      this.inspectorEl = this.root.querySelector('#lab-inspector');
      this.autoBondBtn = this.root.querySelector('#btn-auto-bond');
      this.discoveryBadge = this.root.querySelector('#lab-discovery-badge');
      this.modalEl = this.root.querySelector('#recipe-modal');
      this.modalGrid = this.root.querySelector('#recipe-modal-grid');
      this.catalogSearchEl = this.root.querySelector('#catalog-search');
      this.catalogFiltersEl = this.root.querySelector('#catalog-filters');
      this.catalogClueEl = this.root.querySelector('#catalog-clue-banner');
      this.catalogFilter = 'all';
      this.catalogQuery = '';
      this.buildPanel = this.root.querySelector('#lab-build-panel');
      this.reactPanel = this.root.querySelector('#lab-react-panel');
      this.subtabRxCount = this.root.querySelector('#subtab-rx-count');

      this.reactionBench = new window.ChemLab.ReactionBenchController(this.reactPanel, {
        getDiscoveredCompounds: () => this.discovered,
        onUnlockCompound: (compoundId) => this.unlockCompoundById(compoundId),
        onRxCountChange: (n) => {
          if (this.subtabRxCount) {
            this.subtabRxCount.textContent = `${n}/${window.ChemLab.REACTIONS.length}`;
          }
        }
      });
      if (this.subtabRxCount) {
        this.subtabRxCount.textContent = `${this.reactionBench.discoveredRx.size}/${window.ChemLab.REACTIONS.length}`;
      }

      this.root.querySelectorAll('.lab-subtab').forEach((btn) => {
        btn.addEventListener('click', () => this.switchSubTab(btn.dataset.subtab));
      });

      this.catalogSearchEl.addEventListener('input', (e) => {
        this.catalogQuery = e.target.value.trim().toLowerCase();
        this._renderCatalogGrid();
      });
      this.catalogFiltersEl.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-cfilter]');
        if (!btn) return;
        this.catalogFilter = btn.dataset.cfilter;
        this.catalogFiltersEl.querySelectorAll('button[data-cfilter]').forEach((b) => b.classList.toggle('active', b === btn));
        this._renderCatalogGrid();
      });

      this.chamber = new window.ChemLab.SynthesisChamber(chamberMount, {
        width: 820,
        height: 270,
        showLonePairs: true,
        showAngles: false,
        onChange: (analysis) => this._renderInspector(analysis),
        onSelectAtom: (atom, swapArmed) => {
          if (this.ptable) {
            this.ptable.setSwapBanner(atom && swapArmed ? atom.symbol : null);
          }
        }
      });

      this.ptable = new window.ChemLab.PeriodicTableView(ptableMount, {
        draggable: true,
        showControls: true,
        showHoverBar: true,
        onSelect: (el) => {
          this.chamber.addAtom(el.symbol);
          this.ptable.setSwapBanner(null);
        }
      });

      // Toolbar event listeners
      this.root.querySelector('#toggle-lone-pairs').addEventListener('change', (e) => {
        this.chamber.setOption('showLonePairs', e.target.checked);
      });
      this.root.querySelector('#btn-clear-chamber').addEventListener('click', () => {
        this.chamber.clear();
      });
      this.autoBondBtn.addEventListener('click', () => {
        this.chamber.resetAutoBond();
      });
      this.root.querySelector('#btn-recipe-book').addEventListener('click', () => {
        this._openCatalogModal();
      });
      this.root.querySelector('#btn-close-modal').addEventListener('click', () => {
        this.modalEl.classList.add('hidden');
      });
      this.modalEl.addEventListener('click', (e) => {
        if (e.target === this.modalEl) this.modalEl.classList.add('hidden');
      });

      this.root.querySelectorAll('.preset-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
          const comp = window.ChemLab.COMPOUNDS.find((c) => c.id === chip.dataset.preset);
          if (comp) this.chamber.loadComposition(comp.composition);
        });
      });

      // Initial empty inspector
      this._renderInspector({ status: 'empty', atoms: [], suggestions: [] });
    }

    switchSubTab(tab) {
      this.activeSubTab = tab === 'react' ? 'react' : 'build';
      this.buildPanel.classList.toggle('hidden', this.activeSubTab !== 'build');
      this.reactPanel.classList.toggle('hidden', this.activeSubTab !== 'react');
      this.root.querySelectorAll('.lab-subtab').forEach((btn) => {
        const active = btn.dataset.subtab === this.activeSubTab;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      if (this.activeSubTab === 'react' && this.reactionBench) {
        this.reactionBench.init();
      }
    }

    sendToReactionBench(reagentId) {
      this.switchSubTab('react');
      if (this.reactionBench) {
        this.reactionBench.preloadReactant(reagentId);
      }
    }

    unlockCompoundById(compoundId) {
      const comp = window.ChemLab.COMPOUNDS.find((c) => c.id === compoundId);
      if (!comp) return false;
      return this._recordDiscovery(comp);
    }

    getDiscoveredCount() {
      return this.discovered.size;
    }

    _recordDiscovery(compound) {
      if (!compound) return false;
      if (!this.discovered.has(compound.id)) {
        this.discovered.add(compound.id);
        saveDiscovered(this.discovered);
        if (this.discoveryBadge) {
          this.discoveryBadge.textContent = `${this.discovered.size}/${window.ChemLab.COMPOUNDS.length}`;
        }
        if (this.reactionBench) {
          this.reactionBench.refreshShelf();
        }
        if (this.onProgressChange) this.onProgressChange();
        return true;
      }
      return false;
    }

    _renderInspector(analysis) {
      if (!this.inspectorEl) return;
      if (this.autoBondBtn) {
        this.autoBondBtn.classList.toggle('hidden', !analysis.isCustom);
      }

      if (analysis.status === 'empty') {
        this.inspectorEl.innerHTML = `
          <div class="inspector-empty">
            <div class="inspector-empty-intro">
              <div class="inspector-empty-badge">SYNTHESIS RESULTS</div>
              <h3>Build Your First Molecule</h3>
              <p>Grab elements from the periodic table below into the synthesis chamber. Compatible atoms automatically snap together with real covalent, double, triple, or ionic bonds!</p>
            </div>
            <div class="starter-recipes">
              <div class="starter-label">Popular Experiments to Try</div>
              <div class="starter-grid">
                <button type="button" class="starter-card" data-load='{"H":2,"O":1}'>
                  <span class="starter-formula">H₂O</span>
                  <div>
                    <strong>Water</strong>
                    <small>2 H + 1 O • Polar Covalent</small>
                  </div>
                </button>
                <button type="button" class="starter-card" data-load='{"C":1,"O":2}'>
                  <span class="starter-formula">CO₂</span>
                  <div>
                    <strong>Carbon Dioxide</strong>
                    <small>1 C + 2 O • Double Covalent</small>
                  </div>
                </button>
                <button type="button" class="starter-card" data-load='{"Na":1,"Cl":1}'>
                  <span class="starter-formula">NaCl</span>
                  <div>
                    <strong>Table Salt</strong>
                    <small>1 Na + 1 Cl • Ionic Electron Transfer</small>
                  </div>
                </button>
              </div>
            </div>
          </div>
        `;
        this._wireLoadButtons();
        return;
      }

      if (analysis.status === 'compound' && analysis.compound) {
        const c = analysis.compound;
        const isNew = this._recordDiscovery(c);

        // Extract concise first sentence of bond explanation for clean readability
        const shortBond = (c.bondExplanation || '').split(/(?<=[.!?])\s+/)[0] || c.bondExplanation;

        // Compact inline element chips
        const elemChips = Object.entries(c.composition)
          .map(([sym, count]) => {
            const el = window.ChemLab.ELEMENT_BY_SYMBOL[sym];
            const meta = window.ChemLab.CATEGORY_META[el.category];
            return `
              <span class="constituent-pill" style="border-color:${meta.border}; background:${meta.bg}">
                <strong style="color:${meta.color}">${el.symbol}${count > 1 ? `<sub>${count}</sub>` : ''}</strong>
                <span>${el.name} (#${el.number})</span>
              </span>
            `;
          })
          .join('');

        const transformBtns = (c.transforms || [])
          .map(
            (t) =>
              `<button type="button" class="transform-chip inline-chip" data-load='${JSON.stringify(t.target)}'>⇄ ${t.label}</button>`
          )
          .join('');

        const rarityMeta = (window.ChemLab.RARITY_META && window.ChemLab.RARITY_META[c.rarity]) || {
          label: c.rarity || 'Common',
          color: '#4ade80',
          bg: 'rgba(74,222,128,0.14)',
          border: 'rgba(74,222,128,0.4)'
        };

        this.inspectorEl.innerHTML = `
          <div class="inspector-compound">
            <div class="res-col res-col-summary">
              <div class="comp-badges">
                <span class="pill" style="background:${rarityMeta.bg}; color:${rarityMeta.color}; border-color:${rarityMeta.border}">${rarityMeta.label}</span>
                <span class="pill pill-bond">${c.bondType}</span>
                ${isNew ? '<span class="pill pill-new">✨ New Discovery!</span>' : ''}
              </div>
              <h2 class="comp-title">${c.name} <span class="comp-formula">${c.formula}</span></h2>
              <div class="comp-common">${c.commonName} • ${c.state}</div>

              <div class="comp-stats-grid">
                <div class="stat-box">
                  <span class="stat-label">Polarity</span>
                  <span class="stat-val">${c.polarity}</span>
                </div>
                <div class="stat-box">
                  <span class="stat-label">Molar Mass</span>
                  <span class="stat-val">${c.molarMass} g/mol</span>
                </div>
              </div>

              <div class="constituent-pills">${elemChips}</div>
              <div class="react-handoff-row">
                <button type="button" class="btn-react-handoff" data-react-id="${c.id}">🧪 React This in Reaction Bench →</button>
              </div>
            </div>

            <div class="res-col res-col-details">
              <div class="info-block first-block">
                <div class="info-block-title">🔗 How It Bonds</div>
                <p>${shortBond}</p>
              </div>

              <div class="info-block fun-fact compact-fact">
                <p><strong>💡 Fun Fact:</strong> ${c.funFact}</p>
              </div>

              ${
                transformBtns
                  ? `<div class="transform-row">
                       <span class="transform-row-label">Try next:</span>
                       ${transformBtns}
                     </div>`
                  : ''
              }
            </div>
          </div>
        `;
        this._wireLoadButtons();
        return;
      }

      if (analysis.status === 'single') {
        const sym = Object.keys(analysis.composition)[0];
        const el = window.ChemLab.ELEMENT_BY_SYMBOL[sym];
        const meta = window.ChemLab.CATEGORY_META[el.category];
        const suggBtns = (analysis.suggestions || [])
          .map(
            (s) =>
              `<button type="button" class="transform-chip" data-load='${JSON.stringify(s.compound.composition)}'>+ ${s.label}</button>`
          )
          .join('');

        this.inspectorEl.innerHTML = `
          <div class="inspector-single">
            <div class="res-col">
              <div class="comp-badges">
                <span class="pill" style="background:${meta.bg}; color:${meta.color}; border-color:${meta.border}">${meta.label}</span>
                <span class="pill pill-neutral">Atomic #${el.number}</span>
              </div>
              <h2 class="comp-title">${el.name} <span class="comp-formula">${el.symbol}</span></h2>
              <div class="bohr-row">
                <div class="bohr-wrap">${window.ChemLab.renderBohrSvg(el)}</div>
                <div class="subatomic-grid">
                  <div class="sub-item"><span class="sub-num">${el.number}</span><span class="sub-lbl">Protons (p⁺)</span></div>
                  <div class="sub-item"><span class="sub-num">${el.neutrons}</span><span class="sub-lbl">Neutrons (n⁰)</span></div>
                  <div class="sub-item"><span class="sub-num">${el.number}</span><span class="sub-lbl">Electrons (e⁻)</span></div>
                  <div class="sub-item"><span class="sub-num">${el.valence}</span><span class="sub-lbl">Valence e⁻</span></div>
                </div>
              </div>
            </div>

            <div class="res-col">
              <div class="comp-stats-grid top-flush">
                <div class="stat-box"><span class="stat-label">Atomic Mass</span><span class="stat-val">${el.mass} u</span></div>
                <div class="stat-box"><span class="stat-label">Shells</span><span class="stat-val">[${el.shells.join(', ')}]</span></div>
                <div class="stat-box"><span class="stat-label">Group / Period</span><span class="stat-val">${el.group || 'f-block'} / P${el.period}</span></div>
                <div class="stat-box"><span class="stat-label">Electronegativity</span><span class="stat-val">${el.en !== null ? el.en : 'Inert'}</span></div>
              </div>
              <div class="info-block">
                <div class="info-block-title">⚛ Element Profile</div>
                <p>${el.summary}</p>
              </div>
            </div>

            <div class="res-col">
              ${
                suggBtns
                  ? `<div class="info-block first-block">
                       <div class="info-block-title">🧪 Add Elements to Build With ${el.name}</div>
                       <div class="transform-list">${suggBtns}</div>
                     </div>`
                  : `<div class="info-block first-block"><div class="info-block-title">🧪 Ready to Synthesize</div><p class="muted-note">Add another reactive element from the periodic table below to test bonding!</p></div>`
              }
            </div>
          </div>
        `;
        this._wireLoadButtons();
        return;
      }

      // Custom link chain, Unmatched, Noble-blocked, or Metallic mix
      const badgeLabel =
        analysis.status === 'custom-chain'
          ? 'Custom Bond Chain'
          : analysis.status === 'noble-blocked'
          ? 'Noble Gas — Full Outer Shell'
          : analysis.status === 'metallic-mix'
          ? 'Metallic Mixture'
          : 'Unstable / Unrecognized Formula';

      const suggBtns = (analysis.suggestions || [])
        .map(
          (s) =>
            `<button type="button" class="transform-chip" data-load='${JSON.stringify(s.compound.composition)}'>✨ ${s.label}</button>`
        )
        .join('');

      const chainBadge = analysis.chainString
        ? `<div class="chain-readout">Chain: <strong>${analysis.chainString}</strong></div>`
        : '';

      const restoreBtn = analysis.isCustom
        ? `<button type="button" class="transform-chip restore-autobond-chip" data-reset-autobond="1">↻ Restore Automatic Bonding${
            analysis.compound ? ` (${analysis.compound.name} ${analysis.compound.formula})` : ''
          }</button>`
        : '';

      this.inspectorEl.innerHTML = `
        <div class="inspector-unmatched">
          <div class="res-col">
            <div class="comp-badges">
              <span class="pill ${analysis.status === 'custom-chain' ? 'pill-topic' : 'pill-warn'}">${badgeLabel}</span>
            </div>
            <h2 class="comp-title">${analysis.status === 'custom-chain' ? 'Custom Links' : 'Current Mix'} <span class="comp-formula">${analysis.formula}</span></h2>
            ${chainBadge}
            <div class="info-block">
              <div class="info-block-title">🔬 What’s Happening?</div>
              <p>${analysis.reason}</p>
            </div>
          </div>
          <div class="res-col">
            ${
              suggBtns || restoreBtn
                ? `<div class="info-block first-block">
                     <div class="info-block-title">🎯 Actions &amp; Nearby Compounds</div>
                     <p class="muted-note">Click any bond line below to switch links, swap an atom, or try a compound:</p>
                     <div class="transform-list">${restoreBtn}${suggBtns}</div>
                   </div>`
                : `<div class="info-block first-block">
                     <div class="info-block-title">💡 Try a Preset</div>
                     <p class="muted-note">Try clearing the chamber or picking one of the quick presets (H₂O, CO₂, NaCl, CH₄) right below!</p>
                   </div>`
            }
          </div>
        </div>
      `;
      this._wireLoadButtons();
    }

    _wireLoadButtons() {
      this.inspectorEl.querySelectorAll('[data-load]').forEach((btn) => {
        btn.addEventListener('click', () => {
          try {
            const comp = JSON.parse(btn.dataset.load);
            this.chamber.loadComposition(comp);
          } catch (_) {}
        });
      });
      this.inspectorEl.querySelectorAll('[data-reset-autobond]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.chamber.resetAutoBond();
        });
      });
      this.inspectorEl.querySelectorAll('[data-react-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.sendToReactionBench(btn.dataset.reactId);
        });
      });
    }

    _matchesCatalogFilter(c) {
      const f = this.catalogFilter;
      if (f === 'discovered' && !this.discovered.has(c.id)) return false;
      if (f.startsWith('rarity-') && c.rarity !== f.replace('rarity-', '')) return false;
      if (f === 'covalent' && !/covalent/i.test(c.bondType)) return false;
      if (f === 'ionic' && !/ionic/i.test(c.bondType)) return false;
      if (f === 'metallic' && !/metallic/i.test(c.bondType)) return false;
      if (f === 'acid-base' && !/acid|hydroxide|bicarbonate|carbonate/i.test(`${c.name} ${c.commonName}`)) return false;
      if (f === 'organic' && !(c.composition.C && c.composition.H && !c.composition.Na && !c.composition.Ca)) return false;

      if (this.catalogQuery) {
        const q = this.catalogQuery;
        const hay = `${c.name} ${c.commonName} ${c.rarity} ${c.bondType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }

    _renderCatalogGrid() {
      const filtered = window.ChemLab.COMPOUNDS.filter((c) => this._matchesCatalogFilter(c));
      if (filtered.length === 0) {
        this.modalGrid.innerHTML = `<div class="catalog-empty">No compounds match that filter yet — try clearing your search!</div>`;
        return;
      }

      this.modalGrid.innerHTML = filtered
        .map((c) => {
          const found = this.discovered.has(c.id);
          const rm = (window.ChemLab.RARITY_META && window.ChemLab.RARITY_META[c.rarity]) || {
            label: c.rarity || 'Common',
            color: '#4ade80',
            bg: 'rgba(74,222,128,0.14)',
            border: 'rgba(74,222,128,0.4)'
          };
          return `
            <button type="button" class="catalog-card ${found ? 'discovered' : 'locked'}" data-comp-id="${c.id}">
              <div class="catalog-card-top">
                <span class="catalog-rarity-badge" style="color:${rm.color}; background:${rm.bg}; border-color:${rm.border}">${rm.label}</span>
                <span class="catalog-status">${found ? '✓ Discovered' : '🔒 Mystery'}</span>
              </div>
              <div class="catalog-name">${c.name}</div>
              <div class="catalog-common">${c.commonName}</div>
              <div class="catalog-meta">${c.bondType} • ${c.state}</div>
            </button>
          `;
        })
        .join('');

      this.modalGrid.querySelectorAll('.catalog-card').forEach((card) => {
        card.addEventListener('click', () => {
          const comp = window.ChemLab.COMPOUNDS.find((c) => c.id === card.dataset.compId);
          if (!comp) return;
          if (this.discovered.has(comp.id)) {
            this.chamber.loadComposition(comp.composition);
            this.modalEl.classList.add('hidden');
          } else if (this.catalogClueEl) {
            this.catalogClueEl.innerHTML = `🔍 <strong>${comp.name}</strong> (${comp.rarity}) hasn’t been discovered yet! Experiment in the Synthesis Chamber — clue: <strong>${comp.atomCount} atoms</strong>, ${comp.bondType}.`;
            this.catalogClueEl.classList.remove('hidden');
          }
        });
      });
    }

    _openCatalogModal() {
      if (this.catalogClueEl) this.catalogClueEl.classList.add('hidden');
      this._renderCatalogGrid();
      this.modalEl.classList.remove('hidden');
    }
  }

  window.ChemLab.LabController = LabController;
})();
