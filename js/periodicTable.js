(function () {
  window.ChemLab = window.ChemLab || {};

  class PeriodicTableView {
    constructor(containerEl, options) {
      this.container = containerEl;
      this.options = Object.assign(
        {
          draggable: true,
          showControls: true,
          showHoverBar: true,
          compact: false,
          hideNames: false,
          hideNumbers: false,
          onlyRecipeHighlight: false,
          onSelect: null
        },
        options || {}
      );

      this.activeCategory = 'all';
      this.recipeOnly = false;
      this.searchQuery = '';
      this.disabled = false;
      this.tileMap = {};

      this.render();
    }

    render() {
      const opts = this.options;
      this.container.innerHTML = '';
      this.container.classList.add('ptable-wrapper');
      if (opts.compact) this.container.classList.add('ptable-compact');

      // Controls bar (search + category filters + recipe toggle)
      if (opts.showControls) {
        const ctrl = document.createElement('div');
        ctrl.className = 'ptable-controls';

        const searchWrap = document.createElement('div');
        searchWrap.className = 'ptable-search-wrap';
        searchWrap.innerHTML = `
          <span class="search-icon">⌕</span>
          <input type="text" class="ptable-search" placeholder="Search element, symbol, or #..." aria-label="Search elements" />
        `;
        ctrl.appendChild(searchWrap);

        const searchInput = searchWrap.querySelector('input');
        searchInput.addEventListener('input', (e) => {
          this.searchQuery = e.target.value.trim().toLowerCase();
          this._applyFilters();
        });

        const filterRow = document.createElement('div');
        filterRow.className = 'ptable-filters';

        const recipeBtn = document.createElement('button');
        recipeBtn.type = 'button';
        recipeBtn.className = 'filter-pill recipe-pill';
        recipeBtn.textContent = '★ Lab Recipe Elements';
        recipeBtn.title = 'Highlight elements that form known compounds in the Molecule Lab';
        recipeBtn.addEventListener('click', () => {
          this.recipeOnly = !this.recipeOnly;
          recipeBtn.classList.toggle('active', this.recipeOnly);
          this._applyFilters();
        });
        filterRow.appendChild(recipeBtn);

        const allBtn = document.createElement('button');
        allBtn.type = 'button';
        allBtn.className = 'filter-pill active';
        allBtn.dataset.cat = 'all';
        allBtn.textContent = 'All 118';
        filterRow.appendChild(allBtn);

        Object.entries(window.ChemLab.CATEGORY_META).forEach(([catKey, meta]) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'filter-pill';
          btn.dataset.cat = catKey;
          btn.innerHTML = `<span class="cat-dot" style="background:${meta.color}"></span>${meta.label}`;
          filterRow.appendChild(btn);
        });

        filterRow.addEventListener('click', (e) => {
          const btn = e.target.closest('button[data-cat]');
          if (!btn) return;
          this.activeCategory = btn.dataset.cat;
          filterRow.querySelectorAll('button[data-cat]').forEach((b) => b.classList.toggle('active', b === btn));
          this._applyFilters();
        });

        ctrl.appendChild(filterRow);
        this.container.appendChild(ctrl);
      }

      // Live hover quick-inspect bar
      if (opts.showHoverBar) {
        this.hoverBar = document.createElement('div');
        this.hoverBar.className = 'ptable-hover-bar';
        this.hoverBar.innerHTML =
          '<span class="hover-placeholder">Hover any element to inspect protons, neutrons, electrons & valence • Drag or click an element to place it in the chamber</span>';
        this.container.appendChild(this.hoverBar);
      }

      // Periodic Table Scroll Container & 18-Column Grid
      const scroller = document.createElement('div');
      scroller.className = 'ptable-scroller';

      const grid = document.createElement('div');
      grid.className = 'ptable-grid';

      // Group numbers 1..18 header row
      for (let g = 1; g <= 18; g++) {
        const gh = document.createElement('div');
        gh.className = 'pt-group-hdr';
        gh.style.gridRow = '1';
        gh.style.gridColumn = String(g + 1);
        gh.textContent = String(g);
        grid.appendChild(gh);
      }

      // Period numbers 1..7 left column
      for (let p = 1; p <= 7; p++) {
        const ph = document.createElement('div');
        ph.className = 'pt-period-hdr';
        ph.style.gridRow = String(p + 1);
        ph.style.gridColumn = '1';
        ph.textContent = String(p);
        grid.appendChild(ph);
      }

      // f-block placeholders in main table
      const lanPlaceholder = document.createElement('div');
      lanPlaceholder.className = 'pt-fblock-marker';
      lanPlaceholder.style.gridRow = '7';
      lanPlaceholder.style.gridColumn = '4';
      lanPlaceholder.textContent = '57–71';
      grid.appendChild(lanPlaceholder);

      const actPlaceholder = document.createElement('div');
      actPlaceholder.className = 'pt-fblock-marker';
      actPlaceholder.style.gridRow = '8';
      actPlaceholder.style.gridColumn = '4';
      actPlaceholder.textContent = '89–103';
      grid.appendChild(actPlaceholder);

      // f-block row labels
      const lanLabel = document.createElement('div');
      lanLabel.className = 'pt-fblock-label';
      lanLabel.style.gridRow = '10';
      lanLabel.style.gridColumn = '2 / span 3';
      lanLabel.textContent = 'Lanthanides';
      grid.appendChild(lanLabel);

      const actLabel = document.createElement('div');
      actLabel.className = 'pt-fblock-label';
      actLabel.style.gridRow = '11';
      actLabel.style.gridColumn = '2 / span 3';
      actLabel.textContent = 'Actinides';
      grid.appendChild(actLabel);

      // Render all 118 element tiles
      this.tileMap = {};
      window.ChemLab.ELEMENTS.forEach((el) => {
        const meta = window.ChemLab.CATEGORY_META[el.category];
        const isRecipe = window.ChemLab.RECIPE_ELEMENTS.has(el.symbol);
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = `el-tile cat-${el.category}${isRecipe ? ' has-recipe' : ''}`;
        tile.style.gridRow = String(el.row + 1);
        tile.style.gridColumn = String(el.col + 1);
        tile.style.setProperty('--el-color', meta.color);
        tile.style.setProperty('--el-bg', meta.bg);
        tile.style.setProperty('--el-border', meta.border);
        tile.dataset.symbol = el.symbol;
        tile.setAttribute('aria-label', `${el.name}, atomic number ${el.number}`);

        if (opts.draggable) {
          tile.setAttribute('draggable', 'true');
        }

        tile.innerHTML = `
          <span class="el-num">${opts.hideNumbers ? '' : el.number}</span>
          ${isRecipe && !opts.hideNames ? '<span class="el-recipe-dot" title="Used in buildable compounds"></span>' : ''}
          <span class="el-sym">${el.symbol}</span>
          ${opts.hideNames ? '' : `<span class="el-name">${el.name}</span>`}
        `;

        // Drag events
        if (opts.draggable) {
          tile.addEventListener('dragstart', (e) => {
            if (this.disabled) {
              e.preventDefault();
              return;
            }
            window.ChemLab.draggingSymbol = el.symbol;
            e.dataTransfer.setData('text/plain', el.symbol);
            e.dataTransfer.effectAllowed = 'copy';
            tile.classList.add('dragging');
          });
          tile.addEventListener('dragend', () => {
            window.ChemLab.draggingSymbol = null;
            tile.classList.remove('dragging');
          });
        }

        // Click to add / swap / answer quiz
        tile.addEventListener('click', () => {
          if (this.disabled) return;
          if (this.options.onSelect) {
            this.options.onSelect(el, tile);
          }
        });

        // Hover inspect
        if (opts.showHoverBar) {
          tile.addEventListener('mouseenter', () => this._updateHoverBar(el));
          tile.addEventListener('focus', () => this._updateHoverBar(el));
        }

        this.tileMap[el.symbol] = tile;
        grid.appendChild(tile);
      });

      scroller.appendChild(grid);
      this.container.appendChild(scroller);
    }

    _updateHoverBar(el) {
      if (!this.hoverBar) return;
      const meta = window.ChemLab.CATEGORY_META[el.category];
      this.hoverBar.innerHTML = `
        <div class="hover-el-badge" style="border-color:${meta.border}; background:${meta.bg}; color:${meta.color}">
          <strong>${el.symbol}</strong> #${el.number}
        </div>
        <div class="hover-el-name">${el.name} <span class="hover-cat">(${meta.label})</span></div>
        <div class="hover-stats">
          <span><strong>${el.number}</strong> p⁺</span>
          <span><strong>${el.neutrons}</strong> n⁰</span>
          <span><strong>${el.number}</strong> e⁻</span>
          <span>Valence: <strong>${el.valence}</strong></span>
          <span>Mass: <strong>${el.mass}</strong></span>
          <span>EN: <strong>${el.en !== null ? el.en : '—'}</strong></span>
        </div>
      `;
    }

    _applyFilters() {
      window.ChemLab.ELEMENTS.forEach((el) => {
        const tile = this.tileMap[el.symbol];
        if (!tile) return;

        let match = true;
        if (this.activeCategory !== 'all' && el.category !== this.activeCategory) {
          match = false;
        }
        if (this.recipeOnly && !window.ChemLab.RECIPE_ELEMENTS.has(el.symbol)) {
          match = false;
        }
        if (this.searchQuery) {
          const q = this.searchQuery;
          const hit =
            el.name.toLowerCase().includes(q) ||
            el.symbol.toLowerCase() === q ||
            el.symbol.toLowerCase().startsWith(q) ||
            String(el.number) === q;
          if (!hit) match = false;
        }

        tile.classList.toggle('dimmed', !match);
      });
    }

    setSwapBanner(atomSymbol) {
      if (!this.hoverBar) return;
      if (atomSymbol) {
        this.hoverBar.classList.add('swap-active');
        this.hoverBar.innerHTML = `<span class="swap-prompt">⇄ <strong>Swap Mode Active:</strong> Click any element below to replace <strong>${atomSymbol}</strong> in the chamber!</span>`;
      } else {
        this.hoverBar.classList.remove('swap-active');
        this.hoverBar.innerHTML =
          '<span class="hover-placeholder">Hover any element to inspect protons, neutrons, electrons & valence • Drag or click an element to place it in the chamber</span>';
      }
    }

    markTile(symbol, stateClass) {
      const tile = this.tileMap[symbol];
      if (tile) tile.classList.add(stateClass);
    }

    clearTileMarks() {
      Object.values(this.tileMap).forEach((t) => {
        t.classList.remove('quiz-selected', 'quiz-correct', 'quiz-wrong');
      });
    }

    setDisabled(val) {
      this.disabled = val;
    }
  }

  window.ChemLab.PeriodicTableView = PeriodicTableView;
})();
