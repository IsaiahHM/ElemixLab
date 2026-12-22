(function () {
  window.ChemLab = window.ChemLab || {};

  const BEST_SCORE_KEY = 'atomlab_best_quiz_v1';

  function loadBestScore() {
    try {
      const val = localStorage.getItem(BEST_SCORE_KEY);
      return val !== null ? Number(val) : null;
    } catch (_) {
      return null;
    }
  }

  function saveBestScore(score) {
    try {
      const prev = loadBestScore();
      if (prev === null || score > prev) {
        localStorage.setItem(BEST_SCORE_KEY, String(score));
      }
    } catch (_) {}
  }

  class QuizController {
    constructor(rootEl, callbacks) {
      this.root = rootEl;
      this.callbacks = callbacks || {};

      // User's chosen quiz preferences (persisted across rounds in session)
      this.selectedCategories = new Set(window.ChemLab.QUIZ_CATEGORIES.map((c) => c.id));
      this.selectedDifficulty = 'mixed';

      // Active quiz state
      this.mode = 'standard'; // 'standard' | 'review'
      this.questions = [];
      this.currentIndex = 0;
      this.results = [];
      this.reviewQueue = [];
      this.reviewTotal = 0;
      this.reviewMastered = 0;

      // Active question widgets
      this.answeredCurrent = false;
      this.selectedMcqIndex = null;
      this.selectedTableSymbol = null;
      this.quizChamber = null;
      this.quizPtable = null;

      // Endless AI Question Engine state
      this.serverAiConfigured = false;
      this.serverAiModel = 'gemini-4-hydrogen';
      this.aiHealthChecked = false;
      this.aiSettingsOpen = false;
      this.lastQuizSource = 'endless';
      this.lastAiCount = 0;
      this.lastAiError = null;
      this._genToken = 0;
      this.totalEndlessPool =
        typeof window.ChemLab.countTotalProceduralPool === 'function'
          ? window.ChemLab.countTotalProceduralPool()
          : 1400;

      // Embedded Group Quiz controller
      this.groupCtrl = new window.ChemLab.GroupQuizController(rootEl, {
        onBackToModeSelect: () => this.openModeSelect(),
        onOpenLab: () => {
          if (this.callbacks.onOpenLab) this.callbacks.onOpenLab();
        },
        onPracticeMissed: (groupResults) => {
          this.results = groupResults.filter((r) => r && r.question);
          this.startReviewWrong();
        }
      });
    }

    cleanup() {
      if (this.groupCtrl) this.groupCtrl.stopPolling();
    }

    getBestScore() {
      return loadBestScore();
    }

    // Entry point when user opens Quiz section: Solo vs Group
    openModeSelect() {
      this.cleanup();
      this._checkServerAiHealth();
      this.root.innerHTML = `
        <div class="quiz-setup-shell">
          <div class="quiz-mode-hero">
            <div class="hero-kicker">CHEMISTRY QUIZ STUDIO</div>
            <h2>Choose How You Want to Play</h2>
            <p>Practice solo at your own pace, or host &amp; join a live multiplayer group quiz with a 6-character code and leaderboard.</p>
          </div>

          ${this._renderAiEngineBarHtml()}

          <div class="choice-pair-grid">
            <button type="button" class="choice-hero-card choice-solo" id="btn-quiz-solo">
              <div class="choice-icon">👤</div>
              <h3>Solo Quiz</h3>
              <p>Pick your chemistry categories and difficulty level, work through 10 fresh non-repeating questions at your own pace, and master anything you miss.</p>
              <span class="choice-cta">Play Solo →</span>
            </button>

            <button type="button" class="choice-hero-card choice-group" id="btn-quiz-group">
              <div class="choice-icon">👥</div>
              <h3>Group Quiz</h3>
              <p>Host a room with a 6-character join code or join a friend’s game. Everyone answers each question before advancing together on a live leaderboard!</p>
              <span class="choice-cta">Play in a Group →</span>
            </button>
          </div>
        </div>
      `;

      this._bindAiEngineBar(() => this.openModeSelect());
      this.root.querySelector('#btn-quiz-solo').addEventListener('click', () => this.openSetup(1));
      this.root.querySelector('#btn-quiz-group').addEventListener('click', () => this.groupCtrl.openGroupMenu());
    }

    async _checkServerAiHealth() {
      if (this.aiHealthChecked || typeof fetch !== 'function') return;
      this.aiHealthChecked = true;
      try {
        const res = await fetch('/api/health');
        if (!res.ok) return;
        const data = await res.json();
        this.serverAiConfigured = Boolean(data.aiConfigured);
        if (data.aiModel) this.serverAiModel = data.aiModel;
        const statusEl = this.root.querySelector('#ai-engine-status-pill');
        if (statusEl) {
          const live = this._isLiveGeminiReady();
          statusEl.className = `ai-status-pill ${live ? 'is-live' : ''}`;
          statusEl.textContent = live
            ? `✨ Live Gemini AI (${this.serverAiModel})`
            : `♾️ Endless Question Bank (${this.totalEndlessPool.toLocaleString()}+ unique)`;
        }
      } catch (_) {
        // Offline / file:// open — local endless engine works seamlessly
      }
    }

    _isLiveGeminiReady() {
      const enabled = window.ChemLab.isAiEnabled ? window.ChemLab.isAiEnabled() : true;
      const localKey = window.ChemLab.getAiApiKey ? window.ChemLab.getAiApiKey() : '';
      return Boolean(enabled && (this.serverAiConfigured || localKey));
    }

    _renderAiEngineBarHtml() {
      const aiEnabled = window.ChemLab.isAiEnabled ? window.ChemLab.isAiEnabled() : true;
      const localKey = window.ChemLab.getAiApiKey ? window.ChemLab.getAiApiKey() : '';
      const hist = window.ChemLab.loadSeenHistory ? window.ChemLab.loadSeenHistory() : { ids: [] };
      const seenCount = hist.ids ? hist.ids.length : 0;
      const live = this._isLiveGeminiReady();

      return `
        <div class="ai-engine-bar" id="ai-engine-bar">
          <div class="ai-engine-top">
            <div class="ai-engine-left">
              <span class="ai-status-pill ${live ? 'is-live' : ''}" id="ai-engine-status-pill">
                ${
                  live
                    ? `✨ Live Gemini AI (${this.serverAiModel})`
                    : `♾️ Endless Question Bank (${this.totalEndlessPool.toLocaleString()}+ unique)`
                }
              </span>
              <span class="ai-seen-pill" title="Tracks up to 300 recently asked questions so quizzes rarely repeat">
                🧠 ${seenCount} recently asked avoided
              </span>
            </div>
            <button type="button" class="btn-subtle btn-ai-settings" id="btn-toggle-ai-settings">
              ${this.aiSettingsOpen ? '▲ Hide AI Settings' : '⚙ AI Question Engine'}
            </button>
          </div>

          <div class="ai-engine-drawer ${this.aiSettingsOpen ? '' : 'hidden'}" id="ai-engine-drawer">
            <div class="ai-drawer-row">
              <label class="ai-toggle-label">
                <input type="checkbox" id="chk-ai-enabled" ${aiEnabled ? 'checked' : ''} />
                <span><strong>Live Gemini AI Generation</strong> — ask <code>${this.serverAiModel}</code> to invent brand-new chemistry questions each round</span>
              </label>
            </div>

            <div class="ai-key-row">
              <input
                type="password"
                id="ai-key-input"
                class="text-input compact-input ai-key-input"
                placeholder="${
                  this.serverAiConfigured
                    ? 'Server GEMINI_API_KEY active (optional override)'
                    : 'Paste Gemini API key (optional — stored only in your browser)'
                }"
                value="${localKey ? '••••••••••••••••' : ''}"
                autocomplete="off"
              />
              <button type="button" class="btn-secondary" id="btn-save-ai-key">Save Key</button>
              ${localKey ? '<button type="button" class="btn-subtle danger" id="btn-clear-ai-key">Clear Key</button>' : ''}
              <button type="button" class="btn-subtle" id="btn-reset-seen" ${seenCount === 0 ? 'disabled' : ''}>
                Reset History (${seenCount})
              </button>
            </div>

            <p class="ai-drawer-note" id="ai-drawer-msg">
              ${
                live
                  ? 'Live Gemini AI is active! Every quiz generates fresh questions while automatically avoiding your recently seen prompts, with the 1,400+ local generator as instant backup.'
                  : 'Running the built-in endless generator across all 118 elements, 100 compounds, and 25 reactions with anti-repeat memory. Add a Gemini API key above (or set GEMINI_API_KEY when starting server.py) to also generate infinite custom AI questions.'
              }
            </p>
          </div>
        </div>
      `;
    }

    _bindAiEngineBar(rerenderFn) {
      const toggleBtn = this.root.querySelector('#btn-toggle-ai-settings');
      const drawer = this.root.querySelector('#ai-engine-drawer');
      if (!toggleBtn || !drawer) return;

      toggleBtn.addEventListener('click', () => {
        this.aiSettingsOpen = !this.aiSettingsOpen;
        drawer.classList.toggle('hidden', !this.aiSettingsOpen);
        toggleBtn.textContent = this.aiSettingsOpen ? '▲ Hide AI Settings' : '⚙ AI Question Engine';
      });

      const chk = this.root.querySelector('#chk-ai-enabled');
      if (chk) {
        chk.addEventListener('change', () => {
          if (window.ChemLab.setAiEnabled) window.ChemLab.setAiEnabled(chk.checked);
          if (rerenderFn) rerenderFn();
        });
      }

      const keyInput = this.root.querySelector('#ai-key-input');
      const saveBtn = this.root.querySelector('#btn-save-ai-key');
      const clearBtn = this.root.querySelector('#btn-clear-ai-key');
      const resetSeenBtn = this.root.querySelector('#btn-reset-seen');
      const msgEl = this.root.querySelector('#ai-drawer-msg');

      if (keyInput) {
        keyInput.addEventListener('focus', () => {
          if (keyInput.value.startsWith('••••')) keyInput.value = '';
        });
      }

      if (saveBtn && keyInput) {
        saveBtn.addEventListener('click', () => {
          const val = keyInput.value.trim();
          if (!val || val.startsWith('••••')) {
            if (msgEl) msgEl.textContent = 'Paste a Gemini API key into the field first, then click Save Key.';
            return;
          }
          if (window.ChemLab.setAiApiKey) window.ChemLab.setAiApiKey(val);
          if (window.ChemLab.setAiEnabled) window.ChemLab.setAiEnabled(true);
          if (rerenderFn) rerenderFn();
        });
      }

      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          if (window.ChemLab.setAiApiKey) window.ChemLab.setAiApiKey('');
          if (rerenderFn) rerenderFn();
        });
      }

      if (resetSeenBtn) {
        resetSeenBtn.addEventListener('click', () => {
          if (window.ChemLab.clearSeenHistory) window.ChemLab.clearSeenHistory();
          if (rerenderFn) rerenderFn();
        });
      }
    }

    // Solo Setup: Step 1 (Choose Categories) -> Step 2 (Choose Difficulty)
    openSetup(step) {
      this.cleanup();
      if (step === 2 && this.selectedCategories.size > 0) {
        this._renderSetupDifficulty();
      } else {
        this._renderSetupCategories();
      }
    }

    _renderSetupCategories() {
      this._checkServerAiHealth();
      const cats = window.ChemLab.QUIZ_CATEGORIES;
      const count = this.selectedCategories.size;

      this.root.innerHTML = `
        <div class="quiz-setup-shell">
          <div class="setup-top-back">
            <button type="button" class="btn-subtle" id="btn-solo-back-mode">← Back to Solo / Group</button>
          </div>
          <div class="setup-stepper" aria-label="Quiz setup steps">
            <span class="step-pill active"><span class="step-num">1</span> Choose Topics</span>
            <span class="step-arrow">→</span>
            <span class="step-pill"><span class="step-num">2</span> Choose Difficulty</span>
          </div>

          ${this._renderAiEngineBarHtml()}

          <div class="quiz-setup-card">
            <div class="setup-header">
              <div>
                <h2>What would you like to be quizzed on?</h2>
                <p>Select one, several, or all chemistry categories below. Every quiz builds 10 tailored questions from your chosen topics.</p>
              </div>
              <div class="setup-quick-actions">
                <span class="setup-count-pill" id="setup-cat-count">${count} of ${cats.length} selected</span>
                <button type="button" class="btn-subtle" id="btn-select-all-cats">Select All</button>
                <button type="button" class="btn-subtle" id="btn-clear-cats">Clear</button>
              </div>
            </div>

            <div class="category-select-grid" id="category-select-grid">
              ${cats
                .map((cat) => {
                  const active = this.selectedCategories.has(cat.id);
                  return `
                    <button type="button" class="cat-choice-card ${active ? 'selected' : ''}" data-cat-id="${cat.id}" aria-pressed="${active}">
                      <div class="cat-choice-top">
                        <span class="cat-choice-icon">${cat.icon}</span>
                        <span class="cat-choice-check">${active ? '✓' : ''}</span>
                      </div>
                      <div class="cat-choice-title">${cat.label}</div>
                      <div class="cat-choice-desc">${cat.description}</div>
                    </button>
                  `;
                })
                .join('')}
            </div>

            <div class="setup-footer">
              <span class="setup-hint" id="setup-cat-hint">${
                count === 0 ? 'Pick at least 1 category to continue.' : 'Next: choose Easy, Medium, Hard, or Mixed difficulty.'
              }</span>
              <button type="button" class="btn-primary" id="btn-to-difficulty" ${count === 0 ? 'disabled' : ''}>
                Next: Choose Difficulty →
              </button>
            </div>
          </div>
        </div>
      `;

      this._bindAiEngineBar(() => this._renderSetupCategories());

      const grid = this.root.querySelector('#category-select-grid');
      const countBadge = this.root.querySelector('#setup-cat-count');
      const hintEl = this.root.querySelector('#setup-cat-hint');
      const nextBtn = this.root.querySelector('#btn-to-difficulty');

      const syncUi = () => {
        const n = this.selectedCategories.size;
        countBadge.textContent = `${n} of ${cats.length} selected`;
        nextBtn.disabled = n === 0;
        hintEl.textContent =
          n === 0
            ? 'Pick at least 1 category to continue.'
            : 'Next: choose Easy, Medium, Hard, or Mixed difficulty.';
        grid.querySelectorAll('.cat-choice-card').forEach((card) => {
          const on = this.selectedCategories.has(card.dataset.catId);
          card.classList.toggle('selected', on);
          card.setAttribute('aria-pressed', String(on));
          card.querySelector('.cat-choice-check').textContent = on ? '✓' : '';
        });
      };

      grid.addEventListener('click', (e) => {
        const card = e.target.closest('.cat-choice-card');
        if (!card) return;
        const id = card.dataset.catId;
        if (this.selectedCategories.has(id)) this.selectedCategories.delete(id);
        else this.selectedCategories.add(id);
        syncUi();
      });

      this.root.querySelector('#btn-solo-back-mode').addEventListener('click', () => {
        this.openModeSelect();
      });

      this.root.querySelector('#btn-select-all-cats').addEventListener('click', () => {
        cats.forEach((c) => this.selectedCategories.add(c.id));
        syncUi();
      });

      this.root.querySelector('#btn-clear-cats').addEventListener('click', () => {
        this.selectedCategories.clear();
        syncUi();
      });

      nextBtn.addEventListener('click', () => {
        if (this.selectedCategories.size > 0) this._renderSetupDifficulty();
      });
    }

    _renderSetupDifficulty() {
      const diffs = window.ChemLab.QUIZ_DIFFICULTIES;
      const chosenCats = window.ChemLab.QUIZ_CATEGORIES.filter((c) => this.selectedCategories.has(c.id));

      this.root.innerHTML = `
        <div class="quiz-setup-shell">
          <div class="setup-top-back">
            <button type="button" class="btn-subtle" id="btn-solo-back-mode">← Back to Solo / Group</button>
          </div>
          <div class="setup-stepper" aria-label="Quiz setup steps">
            <button type="button" class="step-pill done" id="step-back-topics">
              <span class="step-num">✓</span> Topics (${chosenCats.length})
            </button>
            <span class="step-arrow">→</span>
            <span class="step-pill active"><span class="step-num">2</span> Choose Difficulty</span>
          </div>

          <div class="quiz-setup-card">
            <div class="setup-header">
              <div>
                <h2>Choose Your Difficulty Level</h2>
                <p>Pick how challenging you want your 10 questions to be across your selected topics.</p>
              </div>
            </div>

            <div class="chosen-topics-strip" aria-label="Selected topics">
              <span class="chosen-topics-label">Selected Topics:</span>
              ${chosenCats.map((c) => `<span class="pill pill-topic">${c.icon} ${c.label}</span>`).join('')}
            </div>

            <div class="difficulty-select-grid" id="difficulty-select-grid">
              ${diffs
                .map((d) => {
                  const active = this.selectedDifficulty === d.id;
                  return `
                    <button type="button" class="diff-choice-card ${active ? 'selected' : ''}" data-diff-id="${d.id}" style="--diff-color:${d.color}" aria-pressed="${active}">
                      <div class="diff-choice-top">
                        <span class="diff-choice-icon">${d.icon}</span>
                        <span class="diff-choice-badge">${d.badge}</span>
                      </div>
                      <div class="diff-choice-title">${d.label}</div>
                      <div class="diff-choice-desc">${d.description}</div>
                    </button>
                  `;
                })
                .join('')}
            </div>

            <div class="setup-footer">
              <button type="button" class="btn-secondary" id="btn-back-topics">← Back to Topics</button>
              <button type="button" class="btn-primary" id="btn-launch-quiz">Start 10-Question Quiz →</button>
            </div>
          </div>
        </div>
      `;

      const diffGrid = this.root.querySelector('#difficulty-select-grid');
      diffGrid.addEventListener('click', (e) => {
        const card = e.target.closest('.diff-choice-card');
        if (!card) return;
        this.selectedDifficulty = card.dataset.diffId;
        diffGrid.querySelectorAll('.diff-choice-card').forEach((c) => {
          const on = c.dataset.diffId === this.selectedDifficulty;
          c.classList.toggle('selected', on);
          c.setAttribute('aria-pressed', String(on));
        });
      });

      this.root.querySelector('#btn-back-topics').addEventListener('click', () => this._renderSetupCategories());
      this.root.querySelector('#step-back-topics').addEventListener('click', () => this._renderSetupCategories());
      this.root.querySelector('#btn-launch-quiz').addEventListener('click', () => this.startNewQuiz());
    }

    async startNewQuiz() {
      this.mode = 'standard';
      this.currentIndex = 0;
      this.results = [];
      const token = ++this._genToken;
      const liveAi = this._isLiveGeminiReady();

      if (liveAi) {
        this.root.innerHTML = `
          <div class="quiz-loading-card">
            <div class="loading-orb" aria-hidden="true">✨</div>
            <h2>Generating Fresh Chemistry Questions…</h2>
            <p>Asking <strong>${this.serverAiModel}</strong> to craft 10 brand-new non-repeating questions tailored to your selected topics and difficulty.</p>
          </div>
        `;
      }

      let res;
      if (typeof window.ChemLab.generateEndlessQuiz === 'function') {
        res = await window.ChemLab.generateEndlessQuiz({
          categories: Array.from(this.selectedCategories),
          difficulty: this.selectedDifficulty,
          count: 10
        });
      } else {
        res = {
          questions: window.ChemLab.generateQuiz({
            categories: Array.from(this.selectedCategories),
            difficulty: this.selectedDifficulty,
            count: 10
          }),
          source: 'endless',
          aiCount: 0,
          aiError: null
        };
      }

      if (token !== this._genToken) return;
      this.questions = res.questions;
      this.lastQuizSource = res.source || 'endless';
      this.lastAiCount = res.aiCount || 0;
      this.lastAiError = res.aiError || null;
      this._renderQuestion();
    }

    startReviewWrong() {
      const missed = this.results.filter((r) => !r.isCorrect).map((r) => r.question);
      if (missed.length === 0) return;
      this.mode = 'review';
      this.reviewQueue = missed.slice();
      this.reviewTotal = missed.length;
      this.reviewMastered = 0;
      this._renderQuestion();
    }

    _currentQuestion() {
      if (this.mode === 'review') return this.reviewQueue[0];
      return this.questions[this.currentIndex];
    }

    _difficultyBadgeHtml(diffId) {
      const meta = window.ChemLab.QUIZ_DIFFICULTIES.find((d) => d.id === diffId);
      if (!meta) return '';
      return `<span class="pill pill-diff diff-${meta.id}">${meta.icon} ${meta.label}</span>`;
    }

    _renderQuestion() {
      const q = this._currentQuestion();
      if (!q) {
        if (this.mode === 'review') this._renderReviewComplete();
        else this._renderResults();
        return;
      }

      this.answeredCurrent = false;
      this.selectedMcqIndex = null;
      this.selectedTableSymbol = null;
      this.quizChamber = null;
      this.quizPtable = null;

      const isReview = this.mode === 'review';
      const total = isReview ? this.reviewTotal : this.questions.length;
      const doneCount = isReview ? this.reviewMastered : this.currentIndex;
      const pct = Math.round((doneCount / total) * 100);
      const stepLabel = isReview
        ? `Practice Mode • Mastered ${this.reviewMastered} of ${this.reviewTotal} (${this.reviewQueue.length} left)`
        : `Question ${this.currentIndex + 1} of ${this.questions.length}`;

      const typeLabel =
        q.type === 'builder'
          ? '🧪 Interactive Molecule Builder'
          : q.type === 'table-pick'
          ? '🗺️ Interactive Periodic Table'
          : q.givenElements
          ? '⚗️ What Does It Create?'
          : '📝 Concept Check';

      this.root.innerHTML = `
        <div class="quiz-shell">
          <div class="quiz-top-bar">
            <div class="quiz-progress-meta">
              <div class="quiz-step-left">
                <span class="quiz-step-label">${stepLabel}</span>
                <button type="button" class="btn-subtle btn-change-setup" id="btn-change-setup" title="Change quiz topics or difficulty">⚙ Change Topics</button>
              </div>
              <div class="quiz-badges">
                <span class="pill pill-topic">${q.topic}</span>
                ${this._difficultyBadgeHtml(q.difficulty)}
                <span class="pill pill-type">${typeLabel}</span>
                ${q.source === 'ai' ? '<span class="pill pill-ai">✨ AI Generated</span>' : ''}
                ${isReview ? '<span class="pill pill-review">Targeted Review</span>' : ''}
              </div>
            </div>
            <div class="quiz-progress-track">
              <div class="quiz-progress-fill ${isReview ? 'review-fill' : ''}" style="width:${pct}%"></div>
            </div>
          </div>

          <div class="quiz-card">
            <h2 class="quiz-prompt">${q.prompt}</h2>
            ${q.instruction ? `<p class="quiz-instruction">${q.instruction}</p>` : ''}

            ${
              isReview
                ? `<div class="review-hint-box">
                     <button type="button" class="hint-toggle-btn" id="btn-toggle-hint">💡 Show Concept Hint</button>
                     <div class="hint-content hidden" id="review-hint-content">${q.hint}</div>
                   </div>`
                : ''
            }

            <div class="quiz-interactive-area" id="quiz-interactive-area"></div>

            <div class="quiz-feedback hidden" id="quiz-feedback" aria-live="polite"></div>

            <div class="quiz-actions">
              <button type="button" class="btn-primary" id="btn-submit-answer">Check Answer</button>
              <button type="button" class="btn-primary hidden" id="btn-next-question">
                ${
                  isReview
                    ? 'Continue Practice →'
                    : this.currentIndex === this.questions.length - 1
                    ? 'See My Score →'
                    : 'Next Question →'
                }
              </button>
            </div>
          </div>
        </div>
      `;

      const area = this.root.querySelector('#quiz-interactive-area');
      const submitBtn = this.root.querySelector('#btn-submit-answer');
      const nextBtn = this.root.querySelector('#btn-next-question');

      this.root.querySelector('#btn-change-setup').addEventListener('click', () => {
        this._renderSetupCategories();
      });

      if (isReview) {
        const hintBtn = this.root.querySelector('#btn-toggle-hint');
        const hintContent = this.root.querySelector('#review-hint-content');
        hintBtn.addEventListener('click', () => {
          const open = !hintContent.classList.contains('hidden');
          hintContent.classList.toggle('hidden', open);
          hintBtn.textContent = open ? '💡 Show Concept Hint' : '💡 Hide Concept Hint';
        });
      }

      if (q.type === 'mcq') {
        this._mountMcq(area, q, submitBtn);
      } else if (q.type === 'table-pick') {
        this._mountTablePick(area, q, submitBtn);
      } else if (q.type === 'builder') {
        this._mountBuilder(area, q, submitBtn);
      }

      submitBtn.addEventListener('click', () => this._submitCurrentAnswer(q));
      nextBtn.addEventListener('click', () => this._advance());
    }

    _renderGivenElementsStrip(givenElements) {
      if (!givenElements || givenElements.length === 0) return '';
      const parts = givenElements
        .map((item) => {
          const el = window.ChemLab.ELEMENT_BY_SYMBOL[item.symbol];
          const meta = window.ChemLab.CATEGORY_META[el.category];
          return `
            <div class="given-el-card" style="border-color:${meta.border}; background:${meta.bg}">
              <span class="given-el-count">${item.count}×</span>
              <span class="given-el-num">#${el.number}</span>
              <span class="given-el-sym" style="color:#ffffff">${el.symbol}</span>
              <span class="given-el-name">${el.name}</span>
            </div>
          `;
        })
        .join('<span class="given-op">+</span>');

      return `
        <div class="given-elements-strip" aria-label="Given elements to combine">
          ${parts}
          <span class="given-op arrow">→</span>
          <div class="given-result-mystery">?</div>
        </div>
      `;
    }

    _mountMcq(area, q, submitBtn) {
      submitBtn.disabled = true;
      const letters = ['A', 'B', 'C', 'D'];
      const reactionBanner = q.givenElements ? this._renderGivenElementsStrip(q.givenElements) : '';
      area.innerHTML = `
        ${reactionBanner}
        <div class="mcq-grid">
          ${q.options
            .map(
              (opt, idx) => `
              <button type="button" class="mcq-option" data-idx="${idx}">
                <span class="mcq-letter">${letters[idx]}</span>
                <span class="mcq-text">${opt}</span>
              </button>`
            )
            .join('')}
        </div>
      `;

      area.querySelectorAll('.mcq-option').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (this.answeredCurrent) return;
          this.selectedMcqIndex = Number(btn.dataset.idx);
          area.querySelectorAll('.mcq-option').forEach((b) => b.classList.toggle('selected', b === btn));
          submitBtn.disabled = false;
        });
      });
    }

    _mountTablePick(area, q, submitBtn) {
      submitBtn.disabled = true;
      area.innerHTML = `
        <div class="table-pick-status">
          Selected Element: <strong id="pick-selected-label">None yet — click a tile below</strong>
        </div>
        <div id="quiz-ptable-pick"></div>
      `;
      const lbl = area.querySelector('#pick-selected-label');
      const mount = area.querySelector('#quiz-ptable-pick');

      this.quizPtable = new window.ChemLab.PeriodicTableView(mount, {
        draggable: false,
        showControls: false,
        showHoverBar: false,
        compact: true,
        hideNames: Boolean(q.hideNames),
        hideNumbers: Boolean(q.hideNumbers),
        onSelect: (el) => {
          if (this.answeredCurrent) return;
          this.selectedTableSymbol = el.symbol;
          this.quizPtable.clearTileMarks();
          this.quizPtable.markTile(el.symbol, 'quiz-selected');
          lbl.textContent = q.hideNumbers
            ? el.symbol
            : q.hideNames
            ? `${el.symbol} (#${el.number})`
            : `${el.name} (${el.symbol}, #${el.number})`;
          submitBtn.disabled = false;
        }
      });
    }

    _mountBuilder(area, q, submitBtn) {
      submitBtn.disabled = true;
      area.innerHTML = `
        <div class="quiz-builder-wrap">
          <div class="quiz-chamber-bar">
            <span class="quiz-formula-live">Chamber: <strong id="quiz-live-formula">Empty</strong></span>
            <button type="button" class="btn-subtle danger" id="btn-quiz-clear">Clear Chamber</button>
          </div>
          <div class="quiz-chamber-box" id="quiz-chamber-mount"></div>
          <div class="quiz-ptable-box" id="quiz-builder-ptable"></div>
        </div>
      `;

      const liveFormula = area.querySelector('#quiz-live-formula');
      const chamberMount = area.querySelector('#quiz-chamber-mount');
      const ptableMount = area.querySelector('#quiz-builder-ptable');

      this.quizChamber = new window.ChemLab.SynthesisChamber(chamberMount, {
        width: 640,
        height: 215,
        showLonePairs: false,
        showAngles: false,
        quizMode: true,
        onChange: (analysis) => {
          const count = Object.values(analysis.composition).reduce((s, v) => s + v, 0);
          liveFormula.textContent = count > 0 ? analysis.formula : 'Empty';
          if (!this.answeredCurrent) {
            submitBtn.disabled = count === 0;
          }
        }
      });

      this.quizPtable = new window.ChemLab.PeriodicTableView(ptableMount, {
        draggable: true,
        showControls: false,
        showHoverBar: false,
        compact: true,
        hideNames: false,
        hideNumbers: false,
        onSelect: (el) => {
          if (this.answeredCurrent) return;
          this.quizChamber.addAtom(el.symbol);
        }
      });

      area.querySelector('#btn-quiz-clear').addEventListener('click', () => {
        if (this.answeredCurrent) return;
        this.quizChamber.clear();
      });
    }

    _submitCurrentAnswer(q) {
      if (this.answeredCurrent) return;
      this.answeredCurrent = true;

      let isCorrect = false;
      let userAnswerLabel = '';
      let correctAnswerLabel = '';

      if (q.type === 'mcq') {
        isCorrect = this.selectedMcqIndex === q.answerIndex;
        userAnswerLabel = q.options[this.selectedMcqIndex] || 'No answer';
        correctAnswerLabel = q.options[q.answerIndex];

        this.root.querySelectorAll('.mcq-option').forEach((btn) => {
          const idx = Number(btn.dataset.idx);
          btn.disabled = true;
          if (idx === q.answerIndex) btn.classList.add('correct');
          else if (idx === this.selectedMcqIndex && !isCorrect) btn.classList.add('wrong');
        });
      } else if (q.type === 'table-pick') {
        const pickedEl = window.ChemLab.ELEMENT_BY_SYMBOL[this.selectedTableSymbol];
        const targetEl = window.ChemLab.ELEMENT_BY_SYMBOL[q.targetSymbol];
        isCorrect = this.selectedTableSymbol === q.targetSymbol;
        userAnswerLabel = pickedEl ? `${pickedEl.name} (${pickedEl.symbol}, #${pickedEl.number})` : 'None';
        correctAnswerLabel = `${targetEl.name} (${targetEl.symbol}, #${targetEl.number})`;

        if (this.quizPtable) {
          this.quizPtable.setDisabled(true);
          this.quizPtable.clearTileMarks();
          this.quizPtable.markTile(q.targetSymbol, 'quiz-correct');
          if (!isCorrect && this.selectedTableSymbol) {
            this.quizPtable.markTile(this.selectedTableSymbol, 'quiz-wrong');
          }
        }
      } else if (q.type === 'builder') {
        const comp = this.quizChamber.getComposition();
        const userKey = window.ChemLab.makeFormulaKey(comp);
        const targetKey = window.ChemLab.makeFormulaKey(q.targetComposition);
        isCorrect = userKey === targetKey;
        userAnswerLabel = window.ChemLab.formatSubscriptFormula(comp) || 'Empty';
        correctAnswerLabel = `${q.targetName} (${q.targetFormula})`;

        this.quizChamber.setOption('interactive', false);
        if (this.quizPtable) this.quizPtable.setDisabled(true);
      }

      if (this.mode === 'standard') {
        this.results.push({
          question: q,
          isCorrect,
          userAnswerLabel,
          correctAnswerLabel
        });
      } else {
        const current = this.reviewQueue.shift();
        if (isCorrect) {
          this.reviewMastered++;
        } else {
          this.reviewQueue.push(current);
        }
      }

      const fb = this.root.querySelector('#quiz-feedback');
      fb.className = `quiz-feedback ${isCorrect ? 'is-correct' : 'is-wrong'}`;
      fb.innerHTML = `
        <div class="fb-header">
          <span class="fb-icon">${isCorrect ? '✓' : '✕'}</span>
          <strong>${
            isCorrect
              ? this.mode === 'review'
                ? 'Mastered! Great job!'
                : 'Correct!'
              : this.mode === 'review'
              ? 'Not quite yet — we’ll bring this one back to try again!'
              : `Not quite — Correct answer: ${correctAnswerLabel}`
          }</strong>
        </div>
        <p class="fb-explanation">${q.explanation}</p>
      `;

      this.root.querySelector('#btn-submit-answer').classList.add('hidden');
      this.root.querySelector('#btn-next-question').classList.remove('hidden');
    }

    _advance() {
      if (this.mode === 'standard') {
        this.currentIndex++;
        if (this.currentIndex >= this.questions.length) {
          this._renderResults();
        } else {
          this._renderQuestion();
        }
      } else {
        this._renderQuestion();
      }
    }

    _renderResults() {
      const total = this.results.length;
      const score = this.results.filter((r) => r.isCorrect).length;
      const missedCount = total - score;
      saveBestScore(score);
      if (this.callbacks.onScoreSaved) this.callbacks.onScoreSaved(score);

      const tier =
        score === total
          ? { title: 'Nobel-Level Chemist!', color: '#4ade80' }
          : score >= Math.ceil(total * 0.8)
          ? { title: 'Senior Lab Researcher', color: '#38bdf8' }
          : score >= Math.ceil(total * 0.6)
          ? { title: 'Rising Chemist', color: '#facc15' }
          : { title: 'Apprentice Explorer', color: '#fb923c' };

      const topicMap = {};
      this.results.forEach((r) => {
        const t = r.question.topic;
        if (!topicMap[t]) topicMap[t] = { right: 0, total: 0 };
        topicMap[t].total++;
        if (r.isCorrect) topicMap[t].right++;
      });

      const topicBars = Object.entries(topicMap)
        .map(([topic, stats]) => {
          const pct = Math.round((stats.right / stats.total) * 100);
          return `
            <div class="topic-row">
              <div class="topic-row-head">
                <span>${topic}</span>
                <strong>${stats.right}/${stats.total}</strong>
              </div>
              <div class="topic-bar-track">
                <div class="topic-bar-fill ${pct === 100 ? 'perfect' : pct === 0 ? 'weak' : ''}" style="width:${pct}%"></div>
              </div>
            </div>
          `;
        })
        .join('');

      const reviewItems = this.results
        .map((r, idx) => {
          const givenSummary = r.question.givenElements
            ? ` (${r.question.givenElements
                .map((g) => `${g.count} ${window.ChemLab.ELEMENT_BY_SYMBOL[g.symbol].name} [${g.symbol}]`)
                .join(' + ')})`
            : '';
          return `
          <div class="result-item ${r.isCorrect ? 'pass' : 'fail'}">
            <div class="result-item-head">
              <span class="result-num">Q${idx + 1}</span>
              <span class="result-status-icon">${r.isCorrect ? '✓' : '✕'}</span>
              <span class="result-q-text">${r.question.prompt}${givenSummary}</span>
            </div>
            <div class="result-item-details">
              <div><strong>Your answer:</strong> <span class="${r.isCorrect ? 'text-ok' : 'text-err'}">${r.userAnswerLabel}</span></div>
              ${!r.isCorrect ? `<div><strong>Correct answer:</strong> <span class="text-ok">${r.correctAnswerLabel}</span></div>` : ''}
              <p class="result-exp">${r.question.explanation}</p>
            </div>
          </div>
        `;
        })
        .join('');

      const circumference = 2 * Math.PI * 54;
      const offset = circumference * (1 - score / Math.max(1, total));
      const diffMeta = window.ChemLab.QUIZ_DIFFICULTIES.find((d) => d.id === this.selectedDifficulty);

      this.root.innerHTML = `
        <div class="quiz-results-shell">
          <div class="results-hero">
            <div class="score-ring-wrap">
              <svg class="score-ring" viewBox="0 0 128 128">
                <circle cx="64" cy="64" r="54" class="score-ring-bg"/>
                <circle cx="64" cy="64" r="54" class="score-ring-fg" style="stroke:${tier.color}; stroke-dasharray:${circumference}; stroke-dashoffset:${offset}"/>
              </svg>
              <div class="score-ring-text">
                <span class="score-big">${score}</span>
                <span class="score-of">/ ${total}</span>
              </div>
            </div>

            <div class="results-summary">
              <div class="comp-badges">
                <span class="pill pill-topic">${Math.round((score / Math.max(1, total)) * 100)}% Accuracy</span>
                ${diffMeta ? `<span class="pill pill-diff diff-${diffMeta.id}">${diffMeta.icon} ${diffMeta.label} Difficulty</span>` : ''}
                ${
                  this.lastQuizSource === 'ai'
                    ? '<span class="pill pill-ai">✨ 100% AI Generated</span>'
                    : this.lastQuizSource === 'hybrid'
                    ? `<span class="pill pill-ai">✨ ${this.lastAiCount} AI + Endless Bank</span>`
                    : '<span class="pill pill-type">♾️ Endless Non-Repeating Bank</span>'
                }
              </div>
              <h2>${tier.title}</h2>
              <p>${
                missedCount === 0
                  ? 'Flawless run! Try raising the difficulty or testing new chemistry categories.'
                  : `You got <strong>${score} out of ${total}</strong> right and missed <strong>${missedCount}</strong> ${
                      missedCount === 1 ? 'question' : 'questions'
                    }. Practice your missed questions with built-in concept hints to lock them in!`
              }</p>

              <div class="results-cta-row">
                ${
                  missedCount > 0
                    ? `<button type="button" class="btn-primary btn-review-wrong" id="btn-work-on-wrong">
                         🎯 Work on What You Got Wrong (${missedCount})
                       </button>`
                    : ''
                }
                <button type="button" class="btn-secondary" id="btn-retake-quiz">↻ Play Again (Same Settings)</button>
                <button type="button" class="btn-subtle" id="btn-edit-setup">⚙ Change Topics / Difficulty</button>
                <button type="button" class="btn-subtle" id="btn-go-lab">⚛ Molecule Lab</button>
              </div>
            </div>
          </div>

          <div class="results-grid">
            <div class="results-panel">
              <h3>Topic Mastery</h3>
              <div class="topic-list">${topicBars}</div>
            </div>
            <div class="results-panel">
              <h3>Question-by-Question Review</h3>
              <div class="result-items-list">${reviewItems}</div>
            </div>
          </div>
        </div>
      `;

      const wrongBtn = this.root.querySelector('#btn-work-on-wrong');
      if (wrongBtn) wrongBtn.addEventListener('click', () => this.startReviewWrong());

      this.root.querySelector('#btn-retake-quiz').addEventListener('click', () => this.startNewQuiz());
      this.root.querySelector('#btn-edit-setup').addEventListener('click', () => this.openSetup(1));
      this.root.querySelector('#btn-go-lab').addEventListener('click', () => {
        if (this.callbacks.onOpenLab) this.callbacks.onOpenLab();
      });
    }

    _renderReviewComplete() {
      this.root.innerHTML = `
        <div class="review-complete-card">
          <div class="celebrate-icon">🏆</div>
          <h2>All ${this.reviewTotal} Missed ${this.reviewTotal === 1 ? 'Question' : 'Questions'} Mastered!</h2>
          <p>Awesome persistence! You worked through every concept you missed and answered each one accurately. Ready for another round or a harder difficulty?</p>
          <div class="results-cta-row center">
            <button type="button" class="btn-primary" id="btn-fresh-quiz">Play Again (Same Settings)</button>
            <button type="button" class="btn-secondary" id="btn-change-opts">⚙ Change Topics / Difficulty</button>
            <button type="button" class="btn-subtle" id="btn-back-lab">Open Molecule Lab</button>
          </div>
        </div>
      `;

      this.root.querySelector('#btn-fresh-quiz').addEventListener('click', () => this.startNewQuiz());
      this.root.querySelector('#btn-change-opts').addEventListener('click', () => this.openSetup(1));
      this.root.querySelector('#btn-back-lab').addEventListener('click', () => {
        if (this.callbacks.onOpenLab) this.callbacks.onOpenLab();
      });
    }
  }

  window.ChemLab.QuizController = QuizController;
})();
