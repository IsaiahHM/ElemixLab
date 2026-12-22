(function () {
  window.ChemLab = window.ChemLab || {};

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const MAX_ATOMS = 10;

  function createSvgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
    }
    return el;
  }

  function formatSubscriptFormula(composition) {
    const subDigits = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];
    const toSub = (n) =>
      String(n)
        .split('')
        .map((d) => subDigits[Number(d)] || d)
        .join('');

    const keys = Object.keys(composition).filter((k) => composition[k] > 0);
    keys.sort((a, b) => {
      if (composition.C) {
        if (a === 'C') return -1;
        if (b === 'C') return 1;
        if (a === 'H') return -1;
        if (b === 'H') return 1;
      }
      const ea = window.ChemLab.ELEMENT_BY_SYMBOL[a];
      const eb = window.ChemLab.ELEMENT_BY_SYMBOL[b];
      const aMetal = ea && /metal/.test(ea.category) && !/nonmetal/.test(ea.category);
      const bMetal = eb && /metal/.test(eb.category) && !/nonmetal/.test(eb.category);
      if (aMetal !== bMetal) return aMetal ? -1 : 1;
      return a.localeCompare(b);
    });

    return keys.map((k) => k + (composition[k] > 1 ? toSub(composition[k]) : '')).join('');
  }

  function isMetalCategory(cat) {
    return (
      cat === 'alkali-metal' ||
      cat === 'alkaline-earth' ||
      cat === 'transition-metal' ||
      cat === 'post-transition' ||
      cat === 'lanthanide' ||
      cat === 'actinide'
    );
  }

  function findSuggestions(composition) {
    const suggestions = [];
    const curSymbols = Object.keys(composition).filter((k) => composition[k] > 0);
    const curTotal = curSymbols.reduce((s, k) => s + composition[k], 0);
    if (curTotal === 0) return suggestions;

    window.ChemLab.COMPOUNDS.forEach((comp) => {
      let adds = 0;
      let removes = 0;
      const addList = [];
      const remList = [];
      const allSyms = new Set([...curSymbols, ...Object.keys(comp.composition)]);

      allSyms.forEach((sym) => {
        const have = composition[sym] || 0;
        const need = comp.composition[sym] || 0;
        if (need > have) {
          adds += need - have;
          addList.push({ sym, count: need - have });
        } else if (have > need) {
          removes += have - need;
          remList.push({ sym, count: have - need });
        }
      });

      const dist = adds + removes;
      if (dist === 0) return;

      let actionText = '';
      let score = dist;

      if (adds === 1 && removes === 0) {
        actionText = `Add 1 ${addList[0].sym} → ${comp.name} (${comp.formula})`;
        score = 1;
      } else if (adds === 0 && removes === 1) {
        actionText = `Remove 1 ${remList[0].sym} → ${comp.name} (${comp.formula})`;
        score = 1.1;
      } else if (adds === 1 && removes === 1) {
        actionText = `Swap ${remList[0].sym} with ${addList[0].sym} → ${comp.name} (${comp.formula})`;
        score = 1.2;
      } else if (adds <= 2 && removes === 0 && curTotal >= 1) {
        const parts = addList.map((a) => `${a.count} ${a.sym}`).join(' + ');
        actionText = `Add ${parts} → ${comp.name} (${comp.formula})`;
        score = 2 + adds * 0.2;
      }

      if (actionText) {
        suggestions.push({ compound: comp, label: actionText, score });
      }
    });

    suggestions.sort((a, b) => a.score - b.score);
    return suggestions.slice(0, 4);
  }

  function computeFallbackLayout(atoms, width, height) {
    const cx = width / 2;
    const cy = height / 2;
    const n = atoms.length;
    const positions = [];
    const bonds = [];

    if (n === 1) {
      positions.push({ x: cx, y: cy });
      return { positions, bonds };
    }

    const reactiveIdx = [];
    const nobleIdx = [];
    atoms.forEach((a, idx) => {
      const el = window.ChemLab.ELEMENT_BY_SYMBOL[a.symbol];
      if (el && el.category === 'noble-gas') nobleIdx.push(idx);
      else reactiveIdx.push(idx);
    });

    const radius = Math.min(width * 0.22, height * 0.34, 108);
    if (reactiveIdx.length === 1 && nobleIdx.length > 0) {
      positions[reactiveIdx[0]] = { x: cx - 80, y: cy };
    } else if (reactiveIdx.length === 2) {
      positions[reactiveIdx[0]] = { x: cx - 76, y: cy };
      positions[reactiveIdx[1]] = { x: cx + 76, y: cy };
      bonds.push([reactiveIdx[0], reactiveIdx[1], 1, 'tentative']);
    } else if (reactiveIdx.length === 3) {
      // Pick highest-valency non-hydrogen atom as center and lay out horizontally so bonds are easy to click & switch
      let centerLocal = 0;
      let bestScore = -1;
      reactiveIdx.forEach((atomIdx, localIdx) => {
        const sym = atoms[atomIdx].symbol;
        const score = sym === 'H' ? 0 : sym === 'C' || sym === 'Si' ? 4 : sym === 'N' || sym === 'P' ? 3 : 2;
        if (score > bestScore) {
          bestScore = score;
          centerLocal = localIdx;
        }
      });
      const centerAtomIdx = reactiveIdx[centerLocal];
      const outer = reactiveIdx.filter((_, i) => i !== centerLocal);
      positions[centerAtomIdx] = { x: cx, y: cy };
      positions[outer[0]] = { x: cx - 120, y: cy };
      positions[outer[1]] = { x: cx + 120, y: cy };
      bonds.push([centerAtomIdx, outer[0], 1, 'tentative']);
      bonds.push([centerAtomIdx, outer[1], 1, 'tentative']);
    } else if (reactiveIdx.length >= 4) {
      let centerLocal = 0;
      let bestScore = -1;
      reactiveIdx.forEach((atomIdx, localIdx) => {
        const sym = atoms[atomIdx].symbol;
        const score = sym === 'H' ? 0 : sym === 'C' || sym === 'Si' ? 4 : sym === 'N' || sym === 'P' ? 3 : 2;
        if (score > bestScore) {
          bestScore = score;
          centerLocal = localIdx;
        }
      });
      const centerAtomIdx = reactiveIdx[centerLocal];
      positions[centerAtomIdx] = { x: cx, y: cy };
      const outer = reactiveIdx.filter((_, i) => i !== centerLocal);
      outer.forEach((atomIdx, k) => {
        const angle = (k / outer.length) * Math.PI * 2 - Math.PI / 2;
        positions[atomIdx] = {
          x: cx + Math.cos(angle) * radius,
          y: cy + Math.sin(angle) * radius
        };
        bonds.push([centerAtomIdx, atomIdx, 1, 'tentative']);
      });
    }

    nobleIdx.forEach((atomIdx, k) => {
      const angle = (k / Math.max(1, nobleIdx.length)) * Math.PI * 0.7 - 0.35;
      positions[atomIdx] = {
        x: Math.min(width - 54, cx + 170 + Math.cos(angle) * 28),
        y: cy + (k - (nobleIdx.length - 1) / 2) * 74
      };
    });

    return { positions, bonds };
  }

  // Clean automatic layout for user-customized bond chains / graphs
  function computeCustomGraphLayout(atoms, customBonds, width, height) {
    const cx = width / 2;
    const cy = height / 2;
    const n = atoms.length;
    const posById = {};
    if (n === 0) return posById;
    if (n === 1) {
      posById[atoms[0].id] = { x: cx, y: cy };
      return posById;
    }

    const adj = {};
    atoms.forEach((a) => (adj[a.id] = []));
    customBonds.forEach((b) => {
      if (adj[b.aId] && adj[b.bId]) {
        adj[b.aId].push(b.bId);
        adj[b.bId].push(b.aId);
      }
    });

    // Check if the graph is a simple chain/path across all atoms
    const degrees = atoms.map((a) => ({ id: a.id, deg: adj[a.id].length }));
    const endpoints = degrees.filter((d) => d.deg === 1);
    const maxDeg = Math.max(...degrees.map((d) => d.deg));

    if (n === 2) {
      posById[atoms[0].id] = { x: cx - 78, y: cy };
      posById[atoms[1].id] = { x: cx + 78, y: cy };
      return posById;
    }

    // Simple linear chain of all atoms (e.g., O—H—O or O—O—H or A—B—C—D)
    if (endpoints.length === 2 && maxDeg <= 2 && customBonds.length === n - 1) {
      const order = [];
      const visited = new Set();
      let cur = endpoints[0].id;
      while (cur != null && !visited.has(cur)) {
        order.push(cur);
        visited.add(cur);
        cur = (adj[cur] || []).find((nb) => !visited.has(nb));
      }
      if (order.length === n) {
        const spacing = Math.min(126, (width - 160) / Math.max(1, n - 1));
        const startX = cx - (spacing * (n - 1)) / 2;
        order.forEach((id, i) => {
          const waveY = n >= 4 ? (i % 2 === 0 ? -16 : 16) : 0;
          posById[id] = { x: startX + i * spacing, y: cy + waveY };
        });
        return posById;
      }
    }

    // 3 atoms with a triangle or disconnected atom
    if (n === 3) {
      if (customBonds.length === 3) {
        posById[atoms[0].id] = { x: cx, y: cy - 66 };
        posById[atoms[1].id] = { x: cx - 86, y: cy + 52 };
        posById[atoms[2].id] = { x: cx + 86, y: cy + 52 };
        return posById;
      }
      const linked = degrees.filter((d) => d.deg > 0).map((d) => d.id);
      const unlinked = degrees.filter((d) => d.deg === 0).map((d) => d.id);
      if (linked.length === 2 && unlinked.length === 1) {
        posById[linked[0]] = { x: cx - 125, y: cy };
        posById[linked[1]] = { x: cx - 5, y: cy };
        posById[unlinked[0]] = { x: cx + 135, y: cy };
        return posById;
      }
      // All unlinked
      atoms.forEach((a, i) => {
        posById[a.id] = { x: cx + (i - 1) * 120, y: cy };
      });
      return posById;
    }

    // General hub-and-spoke / radial layout for 4+ atoms
    const sorted = degrees.slice().sort((a, b) => b.deg - a.deg);
    const hubId = sorted[0].id;
    posById[hubId] = { x: cx, y: cy };
    const neighbors = adj[hubId] || [];
    const r1 = Math.min(width * 0.22, height * 0.34, 102);
    neighbors.forEach((nbId, k) => {
      const ang = (k / Math.max(1, neighbors.length)) * Math.PI * 2 - Math.PI / 2;
      posById[nbId] = {
        x: cx + Math.cos(ang) * r1,
        y: cy + Math.sin(ang) * r1
      };
    });

    const remaining = atoms.filter((a) => !posById[a.id]);
    remaining.forEach((a, k) => {
      const linkedNb = (adj[a.id] || []).find((nbId) => posById[nbId]);
      if (linkedNb) {
        const base = posById[linkedNb];
        const ang = Math.atan2(base.y - cy, base.x - cx) + (k % 2 === 0 ? 0.25 : -0.25);
        posById[a.id] = {
          x: Math.max(48, Math.min(width - 48, base.x + Math.cos(ang) * 95)),
          y: Math.max(48, Math.min(height - 48, base.y + Math.sin(ang) * 76))
        };
      } else {
        posById[a.id] = {
          x: Math.min(width - 54, cx + 185 + (k % 2) * 58),
          y: Math.max(48, Math.min(height - 48, cy + (k - (remaining.length - 1) / 2) * 70))
        };
      }
    });

    return posById;
  }

  // Format a readable chain string like "O — H — O" or "O = C = O"
  function formatChainString(atoms, bonds) {
    if (!atoms || atoms.length === 0) return '';
    if (!bonds || bonds.length === 0) {
      return atoms.map((a) => a.symbol).join('   ');
    }
    const symMap = {};
    const adj = {};
    atoms.forEach((a) => {
      symMap[a.id] = a.symbol;
      adj[a.id] = [];
    });
    const orderGlyph = (ord) => (ord === 3 ? '≡' : ord === 2 ? '=' : '—');
    bonds.forEach((b) => {
      if (!b.a || !b.b) return;
      adj[b.a.id].push({ to: b.b.id, order: b.order });
      adj[b.b.id].push({ to: b.a.id, order: b.order });
    });

    // If a linear path covers all atoms, display A — B — C cleanly
    const endpoints = atoms.filter((a) => adj[a.id].length === 1);
    const maxDeg = Math.max(...atoms.map((a) => adj[a.id].length));
    if (endpoints.length === 2 && maxDeg <= 2 && bonds.length === atoms.length - 1) {
      const parts = [];
      const visited = new Set();
      let cur = endpoints[0].id;
      while (cur != null && !visited.has(cur)) {
        visited.add(cur);
        parts.push(symMap[cur]);
        const nextEdge = adj[cur].find((e) => !visited.has(e.to));
        if (nextEdge) {
          parts.push(orderGlyph(nextEdge.order));
          cur = nextEdge.to;
        } else {
          cur = null;
        }
      }
      if (visited.size === atoms.length) return parts.join(' ');
    }

    // Fallback: list each link pair
    const linkTexts = bonds
      .filter((b) => b.a && b.b)
      .map((b) => `${b.a.symbol}${orderGlyph(b.order)}${b.b.symbol}`);
    const unlinked = atoms.filter((a) => adj[a.id].length === 0).map((a) => a.symbol);
    if (unlinked.length > 0) {
      linkTexts.push(`unlinked: ${unlinked.join(', ')}`);
    }
    return linkTexts.join(', ');
  }

  // Check if a custom bond graph matches a known compound's connectivity (ignoring bond order)
  function matchesCompoundTopology(atoms, customBonds, compound) {
    if (!compound || !compound.structure) return false;
    const compBonds = compound.structure.bonds;
    const compNodes = compound.structure.nodes;
    if (customBonds.length !== compBonds.length) return false;

    const atomById = {};
    atoms.forEach((a) => (atomById[a.id] = a));

    const edgeSig = (s1, s2) => (s1 <= s2 ? `${s1}-${s2}` : `${s2}-${s1}`);
    const userEdges = customBonds
      .map((b) => {
        const a = atomById[b.aId];
        const c = atomById[b.bId];
        return a && c ? edgeSig(a.symbol, c.symbol) : '';
      })
      .sort();
    const targetEdges = compBonds
      .map(([i, j]) => edgeSig(compNodes[i].sym, compNodes[j].sym))
      .sort();

    if (userEdges.join('|') !== targetEdges.join('|')) return false;

    // Also verify degree multiset per element symbol (catches e.g. C-O-O vs O-C-O if same edges)
    const userDeg = {};
    atoms.forEach((a) => (userDeg[a.id] = 0));
    customBonds.forEach((b) => {
      if (userDeg[b.aId] != null) userDeg[b.aId]++;
      if (userDeg[b.bId] != null) userDeg[b.bId]++;
    });
    const userDegSig = atoms.map((a) => `${a.symbol}:${userDeg[a.id]}`).sort().join('|');

    const targetDeg = compNodes.map(() => 0);
    compBonds.forEach(([i, j]) => {
      targetDeg[i]++;
      targetDeg[j]++;
    });
    const targetDegSig = compNodes.map((n, idx) => `${n.sym}:${targetDeg[idx]}`).sort().join('|');

    return userDegSig === targetDegSig;
  }

  class SynthesisChamber {
    constructor(containerEl, options) {
      this.container = containerEl;
      this.options = Object.assign(
        {
          width: 640,
          height: 340,
          showLonePairs: true,
          showAngles: true,
          interactive: true,
          quizMode: false,
          enableLinkEditing: true,
          onChange: null,
          onSelectAtom: null
        },
        options || {}
      );
      if (this.options.quizMode) {
        this.options.enableLinkEditing = false;
      }

      this.atoms = [];
      this.nextId = 1;
      this.selectedAtomId = null;
      this.selectedBondIdx = null;
      this.linkModeAtomId = null;
      this.rewireBondState = null; // { bondIdx, keepAtomId, moveAtomId }
      this.hoverReplaceAtomId = null;
      this.hoverSwitchTargetId = null;
      this.dragDropPreview = null; // { symbol, x, y, targetAtomId } while dragging from periodic table
      this.dragConnectTargetId = null; // atomId of magnetic snap target while dragging existing atom
      this.draggingAtom = null;
      this.currentAnalysis = null;
      this.manualDrag = false;
      this.customBonds = null; // null = auto-bond; array of { aId, bId, order, type } = custom links

      this._buildDom();
      this._bindEvents();
      this.render();
    }

    _buildDom() {
      this.container.innerHTML = '';
      this.container.classList.add('chamber-host');

      this.svg = createSvgEl('svg', {
        class: 'chamber-svg',
        viewBox: `0 0 ${this.options.width} ${this.options.height}`,
        preserveAspectRatio: 'xMidYMid meet'
      });

      const defs = createSvgEl('defs');
      defs.innerHTML = `
        <filter id="glow-soft-${this.options.quizMode ? 'q' : 'l'}" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="5" result="blur"/>
          <feMerge>
            <feMergeNode in="blur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
        <radialGradient id="atom-highlight" cx="32%" cy="28%" r="65%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.48"/>
          <stop offset="55%" stop-color="#ffffff" stop-opacity="0.06"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0.28"/>
        </radialGradient>
      `;
      this.svg.appendChild(defs);

      this.bgLayer = createSvgEl('g', { class: 'chamber-bg-layer' });
      this.bondLayer = createSvgEl('g', { class: 'chamber-bond-layer' });
      this.angleLayer = createSvgEl('g', { class: 'chamber-angle-layer' });
      this.atomLayer = createSvgEl('g', { class: 'chamber-atom-layer' });
      this.overlayLayer = createSvgEl('g', { class: 'chamber-overlay-layer' });

      this.svg.appendChild(this.bgLayer);
      this.svg.appendChild(this.angleLayer);
      this.svg.appendChild(this.bondLayer);
      this.svg.appendChild(this.atomLayer);
      this.svg.appendChild(this.overlayLayer);

      this.container.appendChild(this.svg);

      // Empty state overlay
      this.emptyHint = document.createElement('div');
      this.emptyHint.className = 'chamber-empty-state';
      this.emptyHint.innerHTML = this.options.quizMode
        ? `<div class="empty-orbit-icon">⚛</div>
           <div class="empty-title">Drag or click elements from the periodic table below</div>
           <div class="empty-sub">Atoms automatically bond when placed into the chamber</div>`
        : `<div class="empty-orbit-icon">⚛</div>
           <div class="empty-title">Drop or Click Elements Here to Synthesize</div>
           <div class="empty-sub">Drag an element near another atom to <strong>chain them together</strong>, or drag any atom over to a different element to <strong>switch its link</strong>!</div>`;
      this.container.appendChild(this.emptyHint);

      // Top-left interactive mode banner (Link mode / Rewire mode / Custom Links indicator)
      this.modeBanner = document.createElement('div');
      this.modeBanner.className = 'chamber-mode-banner hidden';
      this.container.appendChild(this.modeBanner);

      // Floating atom action toolbar (for selected atom)
      this.atomActionBar = document.createElement('div');
      this.atomActionBar.className = 'atom-action-bar hidden';
      this.atomActionBar.innerHTML = `
        <span class="atom-action-label"></span>
        ${
          this.options.enableLinkEditing
            ? '<button type="button" class="mini-btn" data-act="link" title="Connect or disconnect a link between this atom and another atom">🔗 Link</button>'
            : ''
        }
        <button type="button" class="mini-btn" data-act="swap" title="Click any element on the periodic table to replace this atom">⇄ Swap</button>
        <button type="button" class="mini-btn" data-act="dup" title="Add another atom of this element">+1</button>
        <button type="button" class="mini-btn danger" data-act="remove" title="Remove this atom">✕</button>
      `;
      this.container.appendChild(this.atomActionBar);

      this.atomActionBar.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-act]');
        if (!btn || !this.selectedAtomId) return;
        const act = btn.dataset.act;
        const atom = this.atoms.find((a) => a.id === this.selectedAtomId);
        if (!atom) return;
        if (act === 'remove') {
          this.removeAtom(atom.id);
        } else if (act === 'dup') {
          this.addAtom(atom.symbol);
        } else if (act === 'swap') {
          this.linkModeAtomId = null;
          this.rewireBondState = null;
          this.swapArmed = !this.swapArmed;
          this.render();
          if (this.options.onSelectAtom) {
            this.options.onSelectAtom(atom, this.swapArmed);
          }
        } else if (act === 'link') {
          if (this.atoms.length < 2) {
            this._flashMessage('Add at least 2 atoms to link or unlink them');
            return;
          }
          this.swapArmed = false;
          this.rewireBondState = null;
          this.linkModeAtomId = this.linkModeAtomId === atom.id ? null : atom.id;
          if (this.options.onSelectAtom) this.options.onSelectAtom(atom, false);
          this.render();
        }
      });

      // Floating bond action toolbar (for selected bond line)
      this.bondActionBar = document.createElement('div');
      this.bondActionBar.className = 'atom-action-bar bond-action-bar hidden';
      this.container.appendChild(this.bondActionBar);

      this.bondActionBar.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-bact]');
        if (!btn || this.selectedBondIdx === null) return;
        const bact = btn.dataset.bact;
        if (bact === 'unlink') {
          this.removeBondAt(this.selectedBondIdx);
        } else if (bact === 'order') {
          this.cycleBondOrderAt(this.selectedBondIdx);
        } else if (bact === 'switch-end') {
          const keepId = Number(btn.dataset.keepId);
          const moveId = Number(btn.dataset.moveId);
          const directTargetId = btn.dataset.directTargetId ? Number(btn.dataset.directTargetId) : null;
          if (directTargetId) {
            this.rewireBond(this.selectedBondIdx, keepId, moveId, directTargetId);
          } else {
            this.rewireBondState = { bondIdx: this.selectedBondIdx, keepAtomId: keepId, moveAtomId: moveId };
            this.linkModeAtomId = null;
            this.render();
          }
        }
      });

      // Hover preview on direct switch buttons highlights which atom on the canvas the link will move to
      this.bondActionBar.addEventListener('mouseover', (e) => {
        const btn = e.target.closest('button[data-direct-target-id]');
        const tid = btn ? Number(btn.dataset.directTargetId) : null;
        if (tid !== this.hoverSwitchTargetId) {
          this.hoverSwitchTargetId = tid;
          this.render(true);
        }
      });
      this.bondActionBar.addEventListener('mouseout', () => {
        if (this.hoverSwitchTargetId !== null) {
          this.hoverSwitchTargetId = null;
          this.render(true);
        }
      });
    }

    _ensureCustomBondsFromCurrent() {
      if (this.customBonds !== null) return;
      const cur = (this.currentAnalysis && this.currentAnalysis.bonds) || [];
      this.customBonds = cur
        .filter((b) => b.a && b.b)
        .map((b) => ({
          aId: b.a.id,
          bId: b.b.id,
          order: b.order || 1,
          type: b.type === 'tentative' ? 'covalent' : b.type || 'covalent'
        }));
    }

    toggleLinkBetween(idA, idB) {
      if (idA === idB) return;
      this._ensureCustomBondsFromCurrent();
      const idx = this.customBonds.findIndex(
        (b) => (b.aId === idA && b.bId === idB) || (b.aId === idB && b.bId === idA)
      );
      const atomA = this.atoms.find((a) => a.id === idA);
      const atomB = this.atoms.find((a) => a.id === idB);

      if (idx !== -1) {
        this.customBonds.splice(idx, 1);
        this._flashMessage(`Removed link ${atomA.symbol} — ${atomB.symbol}`);
      } else {
        this.customBonds.push({ aId: idA, bId: idB, order: 1, type: 'covalent' });
        this._flashMessage(`Linked ${atomA.symbol} — ${atomB.symbol}`);
      }
      this.linkModeAtomId = null;
      this.selectedBondIdx = null;
      this.manualDrag = false;
      this.evaluateAndLayout();
    }

    rewireBond(bondIdx, keepAtomId, oldMoveAtomId, newTargetAtomId) {
      if (newTargetAtomId === keepAtomId || newTargetAtomId === oldMoveAtomId) return;
      this._ensureCustomBondsFromCurrent();
      const bond = this.customBonds[bondIdx];
      if (!bond) return;

      // Avoid duplicate bond if keepAtomId is already linked to newTargetAtomId
      const dupIdx = this.customBonds.findIndex(
        (b, i) =>
          i !== bondIdx &&
          ((b.aId === keepAtomId && b.bId === newTargetAtomId) ||
            (b.aId === newTargetAtomId && b.bId === keepAtomId))
      );

      if (dupIdx !== -1) {
        // Already linked there; remove the old bond cleanly
        this.customBonds.splice(bondIdx, 1);
      } else {
        bond.aId = keepAtomId;
        bond.bId = newTargetAtomId;
      }

      const keepAtom = this.atoms.find((a) => a.id === keepAtomId);
      const targetAtom = this.atoms.find((a) => a.id === newTargetAtomId);
      this.rewireBondState = null;
      this.selectedBondIdx = null;
      this.hoverSwitchTargetId = null;
      this.manualDrag = false;
      this.evaluateAndLayout();
      if (keepAtom && targetAtom) {
        this._flashMessage(`Switched link → ${keepAtom.symbol} — ${targetAtom.symbol}`);
      }
    }

    removeBondAt(bondIdx) {
      this._ensureCustomBondsFromCurrent();
      const removed = this.customBonds.splice(bondIdx, 1)[0];
      this.selectedBondIdx = null;
      this.rewireBondState = null;
      this.manualDrag = false;
      this.evaluateAndLayout();
      if (removed) {
        const a = this.atoms.find((x) => x.id === removed.aId);
        const b = this.atoms.find((x) => x.id === removed.bId);
        if (a && b) this._flashMessage(`Removed link ${a.symbol} — ${b.symbol}`);
      }
    }

    cycleBondOrderAt(bondIdx) {
      this._ensureCustomBondsFromCurrent();
      const bond = this.customBonds[bondIdx];
      if (!bond) return;
      bond.order = bond.order === 1 ? 2 : bond.order === 2 ? 3 : 1;
      if (bond.type === 'tentative') bond.type = 'covalent';
      const label = bond.order === 3 ? 'Triple (≡)' : bond.order === 2 ? 'Double (=)' : 'Single (—)';
      this.evaluateAndLayout();
      this._flashMessage(`Bond order: ${label}`);
    }

    resetAutoBond() {
      this.customBonds = null;
      this.selectedBondIdx = null;
      this.linkModeAtomId = null;
      this.rewireBondState = null;
      this.manualDrag = false;
      this.evaluateAndLayout();
      this._flashMessage('Restored automatic bonding');
    }

    isCustomBonded() {
      return this.customBonds !== null;
    }

    _clientToSvg(clientX, clientY) {
      const ctm = this.svg.getScreenCTM && this.svg.getScreenCTM();
      if (ctm) {
        const pt = this.svg.createSVGPoint();
        pt.x = clientX;
        pt.y = clientY;
        const svgPt = pt.matrixTransform(ctm.inverse());
        return { x: svgPt.x, y: svgPt.y };
      }
      const rect = this.svg.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * this.options.width;
      const y = ((clientY - rect.top) / rect.height) * this.options.height;
      return { x, y };
    }

    _findAtomAt(x, y, radius) {
      const r = radius || 38;
      let best = null;
      let bestDist = r;
      this.atoms.forEach((a) => {
        const d = Math.hypot(a.x - x, a.y - y);
        if (d < bestDist) {
          bestDist = d;
          best = a;
        }
      });
      return best;
    }

    _findBondIndexAt(x, y, maxDist) {
      const limit = maxDist || 14;
      const bonds = (this.currentAnalysis && this.currentAnalysis.bonds) || [];
      let bestIdx = null;
      let bestD = limit;

      bonds.forEach((b, idx) => {
        if (!b.a || !b.b) return;
        const ax = b.a.x;
        const ay = b.a.y;
        const bx = b.b.x;
        const by = b.b.y;
        const dx = bx - ax;
        const dy = by - ay;
        const lenSq = dx * dx + dy * dy;
        if (lenSq < 1) return;
        let t = ((x - ax) * dx + (y - ay) * dy) / lenSq;
        t = Math.max(0.12, Math.min(0.88, t));
        const px = ax + t * dx;
        const py = ay + t * dy;
        const d = Math.hypot(x - px, y - py);
        if (d < bestD) {
          bestD = d;
          bestIdx = idx;
        }
      });
      return bestIdx;
    }

    _findNearestAtom(x, y, maxDist, excludeIds) {
      const excluded = new Set(excludeIds || []);
      let best = null;
      let bestDist = maxDist;
      this.atoms.forEach((a) => {
        if (excluded.has(a.id)) return;
        const d = Math.hypot(a.x - x, a.y - y);
        if (d < bestDist) {
          bestDist = d;
          best = a;
        }
      });
      return best;
    }

    _areLinked(idA, idB) {
      const bonds = (this.currentAnalysis && this.currentAnalysis.bonds) || [];
      return bonds.some(
        (b) => b.a && b.b && ((b.a.id === idA && b.b.id === idB) || (b.a.id === idB && b.b.id === idA))
      );
    }

    _rechainAtomToTarget(draggedId, targetId) {
      if (draggedId === targetId) return;
      this._ensureCustomBondsFromCurrent();

      const draggedAtom = this.atoms.find((a) => a.id === draggedId);
      const targetAtom = this.atoms.find((a) => a.id === targetId);
      if (!draggedAtom || !targetAtom) return;

      // Already linked? Nothing to change
      const alreadyIdx = this.customBonds.findIndex(
        (b) =>
          (b.aId === draggedId && b.bId === targetId) ||
          (b.aId === targetId && b.bId === draggedId)
      );
      if (alreadyIdx !== -1) return;

      const attachedIndices = [];
      this.customBonds.forEach((b, i) => {
        if (b.aId === draggedId || b.bId === draggedId) attachedIndices.push(i);
      });

      if (attachedIndices.length === 1) {
        // Leaf atom: switch its single link directly onto targetAtom!
        const bond = this.customBonds[attachedIndices[0]];
        bond.aId = draggedId;
        bond.bId = targetId;
        bond.order = 1;
        bond.type = 'covalent';
        this._flashMessage(`Switched ${draggedAtom.symbol} link → ${targetAtom.symbol}`);
      } else if (attachedIndices.length === 0) {
        // Detached atom: connect it to targetAtom!
        this.customBonds.push({ aId: draggedId, bId: targetId, order: 1, type: 'covalent' });
        this._flashMessage(`Chained ${draggedAtom.symbol} — ${targetAtom.symbol}`);
      } else {
        // Hub atom with 2+ bonds dragged onto an unlinked atom: add link to targetAtom
        this.customBonds.push({ aId: draggedId, bId: targetId, order: 1, type: 'covalent' });
        this._flashMessage(`Chained ${draggedAtom.symbol} — ${targetAtom.symbol}`);
      }

      // If the resulting chain matches a known compound's topology, seamlessly promote to it!
      const comp = this.getComposition();
      const matched = window.ChemLab.COMPOUND_BY_KEY[window.ChemLab.makeFormulaKey(comp)];
      if (matched && matchesCompoundTopology(this.atoms, this.customBonds, matched)) {
        this.customBonds = null;
      }

      this.selectedBondIdx = null;
      this.linkModeAtomId = null;
      this.rewireBondState = null;
      this.manualDrag = false;
      this.evaluateAndLayout();
    }

    _bindEvents() {
      // Cancel Link/Rewire mode with Escape
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && (this.linkModeAtomId || this.rewireBondState || this.selectedBondIdx !== null)) {
          this.linkModeAtomId = null;
          this.rewireBondState = null;
          this.selectedBondIdx = null;
          this.render();
        }
      });

      // HTML5 Drag & Drop from Periodic Table (with live magnetic proximity chaining preview!)
      this.container.addEventListener('dragover', (e) => {
        if (!this.options.interactive) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        this.container.classList.add('drag-active');

        const pt = this._clientToSvg(e.clientX, e.clientY);
        const sym = window.ChemLab.draggingSymbol;

        // Dead-center drop (<22px) on a DIFFERENT element triggers Swap; otherwise magnetic proximity chains to nearest atom!
        const centerHit = this._findAtomAt(pt.x, pt.y, 22);
        const isSwap = Boolean(centerHit && sym && centerHit.symbol !== sym);

        if (isSwap) {
          this.hoverReplaceAtomId = centerHit.id;
          this.dragDropPreview = null;
        } else {
          this.hoverReplaceAtomId = null;
          const chainTarget =
            this.options.enableLinkEditing && this.atoms.length > 0
              ? this._findNearestAtom(pt.x, pt.y, 175)
              : null;
          this.dragDropPreview = sym
            ? {
                symbol: sym,
                x: Math.max(36, Math.min(this.options.width - 36, pt.x)),
                y: Math.max(36, Math.min(this.options.height - 36, pt.y)),
                targetAtomId: chainTarget ? chainTarget.id : null
              }
            : null;
        }
        this.render(true);
      });

      this.container.addEventListener('dragleave', (e) => {
        if (!this.container.contains(e.relatedTarget)) {
          this.container.classList.remove('drag-active');
          if (this.hoverReplaceAtomId !== null || this.dragDropPreview !== null) {
            this.hoverReplaceAtomId = null;
            this.dragDropPreview = null;
            this.render(true);
          }
        }
      });

      this.container.addEventListener('drop', (e) => {
        if (!this.options.interactive) return;
        e.preventDefault();
        this.container.classList.remove('drag-active');
        const symbol = e.dataTransfer.getData('text/plain') || window.ChemLab.draggingSymbol;
        const pt = this._clientToSvg(e.clientX, e.clientY);

        const centerHit = this._findAtomAt(pt.x, pt.y, 22);
        const isSwap = Boolean(centerHit && symbol && centerHit.symbol !== symbol);
        const chainTarget =
          !isSwap && this.options.enableLinkEditing && this.atoms.length > 0
            ? this._findNearestAtom(pt.x, pt.y, 175)
            : null;

        this.hoverReplaceAtomId = null;
        this.dragDropPreview = null;

        if (!symbol || !window.ChemLab.ELEMENT_BY_SYMBOL[symbol]) return;

        if (isSwap) {
          this.replaceAtom(centerHit.id, symbol);
        } else if (chainTarget) {
          this.addAtomChainedTo(symbol, chainTarget.id, pt.x, pt.y);
        } else {
          this.addAtom(symbol, pt.x, pt.y);
        }
      });

      // Pointer interactions for selecting atoms, clicking bond lines, linking, rewiring, and drag-to-rechain
      this.svg.addEventListener('pointerdown', (e) => {
        if (!this.options.interactive) return;
        const pt = this._clientToSvg(e.clientX, e.clientY);
        const hit = this._findAtomAt(pt.x, pt.y, 34);

        if (hit) {
          e.preventDefault();
          if (this.rewireBondState) {
            const { bondIdx, keepAtomId, moveAtomId } = this.rewireBondState;
            if (hit.id !== keepAtomId && hit.id !== moveAtomId) {
              this.rewireBond(bondIdx, keepAtomId, moveAtomId, hit.id);
              return;
            }
            this.rewireBondState = null;
          }

          if (this.linkModeAtomId && hit.id !== this.linkModeAtomId) {
            this.toggleLinkBetween(this.linkModeAtomId, hit.id);
            return;
          }

          this.selectedAtomId = hit.id;
          this.selectedBondIdx = null;
          this.swapArmed = false;
          this.dragConnectTargetId = null;
          this.draggingAtom = {
            id: hit.id,
            offsetX: hit.x - pt.x,
            offsetY: hit.y - pt.y,
            moved: false
          };
          this.svg.setPointerCapture(e.pointerId);
          this.render();
          if (this.options.onSelectAtom) this.options.onSelectAtom(hit, false);
          return;
        }

        // Check if user clicked on a bond line
        if (this.options.enableLinkEditing) {
          const bondHit = this._findBondIndexAt(pt.x, pt.y, 15);
          if (bondHit !== null) {
            e.preventDefault();
            this.selectedAtomId = null;
            this.swapArmed = false;
            this.linkModeAtomId = null;
            this.rewireBondState = null;
            this.selectedBondIdx = bondHit;
            if (this.options.onSelectAtom) this.options.onSelectAtom(null, false);
            this.render();
            return;
          }
        }

        this.deselect();
      });

      this.svg.addEventListener('pointermove', (e) => {
        if (!this.draggingAtom) return;
        const pt = this._clientToSvg(e.clientX, e.clientY);
        const atom = this.atoms.find((a) => a.id === this.draggingAtom.id);
        if (!atom) return;
        const nx = Math.max(42, Math.min(this.options.width - 42, pt.x + this.draggingAtom.offsetX));
        const ny = Math.max(42, Math.min(this.options.height - 42, pt.y + this.draggingAtom.offsetY));
        if (Math.hypot(nx - atom.x, ny - atom.y) > 3) {
          this.draggingAtom.moved = true;
          this.manualDrag = true;
        }
        atom.x = nx;
        atom.y = ny;

        // Magnetic re-chain detection: find nearest UNLINKED atom within 115px!
        if (this.options.enableLinkEditing && this.draggingAtom.moved && this.atoms.length >= 2) {
          let bestTarget = null;
          let bestDist = 115;
          this.atoms.forEach((other) => {
            if (other.id === atom.id) return;
            if (this._areLinked(atom.id, other.id)) return;
            const d = Math.hypot(other.x - atom.x, other.y - atom.y);
            if (d < bestDist) {
              bestDist = d;
              bestTarget = other;
            }
          });
          this.dragConnectTargetId = bestTarget ? bestTarget.id : null;
        } else {
          this.dragConnectTargetId = null;
        }

        this.render(true);
      });

      this.svg.addEventListener('pointerup', () => {
        if (this.draggingAtom && this.dragConnectTargetId !== null) {
          const draggedId = this.draggingAtom.id;
          const targetId = this.dragConnectTargetId;
          this.draggingAtom = null;
          this.dragConnectTargetId = null;
          this._rechainAtomToTarget(draggedId, targetId);
          return;
        }
        this.draggingAtom = null;
        this.dragConnectTargetId = null;
        this.render(true);
      });

      // Double click or right-click an atom to remove it quickly
      this.svg.addEventListener('dblclick', (e) => {
        if (!this.options.interactive) return;
        const pt = this._clientToSvg(e.clientX, e.clientY);
        const hit = this._findAtomAt(pt.x, pt.y, 34);
        if (hit) this.removeAtom(hit.id);
      });

      this.svg.addEventListener('contextmenu', (e) => {
        if (!this.options.interactive) return;
        const pt = this._clientToSvg(e.clientX, e.clientY);
        const hit = this._findAtomAt(pt.x, pt.y, 34);
        if (hit) {
          e.preventDefault();
          this.removeAtom(hit.id);
        }
      });
    }

    deselect() {
      const hadAny =
        this.selectedAtomId !== null ||
        this.selectedBondIdx !== null ||
        this.linkModeAtomId !== null ||
        this.rewireBondState !== null ||
        this.swapArmed;
      if (hadAny) {
        this.selectedAtomId = null;
        this.selectedBondIdx = null;
        this.linkModeAtomId = null;
        this.rewireBondState = null;
        this.swapArmed = false;
        this.render();
        if (this.options.onSelectAtom) this.options.onSelectAtom(null, false);
      }
    }

    addAtomChainedTo(symbol, targetAtomId, x, y) {
      if (!window.ChemLab.ELEMENT_BY_SYMBOL[symbol]) return false;
      if (this.atoms.length >= MAX_ATOMS) {
        this._flashMessage(`Chamber holds up to ${MAX_ATOMS} atoms at once`);
        return false;
      }

      const targetAtom = this.atoms.find((a) => a.id === targetAtomId);
      if (!targetAtom) return this.addAtom(symbol, x, y);

      // Snapshot existing links into customBonds BEFORE adding the new atom, then link newAtom -> targetAtom
      if (this.atoms.length >= 2) {
        this._ensureCustomBondsFromCurrent();
      } else {
        this.customBonds = [];
      }

      const atom = {
        id: this.nextId++,
        symbol,
        x: x != null ? x : targetAtom.x + 90,
        y: y != null ? y : targetAtom.y,
        charge: null,
        lonePairs: 0,
        delta: null,
        justAdded: true
      };
      this.atoms.push(atom);
      this.customBonds.push({ aId: targetAtom.id, bId: atom.id, order: 1, type: 'covalent' });

      // If this explicit chain matches a real compound's topology (e.g. dropping H near O in H-O -> H2O!),
      // promote cleanly to that compound's standard geometry & full bond order!
      const comp = this.getComposition();
      const matched = window.ChemLab.COMPOUND_BY_KEY[window.ChemLab.makeFormulaKey(comp)];
      if (matched && matchesCompoundTopology(this.atoms, this.customBonds, matched)) {
        this.customBonds = null;
      }

      this.selectedAtomId = atom.id;
      this.selectedBondIdx = null;
      this.linkModeAtomId = null;
      this.rewireBondState = null;
      this.manualDrag = false;
      this.evaluateAndLayout();
      this._flashMessage(`Chained ${atom.symbol} — ${targetAtom.symbol}`);
      return true;
    }

    addAtom(symbol, x, y) {
      if (!window.ChemLab.ELEMENT_BY_SYMBOL[symbol]) return false;
      if (this.atoms.length >= MAX_ATOMS) {
        this._flashMessage(`Chamber holds up to ${MAX_ATOMS} atoms at once`);
        return false;
      }

      if (this.swapArmed && this.selectedAtomId) {
        this.replaceAtom(this.selectedAtomId, symbol);
        this.swapArmed = false;
        return true;
      }

      const cx = this.options.width / 2;
      const cy = this.options.height / 2;
      const atom = {
        id: this.nextId++,
        symbol,
        x: x != null ? x : cx + (Math.random() - 0.5) * 80,
        y: y != null ? y : cy + (Math.random() - 0.5) * 60,
        charge: null,
        lonePairs: 0,
        delta: null,
        justAdded: true
      };

      // If user is in custom links mode and adds another atom, connect it cleanly to the selected atom (or last atom)
      if (this.customBonds !== null && this.atoms.length > 0) {
        const anchorId = this.selectedAtomId || this.atoms[this.atoms.length - 1].id;
        this.customBonds.push({ aId: anchorId, bId: atom.id, order: 1, type: 'covalent' });
      }

      this.atoms.push(atom);
      this.selectedBondIdx = null;
      this.linkModeAtomId = null;
      this.rewireBondState = null;
      this.manualDrag = false;
      this.evaluateAndLayout();
      return true;
    }

    replaceAtom(atomId, newSymbol) {
      const atom = this.atoms.find((a) => a.id === atomId);
      if (!atom || !window.ChemLab.ELEMENT_BY_SYMBOL[newSymbol]) return;
      const oldSym = atom.symbol;
      atom.symbol = newSymbol;
      atom.justAdded = true;
      this.swapArmed = false;
      this.linkModeAtomId = null;
      this.rewireBondState = null;
      this.selectedBondIdx = null;
      this.manualDrag = false;

      // If custom links match a real compound's topology after the swap (e.g. O-H-O -> O-C-O = CO2!),
      // smoothly promote to that compound's standard auto-bond structure!
      if (this.customBonds !== null) {
        const comp = this.getComposition();
        const matched = window.ChemLab.COMPOUND_BY_KEY[window.ChemLab.makeFormulaKey(comp)];
        if (matched && matchesCompoundTopology(this.atoms, this.customBonds, matched)) {
          this.customBonds = null;
        }
      }

      this.evaluateAndLayout();
      if (oldSym !== newSymbol) {
        this._flashMessage(`Swapped ${oldSym} → ${newSymbol}`);
      }
      if (this.options.onSelectAtom) this.options.onSelectAtom(atom, false);
    }

    removeAtom(atomId) {
      const idx = this.atoms.findIndex((a) => a.id === atomId);
      if (idx === -1) return;
      this.atoms.splice(idx, 1);

      if (this.customBonds !== null) {
        this.customBonds = this.customBonds.filter((b) => b.aId !== atomId && b.bId !== atomId);
        if (this.atoms.length <= 1) this.customBonds = null;
      }

      if (this.selectedAtomId === atomId) {
        this.selectedAtomId = null;
        this.swapArmed = false;
        if (this.options.onSelectAtom) this.options.onSelectAtom(null, false);
      }
      if (this.linkModeAtomId === atomId) this.linkModeAtomId = null;
      this.selectedBondIdx = null;
      this.rewireBondState = null;
      this.manualDrag = false;
      this.evaluateAndLayout();
    }

    clear() {
      this.atoms = [];
      this.customBonds = null;
      this.selectedAtomId = null;
      this.selectedBondIdx = null;
      this.linkModeAtomId = null;
      this.rewireBondState = null;
      this.swapArmed = false;
      this.manualDrag = false;
      this.evaluateAndLayout();
      if (this.options.onSelectAtom) this.options.onSelectAtom(null, false);
    }

    loadComposition(composition) {
      this.atoms = [];
      this.customBonds = null;
      this.selectedAtomId = null;
      this.selectedBondIdx = null;
      this.linkModeAtomId = null;
      this.rewireBondState = null;
      this.swapArmed = false;
      this.manualDrag = false;
      Object.entries(composition).forEach(([sym, count]) => {
        for (let i = 0; i < count; i++) {
          this.atoms.push({
            id: this.nextId++,
            symbol: sym,
            x: this.options.width / 2,
            y: this.options.height / 2,
            charge: null,
            lonePairs: 0,
            delta: null,
            justAdded: true
          });
        }
      });
      this.evaluateAndLayout();
    }

    setOption(key, val) {
      this.options[key] = val;
      this.render();
    }

    getComposition() {
      const comp = {};
      this.atoms.forEach((a) => {
        comp[a.symbol] = (comp[a.symbol] || 0) + 1;
      });
      return comp;
    }

    _flashMessage(text) {
      const existing = this.container.querySelector('.chamber-toast');
      if (existing) existing.remove();
      const toast = document.createElement('div');
      toast.className = 'chamber-toast';
      toast.textContent = text;
      this.container.appendChild(toast);
      setTimeout(() => toast.classList.add('show'), 10);
      setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 260);
      }, 1900);
    }

    evaluateAndLayout() {
      const composition = this.getComposition();
      const key = window.ChemLab.makeFormulaKey(composition);
      const matched = window.ChemLab.COMPOUND_BY_KEY[key] || null;
      const w = this.options.width;
      const h = this.options.height;
      const cx = w / 2;
      const cy = h / 2;
      const scaleX = Math.min(w * 0.22, 132);
      const scaleY = Math.min(h * 0.34, 96);

      this.atoms.forEach((a) => {
        a.charge = null;
        a.lonePairs = 0;
        a.delta = null;
      });

      let bonds = [];
      let angleArc = null;
      let status = 'empty';
      let reason = '';
      let suggestions = [];
      let isCustom = this.customBonds !== null && this.atoms.length >= 2;
      let chainString = '';

      if (this.atoms.length === 0) {
        status = 'empty';
        this.customBonds = null;
        isCustom = false;
      } else if (this.atoms.length === 1) {
        status = 'single';
        this.customBonds = null;
        isCustom = false;
        if (!this.manualDrag) {
          this.atoms[0].x = cx;
          this.atoms[0].y = cy;
        }
        suggestions = findSuggestions(composition);
      } else if (isCustom) {
        // User has customized the bond links!
        const atomById = {};
        this.atoms.forEach((a) => (atomById[a.id] = a));
        bonds = this.customBonds
          .filter((b) => atomById[b.aId] && atomById[b.bId])
          .map((b) => ({
            a: atomById[b.aId],
            b: atomById[b.bId],
            order: b.order || 1,
            type: b.type || 'covalent'
          }));

        if (!this.manualDrag) {
          const posById = computeCustomGraphLayout(this.atoms, this.customBonds, w, h);
          this.atoms.forEach((a) => {
            if (posById[a.id]) {
              a.x = posById[a.id].x;
              a.y = posById[a.id].y;
            }
          });
        }

        chainString = formatChainString(this.atoms, bonds);

        if (matched && matchesCompoundTopology(this.atoms, this.customBonds, matched)) {
          status = 'compound';
        } else if (matched) {
          status = 'custom-chain';
          reason = `Your custom link chain is ${chainString}. In nature, ${matched.name} (${matched.formula}) connects in a different bonding pattern — click “Restore Auto-Bond” to snap to its standard structure, or keep experimenting!`;
          suggestions = findSuggestions(composition);
        } else {
          status = 'custom-chain';
          reason = `Custom link arrangement (${chainString}) for ${formatSubscriptFormula(composition)}. Click any bond to switch which atoms connect, swap an atom’s element, or restore Auto-Bond.`;
          suggestions = findSuggestions(composition);
        }
      } else if (matched) {
        status = 'compound';
        const pool = this.atoms.slice();
        const orderedAtoms = [];
        matched.structure.nodes.forEach((node) => {
          const idx = pool.findIndex((a) => a.symbol === node.sym);
          if (idx !== -1) {
            const atom = pool.splice(idx, 1)[0];
            if (!this.manualDrag) {
              atom.x = cx + node.x * scaleX;
              atom.y = cy + node.y * scaleY;
            }
            atom.charge = node.charge || null;
            atom.lonePairs = node.lonePairs || 0;
            atom.delta = node.delta || null;
            orderedAtoms.push(atom);
          }
        });
        this.atoms = orderedAtoms;
        bonds = matched.structure.bonds.map(([i, j, order, type]) => ({
          a: orderedAtoms[i],
          b: orderedAtoms[j],
          order,
          type
        }));
        if (matched.structure.angleArc) {
          const arc = matched.structure.angleArc;
          angleArc = {
            center: orderedAtoms[arc.center],
            a: orderedAtoms[arc.a],
            b: orderedAtoms[arc.b],
            label: arc.label
          };
        }
        chainString = formatChainString(this.atoms, bonds);
      } else {
        const hasNoble = this.atoms.some((a) => {
          const el = window.ChemLab.ELEMENT_BY_SYMBOL[a.symbol];
          return el && el.category === 'noble-gas';
        });
        const allMetals = this.atoms.every((a) => {
          const el = window.ChemLab.ELEMENT_BY_SYMBOL[a.symbol];
          return el && isMetalCategory(el.category);
        });

        if (hasNoble) {
          status = 'noble-blocked';
          const nobleAtom = this.atoms.find(
            (a) => window.ChemLab.ELEMENT_BY_SYMBOL[a.symbol].category === 'noble-gas'
          );
          const nobleEl = window.ChemLab.ELEMENT_BY_SYMBOL[nobleAtom.symbol];
          reason = `${nobleEl.name} (${nobleEl.symbol}) is a Noble Gas with a completely full outer valence shell (${nobleEl.valence} valence e⁻), so it resists forming chemical bonds!`;
        } else if (allMetals) {
          status = 'metallic-mix';
          reason =
            'Combining metals creates a metallic mixture / alloy where outer electrons float in a delocalized sea rather than forming discrete covalent molecules. Try Cu + Zn to form Brass!';
        } else {
          status = 'unmatched';
          reason = `No stable everyday compound matches ${formatSubscriptFormula(composition)} yet — try clicking any bond to switch which elements link together, or swap an atom!`;
        }

        const fallback = computeFallbackLayout(this.atoms, w, h);
        if (!this.manualDrag) {
          this.atoms.forEach((a, i) => {
            if (fallback.positions[i]) {
              a.x = fallback.positions[i].x;
              a.y = fallback.positions[i].y;
            }
          });
        }
        bonds = fallback.bonds.map(([i, j, order, type]) => ({
          a: this.atoms[i],
          b: this.atoms[j],
          order,
          type: allMetals ? 'metallic' : type
        }));
        chainString = formatChainString(this.atoms, bonds);
        suggestions = findSuggestions(composition);
      }

      this.currentAnalysis = {
        status,
        composition,
        formula: formatSubscriptFormula(composition),
        compound: matched,
        bonds,
        angleArc,
        reason,
        suggestions,
        isCustom,
        chainString
      };

      this.render();

      if (this.options.onChange) {
        this.options.onChange(this.currentAnalysis);
      }
    }

    _updateBondActionBar(analysis) {
      if (
        !this.options.interactive ||
        !this.options.enableLinkEditing ||
        this.selectedBondIdx === null ||
        !analysis.bonds[this.selectedBondIdx]
      ) {
        this.bondActionBar.classList.add('hidden');
        return;
      }

      const bond = analysis.bonds[this.selectedBondIdx];
      const a = bond.a;
      const b = bond.b;
      const orderName = bond.order === 3 ? '≡ Triple' : bond.order === 2 ? '= Double' : '— Single';
      const others = this.atoms.filter((x) => x.id !== a.id && x.id !== b.id);

      let switchBtnsHtml = '';
      if (others.length === 1) {
        // 3-atom chamber: offer instant 1-click switch for each endpoint!
        const target = others[0];
        // Check if switching a's end to target (new link: target—b) is distinct from existing bonds
        const labelMoveA =
          a.symbol === b.symbol
            ? `⇄ Switch link → ${target.symbol}`
            : `⇄ Move ${a.symbol} → ${target.symbol}`;
        const labelMoveB =
          a.symbol === b.symbol
            ? null
            : `⇄ Move ${b.symbol} → ${target.symbol}`;

        switchBtnsHtml += `<button type="button" class="mini-btn switch-btn" data-bact="switch-end" data-keep-id="${b.id}" data-move-id="${a.id}" data-direct-target-id="${target.id}" title="Switch this link to connect ${b.symbol} with ${target.symbol}">${labelMoveA}</button>`;
        if (labelMoveB) {
          switchBtnsHtml += `<button type="button" class="mini-btn switch-btn" data-bact="switch-end" data-keep-id="${a.id}" data-move-id="${b.id}" data-direct-target-id="${target.id}" title="Switch this link to connect ${a.symbol} with ${target.symbol}">${labelMoveB}</button>`;
        }
      } else if (others.length >= 2) {
        // 4+ atoms: enter rewire target-pick mode for either endpoint
        const activeA =
          this.rewireBondState && this.rewireBondState.moveAtomId === a.id ? ' active' : '';
        const activeB =
          this.rewireBondState && this.rewireBondState.moveAtomId === b.id ? ' active' : '';
        switchBtnsHtml += `<button type="button" class="mini-btn switch-btn${activeA}" data-bact="switch-end" data-keep-id="${b.id}" data-move-id="${a.id}" title="Pick a different atom to link to ${b.symbol}">⇄ Reattach ${a.symbol} end</button>`;
        switchBtnsHtml += `<button type="button" class="mini-btn switch-btn${activeB}" data-bact="switch-end" data-keep-id="${a.id}" data-move-id="${b.id}" title="Pick a different atom to link to ${a.symbol}">⇄ Reattach ${b.symbol} end</button>`;
      }

      this.bondActionBar.innerHTML = `
        <span class="atom-action-label">Link: ${a.symbol} — ${b.symbol}</span>
        ${switchBtnsHtml}
        <button type="button" class="mini-btn" data-bact="order" title="Cycle single, double, or triple bond">${orderName}</button>
        <button type="button" class="mini-btn danger" data-bact="unlink" title="Remove this link">✕ Unlink</button>
      `;
      this.bondActionBar.classList.remove('hidden');
    }

    _updateModeBanner(analysis) {
      if (this.linkModeAtomId) {
        const src = this.atoms.find((a) => a.id === this.linkModeAtomId);
        this.modeBanner.innerHTML = `🔗 <strong>Link Mode:</strong> Click another atom to connect or disconnect a link with <strong>${src ? src.symbol : ''}</strong>`;
        this.modeBanner.className = 'chamber-mode-banner active-prompt';
        return;
      }
      if (this.rewireBondState) {
        const keep = this.atoms.find((a) => a.id === this.rewireBondState.keepAtomId);
        this.modeBanner.innerHTML = `⇄ <strong>Switch Link:</strong> Click the atom you want <strong>${keep ? keep.symbol : ''}</strong> to link to instead`;
        this.modeBanner.className = 'chamber-mode-banner active-prompt';
        return;
      }
      if (analysis.isCustom) {
        this.modeBanner.innerHTML = `✦ Custom Links: <strong>${analysis.chainString}</strong>`;
        this.modeBanner.className = 'chamber-mode-banner custom-tag';
        return;
      }
      this.modeBanner.className = 'chamber-mode-banner hidden';
    }

    render(skipActionBarRecalc) {
      const analysis = this.currentAnalysis || {
        status: 'empty',
        bonds: [],
        angleArc: null,
        compound: null,
        isCustom: false,
        chainString: ''
      };

      this.emptyHint.classList.toggle('hidden', this.atoms.length > 0);
      this.bondLayer.innerHTML = '';
      this.angleLayer.innerHTML = '';
      this.atomLayer.innerHTML = '';
      this.overlayLayer.innerHTML = '';
      this.bgLayer.innerHTML = '';

      if (analysis.status === 'compound') {
        const ring = createSvgEl('circle', {
          cx: this.options.width / 2,
          cy: this.options.height / 2,
          r: Math.min(this.options.width, this.options.height) * 0.41,
          class: 'compound-halo'
        });
        this.bgLayer.appendChild(ring);
      }

      // Bond Angle Arc
      if (
        this.options.showAngles &&
        analysis.angleArc &&
        analysis.angleArc.center &&
        analysis.angleArc.a &&
        analysis.angleArc.b
      ) {
        const { center, a, b, label } = analysis.angleArc;
        const angA = Math.atan2(a.y - center.y, a.x - center.x);
        const angB = Math.atan2(b.y - center.y, b.x - center.x);
        let diff = angB - angA;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;

        const r = 44;
        const x1 = center.x + Math.cos(angA) * r;
        const y1 = center.y + Math.sin(angA) * r;
        const x2 = center.x + Math.cos(angB) * r;
        const y2 = center.y + Math.sin(angB) * r;
        const sweep = diff >= 0 ? 1 : 0;

        const path = createSvgEl('path', {
          d: `M ${x1} ${y1} A ${r} ${r} 0 0 ${sweep} ${x2} ${y2}`,
          class: 'bond-angle-arc'
        });
        this.angleLayer.appendChild(path);

        const midAng = angA + diff / 2;
        const tx = center.x + Math.cos(midAng) * (r + 16);
        const ty = center.y + Math.sin(midAng) * (r + 16);
        const txt = createSvgEl('text', {
          x: tx,
          y: ty + 4,
          class: 'bond-angle-label'
        });
        txt.textContent = label;
        this.angleLayer.appendChild(txt);
      }

      // Draw Bonds (with clickable wide hit targets in Lab mode!)
      const draggedId = this.draggingAtom && this.draggingAtom.moved ? this.draggingAtom.id : null;
      const draggedBondCount = draggedId
        ? analysis.bonds.filter((b) => b.a && b.b && (b.a.id === draggedId || b.b.id === draggedId)).length
        : 0;

      analysis.bonds.forEach((bond, bondIdx) => {
        if (!bond.a || !bond.b) return;
        const isSelected = bondIdx === this.selectedBondIdx;
        const isSwitchingOut =
          draggedId !== null &&
          this.dragConnectTargetId !== null &&
          draggedBondCount === 1 &&
          (bond.a.id === draggedId || bond.b.id === draggedId);
        const dx = bond.b.x - bond.a.x;
        const dy = bond.b.y - bond.a.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;

        const gBond = createSvgEl('g', {
          class: `bond-group ${this.options.enableLinkEditing ? 'bond-clickable' : ''} ${
            isSelected ? 'bond-selected' : ''
          } ${isSwitchingOut ? 'bond-switching-out' : ''}`
        });

        if (this.options.enableLinkEditing) {
          const hitLine = createSvgEl('line', {
            x1: bond.a.x,
            y1: bond.a.y,
            x2: bond.b.x,
            y2: bond.b.y,
            class: 'bond-hit-target'
          });
          gBond.appendChild(hitLine);
        }

        const offsets =
          bond.order === 3 ? [-9, 0, 9] : bond.order === 2 ? [-5.5, 5.5] : [0];

        offsets.forEach((off) => {
          const line = createSvgEl('line', {
            x1: bond.a.x + nx * off,
            y1: bond.a.y + ny * off,
            x2: bond.b.x + nx * off,
            y2: bond.b.y + ny * off,
            class: `bond-line bond-${bond.type}${isSelected ? ' selected-stroke' : ''}`
          });
          gBond.appendChild(line);
        });

        if (bond.type === 'ionic') {
          const mx = (bond.a.x + bond.b.x) / 2;
          const my = (bond.a.y + bond.b.y) / 2 - 14;
          const lbl = createSvgEl('text', {
            x: mx,
            y: my,
            class: 'bond-type-tag'
          });
          lbl.textContent =
            len < 135
              ? bond.order === 2
                ? '2e⁻ →'
                : 'e⁻ →'
              : bond.order === 2
              ? '2e⁻ transfer →'
              : 'e⁻ transfer →';
          gBond.appendChild(lbl);
        }

        this.bondLayer.appendChild(gBond);
      });

      // Draw Atoms
      this.atoms.forEach((atom) => {
        const el = window.ChemLab.ELEMENT_BY_SYMBOL[atom.symbol];
        const radius = atom.symbol === 'H' ? 24 : 30;

        const isLinkTarget =
          this.linkModeAtomId !== null && atom.id !== this.linkModeAtomId;
        const isRewireTarget =
          this.rewireBondState !== null &&
          atom.id !== this.rewireBondState.keepAtomId &&
          atom.id !== this.rewireBondState.moveAtomId;
        const isAlreadyLinkedToSource =
          isLinkTarget &&
          analysis.bonds.some(
            (b) =>
              (b.a.id === this.linkModeAtomId && b.b.id === atom.id) ||
              (b.b.id === this.linkModeAtomId && b.a.id === atom.id)
          );
        const isHoverSwitchTarget = this.hoverSwitchTargetId === atom.id;
        const isMagneticDropTarget =
          this.dragDropPreview !== null && this.dragDropPreview.targetAtomId === atom.id;
        const isMagneticConnectTarget = this.dragConnectTargetId === atom.id;
        const isBeingDragged = this.draggingAtom !== null && this.draggingAtom.id === atom.id;

        const g = createSvgEl('g', {
          class: `atom-node ${atom.id === this.selectedAtomId ? 'selected' : ''} ${
            atom.id === this.hoverReplaceAtomId ? 'replace-hover' : ''
          } ${isLinkTarget || isRewireTarget ? 'link-candidate' : ''} ${
            isBeingDragged ? 'is-dragging' : ''
          } ${atom.justAdded ? 'atom-pop' : ''}`,
          transform: `translate(${atom.x}, ${atom.y})`
        });
        atom.justAdded = false;

        if (
          atom.id === this.selectedAtomId ||
          atom.id === this.hoverReplaceAtomId ||
          isLinkTarget ||
          isRewireTarget ||
          isHoverSwitchTarget ||
          isMagneticDropTarget ||
          isMagneticConnectTarget
        ) {
          const ringClass =
            atom.id === this.hoverReplaceAtomId || isHoverSwitchTarget
              ? 'replace-ring'
              : isMagneticDropTarget || isMagneticConnectTarget
              ? 'magnetic-target-ring'
              : isLinkTarget || isRewireTarget
              ? isAlreadyLinkedToSource
                ? 'unlink-candidate-ring'
                : 'link-candidate-ring'
              : 'select-ring';
          const ring = createSvgEl('circle', {
            r: radius + 9,
            class: ringClass
          });
          g.appendChild(ring);
        }

        if (el.category === 'noble-gas' && analysis.status === 'noble-blocked') {
          const inertRing = createSvgEl('circle', {
            r: radius + 11,
            class: 'inert-ring'
          });
          g.appendChild(inertRing);
        }

        // Lone pairs
        if (this.options.showLonePairs && !this.options.quizMode && atom.lonePairs > 0) {
          const connectedAngles = analysis.bonds
            .filter((b) => b.a === atom || b.b === atom)
            .map((b) => {
              const other = b.a === atom ? b.b : b.a;
              return Math.atan2(other.y - atom.y, other.x - atom.x);
            });

          let baseAngle = -Math.PI / 2;
          if (connectedAngles.length > 0) {
            const sx = connectedAngles.reduce((s, a) => s + Math.cos(a), 0);
            const sy = connectedAngles.reduce((s, a) => s + Math.sin(a), 0);
            if (Math.hypot(sx, sy) > 0.1) {
              baseAngle = Math.atan2(-sy, -sx);
            }
          }

          const spread =
            atom.lonePairs === 1
              ? [0]
              : atom.lonePairs === 2
              ? [-0.55, 0.55]
              : atom.lonePairs === 3
              ? [-1.05, 0, 1.05]
              : [0, Math.PI / 2, Math.PI, -Math.PI / 2];
          spread.forEach((deltaAng) => {
            const ang = baseAngle + deltaAng;
            const dist = radius + 10;
            const perp = ang + Math.PI / 2;
            [-3.5, 3.5].forEach((dotOff) => {
              const dot = createSvgEl('circle', {
                cx: Math.cos(ang) * dist + Math.cos(perp) * dotOff,
                cy: Math.sin(ang) * dist + Math.sin(perp) * dotOff,
                r: 2.6,
                class: 'lone-pair-dot'
              });
              g.appendChild(dot);
            });
          });
        }

        const circle = createSvgEl('circle', {
          r: radius,
          fill: el.cpk,
          class: 'atom-sphere'
        });
        g.appendChild(circle);

        const highlight = createSvgEl('circle', {
          r: radius,
          fill: 'url(#atom-highlight)',
          class: 'atom-gloss'
        });
        g.appendChild(highlight);

        const numText = createSvgEl('text', {
          x: 0,
          y: -radius + 11,
          class: `atom-num ${atom.symbol === 'H' ? 'dark-text' : ''}`
        });
        numText.textContent = el.number;
        g.appendChild(numText);

        const symText = createSvgEl('text', {
          x: 0,
          y: 7,
          class: `atom-sym ${atom.symbol === 'H' || atom.symbol === 'S' || atom.symbol === 'Si' ? 'dark-text' : ''}`
        });
        symText.textContent = atom.symbol;
        g.appendChild(symText);

        if (atom.charge || (this.options.showLonePairs && !this.options.quizMode && atom.delta)) {
          const badgeText = atom.charge || atom.delta;
          const bx = radius - 2;
          const by = -radius + 4;
          const bg = createSvgEl('circle', {
            cx: bx,
            cy: by,
            r: 11,
            class: atom.charge
              ? badgeText.includes('+')
                ? 'charge-badge pos'
                : 'charge-badge neg'
              : 'delta-badge'
          });
          g.appendChild(bg);
          const bt = createSvgEl('text', {
            x: bx,
            y: by + 3.5,
            class: 'charge-text'
          });
          bt.textContent = badgeText;
          g.appendChild(bt);
        }

        // Contextual pill above atom (drag-swap, magnetic chain/connect, link candidate, or rewire target)
        let pillLabel = null;
        let pillClass = 'replace-pill-bg';
        if (atom.id === this.hoverReplaceAtomId && window.ChemLab.draggingSymbol) {
          pillLabel = `Swap ${atom.symbol} → ${window.ChemLab.draggingSymbol}`;
        } else if (isMagneticDropTarget) {
          pillLabel = `🔗 Chain to ${atom.symbol}`;
          pillClass = 'magnetic-pill-bg';
        } else if (isMagneticConnectTarget) {
          pillLabel = `🔗 Connect to ${atom.symbol}`;
          pillClass = 'magnetic-pill-bg';
        } else if (isLinkTarget) {
          pillLabel = isAlreadyLinkedToSource ? '✕ Unlink' : '+ Link';
          pillClass = isAlreadyLinkedToSource ? 'unlink-pill-bg' : 'link-pill-bg';
        } else if (isRewireTarget || isHoverSwitchTarget) {
          pillLabel = '→ Connect Here';
          pillClass = 'replace-pill-bg';
        }

        if (pillLabel) {
          const pw = Math.max(76, pillLabel.length * 7.2 + 16);
          const pill = createSvgEl('rect', {
            x: -pw / 2,
            y: -radius - 34,
            width: pw,
            height: 21,
            rx: 10.5,
            class: pillClass
          });
          const ptxt = createSvgEl('text', {
            x: 0,
            y: -radius - 19.5,
            class: 'replace-pill-text'
          });
          ptxt.textContent = pillLabel;
          g.appendChild(pill);
          g.appendChild(ptxt);
        }

        this.atomLayer.appendChild(g);
      });

      // Overlay Layer: live magnetic tether & ghost atom while dragging!
      if (this.dragDropPreview) {
        const prev = this.dragDropPreview;
        const target = prev.targetAtomId
          ? this.atoms.find((a) => a.id === prev.targetAtomId)
          : null;
        if (target) {
          const tether = createSvgEl('line', {
            x1: target.x,
            y1: target.y,
            x2: prev.x,
            y2: prev.y,
            class: 'magnetic-tether'
          });
          this.overlayLayer.appendChild(tether);
        }
        const ghostEl = window.ChemLab.ELEMENT_BY_SYMBOL[prev.symbol];
        if (ghostEl) {
          const gr = prev.symbol === 'H' ? 22 : 27;
          const gg = createSvgEl('g', {
            class: 'ghost-atom',
            transform: `translate(${prev.x}, ${prev.y})`
          });
          const gc = createSvgEl('circle', {
            r: gr,
            fill: ghostEl.cpk,
            class: 'ghost-atom-circle'
          });
          const gt = createSvgEl('text', {
            x: 0,
            y: 6,
            class: `atom-sym ${prev.symbol === 'H' || prev.symbol === 'S' || prev.symbol === 'Si' ? 'dark-text' : ''}`
          });
          gt.textContent = prev.symbol;
          gg.appendChild(gc);
          gg.appendChild(gt);
          this.overlayLayer.appendChild(gg);
        }
      } else if (this.draggingAtom && this.dragConnectTargetId !== null) {
        const src = this.atoms.find((a) => a.id === this.draggingAtom.id);
        const dst = this.atoms.find((a) => a.id === this.dragConnectTargetId);
        if (src && dst) {
          const tether = createSvgEl('line', {
            x1: src.x,
            y1: src.y,
            x2: dst.x,
            y2: dst.y,
            class: 'magnetic-tether'
          });
          this.overlayLayer.appendChild(tether);
        }
      }

      this._updateModeBanner(analysis);

      if (!skipActionBarRecalc) {
        const sel = this.atoms.find((a) => a.id === this.selectedAtomId);
        if (sel && this.options.interactive) {
          const el = window.ChemLab.ELEMENT_BY_SYMBOL[sel.symbol];
          this.atomActionBar.querySelector('.atom-action-label').textContent = `${el.name} (${el.symbol})`;
          const swapBtn = this.atomActionBar.querySelector('button[data-act="swap"]');
          if (swapBtn) swapBtn.classList.toggle('active', Boolean(this.swapArmed));
          const linkBtn = this.atomActionBar.querySelector('button[data-act="link"]');
          if (linkBtn) linkBtn.classList.toggle('active', this.linkModeAtomId === sel.id);
          this.atomActionBar.classList.remove('hidden');
        } else {
          this.atomActionBar.classList.add('hidden');
        }

        this._updateBondActionBar(analysis);
      }
    }
  }

  function renderBohrSvg(element) {
    const size = 164;
    const cx = size / 2;
    const cy = size / 2;
    const shells = element.shells;
    const maxR = 68;
    const minR = 26;
    const step = shells.length > 1 ? (maxR - minR) / (shells.length - 1) : 0;

    let ringsSvg = '';
    shells.forEach((count, sIdx) => {
      const r = shells.length === 1 ? 46 : minR + sIdx * step;
      const isOuter = sIdx === shells.length - 1;
      ringsSvg += `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="none" stroke="${
        isOuter ? 'rgba(56,189,248,0.55)' : 'rgba(148,163,184,0.22)'
      }" stroke-width="${isOuter ? 1.5 : 1}" stroke-dasharray="${isOuter ? 'none' : '2 3'}"/>`;

      for (let e = 0; e < count; e++) {
        const angle = (e / count) * Math.PI * 2 - Math.PI / 2;
        const ex = cx + Math.cos(angle) * r;
        const ey = cy + Math.sin(angle) * r;
        ringsSvg += `<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="${isOuter ? 3.5 : 2.3}" fill="${
          isOuter ? '#38bdf8' : '#94a3b8'
        }"/>`;
      }
    });

    return `
      <svg class="bohr-svg" viewBox="0 0 ${size} ${size}" aria-label="Bohr model of ${element.name}">
        ${ringsSvg}
        <circle cx="${cx}" cy="${cy}" r="16" fill="${element.cpk}" stroke="rgba(255,255,255,0.4)" stroke-width="1.5"/>
        <text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="13" font-weight="700" fill="${
          element.symbol === 'H' || element.symbol === 'S' ? '#0f172a' : '#ffffff'
        }">${element.symbol}</text>
      </svg>
    `;
  }

  window.ChemLab.SynthesisChamber = SynthesisChamber;
  window.ChemLab.formatSubscriptFormula = formatSubscriptFormula;
  window.ChemLab.renderBohrSvg = renderBohrSvg;
})();
