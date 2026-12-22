(function () {
  window.ChemLab = window.ChemLab || {};

  async function apiRequest(url, options) {
    const opts = Object.assign({ headers: { 'Content-Type': 'application/json' } }, options || {});
    let res;
    try {
      res = await fetch(url, opts);
    } catch (_) {
      throw new Error('Could not reach the ElemixLab group server. Make sure ElemixLab is opened via its local server (server.py).');
    }
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(payload.error || `Server error (${res.status})`);
    }
    return payload;
  }

  class GroupQuizController {
    constructor(rootEl, callbacks) {
      this.root = rootEl;
      this.callbacks = callbacks || {};

      // Host setup draft
      this.hostCategories = new Set(window.ChemLab.QUIZ_CATEGORIES.map((c) => c.id));
      this.hostDifficulty = 'mixed';
      this.hostName = 'Host';
      this.hostMode = 'play'; // 'play' | 'leaderboard'
      this.questionMode = 'same'; // 'same' | 'different'

      // Active room session
      this.roomCode = null;
      this.hostToken = null;
      this.playerId = null;
      this.room = null;
      this.pollTimer = null;
      this.uiTickTimer = null;
      this.lastSyncAt = 0;

      // Active round UI state (prevents re-rendering question while typing/building)
      this.renderedPhase = null; // 'lobby' | 'playing-q-N' | 'leaderboard-q-N' | 'finished'
      this.answeredQuestionIdx = null;
      this.timedOutQuestionIdx = null;
      this.lastPersonalFeedback = null;
      this.selectedMcqIndex = null;
      this.selectedTableSymbol = null;
      this.quizChamber = null;
      this.quizPtable = null;
    }

    stopPolling() {
      if (this.pollTimer) {
        clearInterval(this.pollTimer);
        this.pollTimer = null;
      }
      if (this.uiTickTimer) {
        clearInterval(this.uiTickTimer);
        this.uiTickTimer = null;
      }
    }

    leaveRoom() {
      this.stopPolling();
      this.roomCode = null;
      this.hostToken = null;
      this.playerId = null;
      this.room = null;
      this.renderedPhase = null;
      this.answeredQuestionIdx = null;
      this.timedOutQuestionIdx = null;
      this.lastPersonalFeedback = null;
    }

    // =========================================================
    // GROUP ENTRY: HOST vs JOIN
    // =========================================================
    openGroupMenu() {
      this.leaveRoom();
      this.root.innerHTML = `
        <div class="quiz-setup-shell">
          <div class="setup-top-back">
            <button type="button" class="btn-subtle" id="btn-back-solo-group">← Back to Solo / Group</button>
          </div>

          <div class="quiz-mode-hero">
            <div class="hero-kicker">MULTIPLAYER GROUP QUIZ</div>
            <h2>Host a Room or Join with a Code</h2>
            <p>Play live together with friends or classmates. Everyone answers each question before the game moves on to the next one!</p>
          </div>

          <div class="choice-pair-grid">
            <button type="button" class="choice-hero-card choice-host" id="btn-group-host">
              <div class="choice-icon">🎙️</div>
              <h3>Host a Group</h3>
              <p>Choose the chemistry topics &amp; difficulty, get a 6-character join code, choose whether to play or display the live leaderboard, and pick same or different questions.</p>
              <span class="choice-cta">Host a Game →</span>
            </button>

            <button type="button" class="choice-hero-card choice-join" id="btn-group-join">
              <div class="choice-icon">🚪</div>
              <h3>Join a Group</h3>
              <p>Already have a 6-character room code from your host? Enter your name and code to jump into the lobby and compete on the leaderboard.</p>
              <span class="choice-cta">Enter Room Code →</span>
            </button>
          </div>
        </div>
      `;

      this.root.querySelector('#btn-back-solo-group').addEventListener('click', () => {
        if (this.callbacks.onBackToModeSelect) this.callbacks.onBackToModeSelect();
      });
      this.root.querySelector('#btn-group-host').addEventListener('click', () => this._renderHostStepTopics());
      this.root.querySelector('#btn-group-join').addEventListener('click', () => this._renderJoinForm());
    }

    // =========================================================
    // HOST SETUP STEP 1: TOPICS
    // =========================================================
    _renderHostStepTopics() {
      const cats = window.ChemLab.QUIZ_CATEGORIES;
      const count = this.hostCategories.size;

      this.root.innerHTML = `
        <div class="quiz-setup-shell">
          <div class="setup-stepper">
            <span class="step-pill active"><span class="step-num">1</span> Topics</span>
            <span class="step-arrow">→</span>
            <span class="step-pill"><span class="step-num">2</span> Difficulty</span>
            <span class="step-arrow">→</span>
            <span class="step-pill"><span class="step-num">3</span> Room Code &amp; Lobby</span>
          </div>

          <div class="quiz-setup-card">
            <div class="setup-header">
              <div>
                <h2>Host Setup: Choose Quiz Topics</h2>
                <p>Select what your group will be quizzed on before picking the difficulty and generating your 6-character join code.</p>
              </div>
              <div class="setup-quick-actions">
                <span class="setup-count-pill" id="host-cat-count">${count} of ${cats.length} selected</span>
                <button type="button" class="btn-subtle" id="btn-host-all">Select All</button>
                <button type="button" class="btn-subtle" id="btn-host-clear">Clear</button>
              </div>
            </div>

            <div class="category-select-grid" id="host-cat-grid">
              ${cats
                .map((cat) => {
                  const on = this.hostCategories.has(cat.id);
                  return `
                    <button type="button" class="cat-choice-card ${on ? 'selected' : ''}" data-cat-id="${cat.id}" aria-pressed="${on}">
                      <div class="cat-choice-top">
                        <span class="cat-choice-icon">${cat.icon}</span>
                        <span class="cat-choice-check">${on ? '✓' : ''}</span>
                      </div>
                      <div class="cat-choice-title">${cat.label}</div>
                      <div class="cat-choice-desc">${cat.description}</div>
                    </button>
                  `;
                })
                .join('')}
            </div>

            <div class="setup-footer">
              <button type="button" class="btn-secondary" id="btn-host-back-menu">← Back</button>
              <button type="button" class="btn-primary" id="btn-host-next-diff" ${count === 0 ? 'disabled' : ''}>
                Next: Choose Difficulty →
              </button>
            </div>
          </div>
        </div>
      `;

      const grid = this.root.querySelector('#host-cat-grid');
      const countBadge = this.root.querySelector('#host-cat-count');
      const nextBtn = this.root.querySelector('#btn-host-next-diff');

      const sync = () => {
        const n = this.hostCategories.size;
        countBadge.textContent = `${n} of ${cats.length} selected`;
        nextBtn.disabled = n === 0;
        grid.querySelectorAll('.cat-choice-card').forEach((card) => {
          const on = this.hostCategories.has(card.dataset.catId);
          card.classList.toggle('selected', on);
          card.setAttribute('aria-pressed', String(on));
          card.querySelector('.cat-choice-check').textContent = on ? '✓' : '';
        });
      };

      grid.addEventListener('click', (e) => {
        const card = e.target.closest('.cat-choice-card');
        if (!card) return;
        const id = card.dataset.catId;
        if (this.hostCategories.has(id)) this.hostCategories.delete(id);
        else this.hostCategories.add(id);
        sync();
      });

      this.root.querySelector('#btn-host-all').addEventListener('click', () => {
        cats.forEach((c) => this.hostCategories.add(c.id));
        sync();
      });
      this.root.querySelector('#btn-host-clear').addEventListener('click', () => {
        this.hostCategories.clear();
        sync();
      });
      this.root.querySelector('#btn-host-back-menu').addEventListener('click', () => this.openGroupMenu());
      nextBtn.addEventListener('click', () => {
        if (this.hostCategories.size > 0) this._renderHostStepDifficulty();
      });
    }

    // =========================================================
    // HOST SETUP STEP 2: DIFFICULTY -> CREATE ROOM
    // =========================================================
    _renderHostStepDifficulty() {
      const diffs = window.ChemLab.QUIZ_DIFFICULTIES;
      const chosenCats = window.ChemLab.QUIZ_CATEGORIES.filter((c) => this.hostCategories.has(c.id));

      this.root.innerHTML = `
        <div class="quiz-setup-shell">
          <div class="setup-stepper">
            <button type="button" class="step-pill done" id="host-step-back-topics">
              <span class="step-num">✓</span> Topics (${chosenCats.length})
            </button>
            <span class="step-arrow">→</span>
            <span class="step-pill active"><span class="step-num">2</span> Difficulty</span>
            <span class="step-arrow">→</span>
            <span class="step-pill"><span class="step-num">3</span> Room Code &amp; Lobby</span>
          </div>

          <div class="quiz-setup-card">
            <div class="setup-header">
              <div>
                <h2>Host Setup: Choose Difficulty</h2>
                <p>Select the difficulty for your group quiz, then create your room to get the 6-character code.</p>
              </div>
            </div>

            <div class="chosen-topics-strip">
              <span class="chosen-topics-label">Selected Topics:</span>
              ${chosenCats.map((c) => `<span class="pill pill-topic">${c.icon} ${c.label}</span>`).join('')}
            </div>

            <div class="difficulty-select-grid" id="host-diff-grid">
              ${diffs
                .map((d) => {
                  const on = this.hostDifficulty === d.id;
                  return `
                    <button type="button" class="diff-choice-card ${on ? 'selected' : ''}" data-diff-id="${d.id}" style="--diff-color:${d.color}" aria-pressed="${on}">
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

            <div class="group-error hidden" id="host-create-error"></div>

            <div class="setup-footer">
              <button type="button" class="btn-secondary" id="btn-host-back-topics">← Back to Topics</button>
              <button type="button" class="btn-primary" id="btn-create-room">Create Room &amp; Get Join Code →</button>
            </div>
          </div>
        </div>
      `;

      const grid = this.root.querySelector('#host-diff-grid');
      grid.addEventListener('click', (e) => {
        const card = e.target.closest('.diff-choice-card');
        if (!card) return;
        this.hostDifficulty = card.dataset.diffId;
        grid.querySelectorAll('.diff-choice-card').forEach((c) => {
          const on = c.dataset.diffId === this.hostDifficulty;
          c.classList.toggle('selected', on);
          c.setAttribute('aria-pressed', String(on));
        });
      });

      this.root.querySelector('#btn-host-back-topics').addEventListener('click', () => this._renderHostStepTopics());
      this.root.querySelector('#host-step-back-topics').addEventListener('click', () => this._renderHostStepTopics());

      const createBtn = this.root.querySelector('#btn-create-room');
      const errBox = this.root.querySelector('#host-create-error');

      createBtn.addEventListener('click', async () => {
        createBtn.disabled = true;
        createBtn.textContent = 'Creating Room...';
        errBox.classList.add('hidden');
        try {
          const res = await apiRequest('/api/rooms', {
            method: 'POST',
            body: JSON.stringify({
              categories: Array.from(this.hostCategories),
              difficulty: this.hostDifficulty,
              hostName: this.hostName,
              hostMode: this.hostMode,
              questionMode: this.questionMode
            })
          });
          this.roomCode = res.code;
          this.hostToken = res.hostToken;
          this.playerId = res.playerId;
          this.room = res.room;
          this.lastSyncAt = performance.now();
          this.renderedPhase = null;
          this._renderRoomState();
          this._startPolling();
        } catch (err) {
          errBox.textContent = err.message;
          errBox.classList.remove('hidden');
          createBtn.disabled = false;
          createBtn.textContent = 'Create Room & Get Join Code →';
        }
      });
    }

    // =========================================================
    // JOIN GROUP FORM
    // =========================================================
    _renderJoinForm() {
      this.root.innerHTML = `
        <div class="quiz-setup-shell narrow-shell">
          <div class="setup-top-back">
            <button type="button" class="btn-subtle" id="btn-join-back">← Back to Host / Join</button>
          </div>

          <div class="quiz-setup-card join-card">
            <div class="join-header">
              <div class="choice-icon">🚪</div>
              <h2>Join a Hosted Group</h2>
              <p>Enter your name and the 6-character code from your host to join their live chemistry quiz.</p>
            </div>

            <form id="join-room-form" class="join-form">
              <label class="form-field">
                <span>Your Name</span>
                <input type="text" id="join-name-input" class="text-input" placeholder="e.g. Alex" maxlength="24" required autocomplete="off" />
              </label>

              <label class="form-field">
                <span>6-Character Room Code</span>
                <input type="text" id="join-code-input" class="text-input code-input" placeholder="e.g. A7K4M9" maxlength="6" required autocomplete="off" />
              </label>

              <div class="group-error hidden" id="join-error"></div>

              <button type="submit" class="btn-primary full-width-btn" id="btn-submit-join">Join Group →</button>
            </form>
          </div>
        </div>
      `;

      const form = this.root.querySelector('#join-room-form');
      const nameInput = this.root.querySelector('#join-name-input');
      const codeInput = this.root.querySelector('#join-code-input');
      const errBox = this.root.querySelector('#join-error');
      const submitBtn = this.root.querySelector('#btn-submit-join');

      this.root.querySelector('#btn-join-back').addEventListener('click', () => this.openGroupMenu());

      codeInput.addEventListener('input', () => {
        codeInput.value = codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      });

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = nameInput.value.trim();
        const code = codeInput.value.trim().toUpperCase();
        if (!name || code.length !== 6) {
          errBox.textContent = 'Please enter both your name and a valid 6-character room code.';
          errBox.classList.remove('hidden');
          return;
        }
        submitBtn.disabled = true;
        submitBtn.textContent = 'Joining...';
        errBox.classList.add('hidden');
        try {
          const res = await apiRequest(`/api/rooms/${encodeURIComponent(code)}/join`, {
            method: 'POST',
            body: JSON.stringify({ name })
          });
          this.roomCode = code;
          this.hostToken = null;
          this.playerId = res.playerId;
          this.room = res.room;
          this.lastSyncAt = performance.now();
          this.renderedPhase = null;
          this._renderRoomState();
          this._startPolling();
        } catch (err) {
          errBox.textContent = err.message;
          errBox.classList.remove('hidden');
          submitBtn.disabled = false;
          submitBtn.textContent = 'Join Group →';
        }
      });
    }

    // =========================================================
    // POLLING & STATE ROUTER
    // =========================================================
    _startPolling() {
      this.stopPolling();
      this.pollTimer = setInterval(() => this._pollOnce(), 800);
      this.uiTickTimer = setInterval(() => this._tickRoundTimer(), 100);
    }

    async _pollOnce() {
      if (!this.roomCode) return;
      try {
        const params = new URLSearchParams();
        if (this.playerId) params.set('playerId', this.playerId);
        if (this.hostToken) params.set('hostToken', this.hostToken);
        const res = await apiRequest(`/api/rooms/${encodeURIComponent(this.roomCode)}?${params.toString()}`);
        this.room = res.room;
        this.lastSyncAt = performance.now();
        this._renderRoomState();
      } catch (_) {
        // Keep polling gently on transient blips
      }
    }

    _getClientTiming() {
      const r = this.room;
      if (!r || r.status !== 'playing') return null;
      const dtMs = Math.max(0, performance.now() - (this.lastSyncAt || performance.now()));
      if (r.roundPhase === 'round_complete' || r.allAnswered) {
        return { phase: 'round_complete', readingMs: 0, answerMs: 0, maxPts: 0 };
      }

      const readDur = (r.readingDurationSec || 5) * 1000;
      const ansDur = (r.answerDurationSec || 30) * 1000;
      let readingMs = Math.max(0, (r.readingRemainingMs || 0) - dtMs);
      let answerMs = r.answerRemainingMs != null ? r.answerRemainingMs : ansDur;

      if (r.roundPhase === 'reading') {
        if (readingMs > 0) {
          return { phase: 'reading', readingMs, answerMs: ansDur, maxPts: r.maxQuestionPoints || 100, readDur, ansDur };
        }
        // Smoothly transitioned from reading -> answering between polls!
        const overflow = dtMs - (r.readingRemainingMs || 0);
        answerMs = Math.max(0, ansDur - Math.max(0, overflow));
      } else {
        answerMs = Math.max(0, answerMs - dtMs);
      }

      const ansElapsedSec = Math.max(0, (ansDur - answerMs) / 1000);
      const maxPts = Math.max(0, (r.maxQuestionPoints || 100) - (r.pointsPenaltyPerSec || 3) * Math.floor(ansElapsedSec));
      return { phase: answerMs <= 0 ? 'timeout' : 'answering', readingMs: 0, answerMs, maxPts, readDur, ansDur };
    }

    _tickRoundTimer() {
      const r = this.room;
      if (!r || r.status !== 'playing') return;
      const t = this._getClientTiming();
      if (!t) return;

      const timerBanner = this.root.querySelector('#round-timer-banner');
      const timerLabel = this.root.querySelector('#round-timer-label');
      const timerPts = this.root.querySelector('#round-timer-pts');
      const timerFill = this.root.querySelector('#round-timer-fill');
      const interactiveArea = this.root.querySelector('#group-interactive-area');
      const submitBtn = this.root.querySelector('#btn-group-submit');

      if (!timerBanner || !timerLabel || !timerFill) return;

      const alreadyAnswered = this.answeredQuestionIdx === r.questionIndex;

      if (t.phase === 'reading') {
        const secs = Math.max(1, Math.ceil(t.readingMs / 1000));
        const pct = Math.round((t.readingMs / (t.readDur || 5000)) * 100);
        timerBanner.className = 'round-timer-banner phase-reading';
        timerLabel.textContent = `📖 Read the question — Answering opens in ${secs}s`;
        if (timerPts) timerPts.textContent = `Up to ${r.maxQuestionPoints || 100} pts (−${r.pointsPenaltyPerSec || 3}/sec)`;
        timerFill.style.width = `${pct}%`;
        if (interactiveArea) interactiveArea.classList.add('reading-locked');
        if (submitBtn && !alreadyAnswered) {
          submitBtn.disabled = true;
          submitBtn.textContent = `Read Question (${secs}s)...`;
        }
      } else if (t.phase === 'answering') {
        const secs = Math.max(0, Math.ceil(t.answerMs / 1000));
        const pct = Math.round((t.answerMs / (t.ansDur || 30000)) * 100);
        const urgency = secs <= 5 ? 'phase-urgent' : secs <= 10 ? 'phase-warn' : 'phase-answering';
        timerBanner.className = `round-timer-banner ${urgency}`;
        timerLabel.textContent = alreadyAnswered
          ? `✓ Answer locked in • ${secs}s left on round clock`
          : `⏱ Time left: ${secs}s`;
        if (timerPts) {
          timerPts.textContent = alreadyAnswered ? 'Waiting for group...' : `⚡ ${t.maxPts} pts available`;
        }
        timerFill.style.width = `${pct}%`;

        if (interactiveArea && !alreadyAnswered) {
          interactiveArea.classList.remove('reading-locked');
        }
        if (submitBtn && !alreadyAnswered && submitBtn.textContent.startsWith('Read Question')) {
          submitBtn.textContent = 'Lock In Answer';
          submitBtn.disabled = !this._hasCurrentSelection();
        }
      } else if (t.phase === 'timeout' || t.phase === 'round_complete') {
        timerBanner.className = 'round-timer-banner phase-done';
        timerLabel.textContent = r.allAnswered ? '✨ Everyone answered!' : '⏱ Time’s up!';
        if (timerPts) timerPts.textContent = r.allAnswered ? 'Next question coming up...' : '+0 pts for unanswered';
        timerFill.style.width = '0%';

        // If active player didn't answer before timeout, lock inputs & show timeout feedback
        if (!this._isHostLeaderboardOnly() && !alreadyAnswered && this.timedOutQuestionIdx !== r.questionIndex) {
          this.timedOutQuestionIdx = r.questionIndex;
          if (interactiveArea) interactiveArea.classList.add('reading-locked');
          if (submitBtn) submitBtn.classList.add('hidden');
          const fb = this.root.querySelector('#group-feedback');
          if (fb) {
            fb.className = 'quiz-feedback is-wrong';
            fb.innerHTML = `
              <div class="fb-header">
                <span class="fb-icon">⏱</span>
                <strong>Time’s up! (+0 pts)</strong>
              </div>
              <p class="fb-explanation">The 30-second timer expired before you locked in an answer. Moving to the next question...</p>
            `;
          }
          const waitPanel = this.root.querySelector('#group-wait-panel');
          if (waitPanel) waitPanel.classList.remove('hidden');
        }
      }
    }

    _hasCurrentSelection() {
      const q = this.room && this.room.currentQuestion;
      if (!q) return false;
      if (q.type === 'mcq') return this.selectedMcqIndex !== null;
      if (q.type === 'table-pick') return this.selectedTableSymbol !== null;
      if (q.type === 'builder' && this.quizChamber) {
        return Object.values(this.quizChamber.getComposition()).reduce((s, v) => s + v, 0) > 0;
      }
      return false;
    }

    _isHostLeaderboardOnly() {
      return Boolean(this.hostToken && this.room && this.room.hostMode === 'leaderboard');
    }

    _renderRoomState() {
      const r = this.room;
      if (!r) return;

      if (r.status === 'lobby') {
        const phase = this.hostToken ? 'host-lobby' : 'player-lobby';
        if (this.renderedPhase !== phase) {
          this.renderedPhase = phase;
          this.answeredQuestionIdx = null;
          this.lastPersonalFeedback = null;
          if (this.hostToken) this._renderHostLobbyFull();
          else this._renderPlayerLobbyFull();
        } else {
          this._patchLobbyLive();
        }
        return;
      }

      if (r.status === 'playing') {
        if (this._isHostLeaderboardOnly()) {
          const phase = `host-lb-q-${r.questionIndex}`;
          if (this.renderedPhase !== phase) {
            this.renderedPhase = phase;
            this._renderHostLeaderboardScreen();
          } else {
            this._patchHostLeaderboardLive();
          }
        } else {
          const phase = `play-q-${r.questionIndex}`;
          if (this.renderedPhase !== phase) {
            this.renderedPhase = phase;
            this.answeredQuestionIdx = null;
            this.timedOutQuestionIdx = null;
            this.lastPersonalFeedback = null;
            this._renderActivePlayerQuestion();
          } else {
            this._patchActivePlayerWaitStatus();
          }
        }
        this._tickRoundTimer();
        return;
      }

      if (r.status === 'finished') {
        const phase = 'finished';
        if (this.renderedPhase !== phase) {
          this.renderedPhase = phase;
          this._renderGroupResults();
        }
      }
    }

    // =========================================================
    // STEP 3: HOST LOBBY (CODE + OPTIONS + LIVE ROSTER)
    // =========================================================
    _renderHostLobbyFull() {
      const r = this.room;
      const diffMeta = window.ChemLab.QUIZ_DIFFICULTIES.find((d) => d.id === r.difficulty);
      const topicLabels = window.ChemLab.QUIZ_CATEGORIES.filter((c) => r.categories.includes(c.id));

      this.root.innerHTML = `
        <div class="quiz-setup-shell">
          <div class="setup-stepper">
            <span class="step-pill done"><span class="step-num">✓</span> Topics (${topicLabels.length})</span>
            <span class="step-arrow">→</span>
            <span class="step-pill done"><span class="step-num">✓</span> ${diffMeta ? diffMeta.label : r.difficulty}</span>
            <span class="step-arrow">→</span>
            <span class="step-pill active"><span class="step-num">3</span> Room Code &amp; Lobby</span>
          </div>

          <div class="lobby-grid">
            <div class="quiz-setup-card lobby-code-panel">
              <div class="lobby-kicker">SHARE THIS 6-CHARACTER JOIN CODE</div>
              <div class="room-code-display" id="lobby-room-code">${r.code}</div>
              <div class="code-actions-row">
                <button type="button" class="btn-primary" id="btn-copy-code">📋 Copy Code</button>
                <span class="copy-hint">Players click <strong>Quiz → Group → Join</strong> and paste this code</span>
              </div>

              <div class="lobby-options-section">
                <div class="lobby-opt-group">
                  <div class="lobby-opt-title">Host Role</div>
                  <div class="segmented-cards" id="host-mode-choices">
                    <button type="button" class="seg-card ${r.hostMode === 'play' ? 'selected' : ''}" data-hmode="play">
                      <strong>🎮 Play in the Game</strong>
                      <small>Answer questions alongside your group</small>
                    </button>
                    <button type="button" class="seg-card ${r.hostMode === 'leaderboard' ? 'selected' : ''}" data-hmode="leaderboard">
                      <strong>🏆 Leaderboard Only</strong>
                      <small>Host &amp; display the live scoreboard</small>
                    </button>
                  </div>

                  <div class="host-name-row ${r.hostMode === 'play' ? '' : 'hidden'}" id="host-name-row">
                    <label class="inline-field">
                      <span>Your Player Name:</span>
                      <input type="text" id="host-name-input" class="text-input compact-input" value="${r.hostName}" maxlength="24" />
                    </label>
                  </div>
                </div>

                <div class="lobby-opt-group">
                  <div class="lobby-opt-title">Question Distribution</div>
                  <div class="segmented-cards" id="question-mode-choices">
                    <button type="button" class="seg-card ${r.questionMode === 'same' ? 'selected' : ''}" data-qmode="same">
                      <strong>📋 Same Question for All</strong>
                      <small>Everyone answers the exact same question each round</small>
                    </button>
                    <button type="button" class="seg-card ${r.questionMode === 'different' ? 'selected' : ''}" data-qmode="different">
                      <strong>🎲 Different Questions</strong>
                      <small>Each player gets their own unique questions</small>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div class="quiz-setup-card lobby-roster-panel">
              <div class="roster-header">
                <h3>Joined Players</h3>
                <span class="setup-count-pill" id="lobby-player-count">0 active</span>
              </div>

              <div class="chosen-topics-strip compact-strip">
                ${diffMeta ? `<span class="pill pill-diff diff-${diffMeta.id}">${diffMeta.icon} ${diffMeta.label}</span>` : ''}
                ${topicLabels.map((c) => `<span class="pill pill-topic">${c.icon} ${c.label}</span>`).join('')}
              </div>

              <div class="roster-list" id="lobby-roster-list"></div>

              <div class="bot-sim-row">
                <button type="button" class="btn-subtle" id="btn-sim-fill-5" title="Add simulated AI players up to 5 total players">🤖 Fill 5 Players (Sim)</button>
                <button type="button" class="btn-subtle" id="btn-sim-add-1" title="Add 1 simulated AI player">+1 Bot</button>
                <button type="button" class="btn-subtle danger" id="btn-sim-clear" title="Remove simulated bots">Clear Bots</button>
              </div>

              <div class="group-error hidden" id="lobby-start-error"></div>

              <div class="lobby-start-footer">
                <button type="button" class="btn-primary full-width-btn" id="btn-start-group-game">🚀 Start Group Game →</button>
                <button type="button" class="btn-subtle danger full-width-btn" id="btn-cancel-room">Close Room</button>
              </div>
            </div>
          </div>
        </div>
      `;

      // Copy code button
      const copyBtn = this.root.querySelector('#btn-copy-code');
      copyBtn.addEventListener('click', () => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(this.roomCode).catch(() => {});
        }
        copyBtn.textContent = '✓ Code Copied!';
        setTimeout(() => {
          copyBtn.textContent = '📋 Copy Code';
        }, 1800);
      });

      // Host role toggle
      const hostModeBox = this.root.querySelector('#host-mode-choices');
      const hostNameRow = this.root.querySelector('#host-name-row');
      hostModeBox.addEventListener('click', async (e) => {
        const btn = e.target.closest('button[data-hmode]');
        if (!btn) return;
        const nextMode = btn.dataset.hmode;
        this.hostMode = nextMode;
        hostModeBox.querySelectorAll('.seg-card').forEach((c) => c.classList.toggle('selected', c === btn));
        hostNameRow.classList.toggle('hidden', nextMode !== 'play');
        await this._pushHostSettings({ hostMode: nextMode });
      });

      // Host display name debounce
      const hostNameInput = this.root.querySelector('#host-name-input');
      let nameTimer = null;
      hostNameInput.addEventListener('input', () => {
        clearTimeout(nameTimer);
        this.hostName = hostNameInput.value.trim() || 'Host';
        nameTimer = setTimeout(() => this._pushHostSettings({ hostName: this.hostName }), 350);
      });

      // Question mode toggle
      const qModeBox = this.root.querySelector('#question-mode-choices');
      qModeBox.addEventListener('click', async (e) => {
        const btn = e.target.closest('button[data-qmode]');
        if (!btn) return;
        const nextQMode = btn.dataset.qmode;
        this.questionMode = nextQMode;
        qModeBox.querySelectorAll('.seg-card').forEach((c) => c.classList.toggle('selected', c === btn));
        await this._pushHostSettings({ questionMode: nextQMode });
      });

      // Start game
      const startBtn = this.root.querySelector('#btn-start-group-game');
      const errBox = this.root.querySelector('#lobby-start-error');
      startBtn.addEventListener('click', async () => {
        errBox.classList.add('hidden');
        startBtn.disabled = true;
        startBtn.textContent = '✨ Generating Fresh Questions...';
        try {
          const actives = (this.room.players || []).filter((p) => p.isPlaying);
          const qConfig = {
            categories: this.room.categories,
            difficulty: this.room.difficulty,
            count: 10
          };
          const genFn =
            typeof window.ChemLab.generateEndlessQuiz === 'function'
              ? (cfg) => window.ChemLab.generateEndlessQuiz(cfg).then((r) => r.questions)
              : (cfg) => Promise.resolve(window.ChemLab.generateQuiz(cfg));

          let sharedQuestions = [];
          const playerQuestions = {};
          if (this.room.questionMode === 'same') {
            sharedQuestions = await genFn(qConfig);
          } else {
            const perPlayerSets = await Promise.all(actives.map(() => genFn(qConfig)));
            actives.forEach((p, idx) => {
              playerQuestions[p.id] = perPlayerSets[idx];
            });
          }

          startBtn.textContent = 'Launching Room...';
          const res = await apiRequest(`/api/rooms/${encodeURIComponent(this.roomCode)}/start`, {
            method: 'POST',
            body: JSON.stringify({
              hostToken: this.hostToken,
              sharedQuestions,
              playerQuestions
            })
          });
          this.room = res.room;
          this.lastSyncAt = performance.now();
          this._renderRoomState();
        } catch (err) {
          errBox.textContent = err.message;
          errBox.classList.remove('hidden');
          startBtn.disabled = false;
          startBtn.textContent = '🚀 Start Group Game →';
        }
      });

      this.root.querySelector('#btn-cancel-room').addEventListener('click', () => this.openGroupMenu());

      const callBots = async (mode, count) => {
        try {
          const res = await apiRequest(`/api/rooms/${encodeURIComponent(this.roomCode)}/bots`, {
            method: 'POST',
            body: JSON.stringify({ hostToken: this.hostToken, mode, count })
          });
          this.room = res.room;
          this._patchLobbyLive();
        } catch (_) {}
      };
      this.root.querySelector('#btn-sim-fill-5').addEventListener('click', () => callBots('fill', 5));
      this.root.querySelector('#btn-sim-add-1').addEventListener('click', () => callBots('add', 1));
      this.root.querySelector('#btn-sim-clear').addEventListener('click', () => callBots('clear', 0));

      this._patchLobbyLive();
    }

    async _pushHostSettings(patch) {
      if (!this.roomCode || !this.hostToken) return;
      try {
        const res = await apiRequest(`/api/rooms/${encodeURIComponent(this.roomCode)}/settings`, {
          method: 'POST',
          body: JSON.stringify(Object.assign({ hostToken: this.hostToken }, patch))
        });
        this.room = res.room;
        this._patchLobbyLive();
      } catch (_) {}
    }

    // =========================================================
    // PLAYER WAITING ROOM LOBBY
    // =========================================================
    _renderPlayerLobbyFull() {
      const r = this.room;
      const diffMeta = window.ChemLab.QUIZ_DIFFICULTIES.find((d) => d.id === r.difficulty);
      const topicLabels = window.ChemLab.QUIZ_CATEGORIES.filter((c) => r.categories.includes(c.id));

      this.root.innerHTML = `
        <div class="quiz-setup-shell narrow-shell">
          <div class="quiz-setup-card waiting-card">
            <div class="waiting-pulse">⏳</div>
            <div class="pill pill-topic">Room Code: ${r.code}</div>
            <h2>You’re in the Lobby!</h2>
            <p class="waiting-sub" id="player-lobby-meta">Waiting for the host to start the game...</p>

            <div class="chosen-topics-strip compact-strip">
              ${diffMeta ? `<span class="pill pill-diff diff-${diffMeta.id}">${diffMeta.icon} ${diffMeta.label}</span>` : ''}
              <span class="pill pill-type" id="player-lobby-qmode">${
                r.questionMode === 'same' ? '📋 Same Question for All' : '🎲 Different Questions'
              }</span>
              ${topicLabels.map((c) => `<span class="pill pill-topic">${c.icon} ${c.label}</span>`).join('')}
            </div>

            <div class="roster-header">
              <h3>Players in Room</h3>
              <span class="setup-count-pill" id="lobby-player-count">0 active</span>
            </div>
            <div class="roster-list" id="lobby-roster-list"></div>

            <div class="setup-footer">
              <button type="button" class="btn-subtle danger" id="btn-leave-lobby">Leave Room</button>
            </div>
          </div>
        </div>
      `;

      this.root.querySelector('#btn-leave-lobby').addEventListener('click', () => this.openGroupMenu());
      this._patchLobbyLive();
    }

    _patchLobbyLive() {
      const r = this.room;
      if (!r) return;
      const countEl = this.root.querySelector('#lobby-player-count');
      const listEl = this.root.querySelector('#lobby-roster-list');
      const startBtn = this.root.querySelector('#btn-start-group-game');
      const qModePill = this.root.querySelector('#player-lobby-qmode');

      const playingList = (r.players || []).filter((p) => p.isPlaying);
      if (countEl) {
        countEl.textContent = `${playingList.length} ${playingList.length === 1 ? 'player' : 'players'} ready`;
      }
      if (qModePill) {
        qModePill.textContent = r.questionMode === 'same' ? '📋 Same Question for All' : '🎲 Different Questions';
      }
      if (listEl) {
        if (playingList.length === 0) {
          listEl.innerHTML = `<div class="roster-empty">Waiting for players to enter code <strong>${r.code}</strong>...</div>`;
        } else {
          listEl.innerHTML = playingList
            .map((p) => {
              const isMe = p.id === this.playerId;
              return `
                <div class="roster-row ${isMe ? 'is-me' : ''}">
                  <span class="roster-dot"></span>
                  <span class="roster-name">${p.name}</span>
                  ${p.isHost ? '<span class="mini-tag host-tag">Host</span>' : ''}
                  ${isMe ? '<span class="mini-tag me-tag">You</span>' : ''}
                </div>
              `;
            })
            .join('');
        }
      }
      if (startBtn) {
        const minPlayers = r.minPlayers || 2;
        const canStart = playingList.length >= minPlayers;
        startBtn.disabled = !canStart;
        startBtn.textContent = !canStart
          ? `Need at least ${minPlayers} Players to Start (${playingList.length}/${minPlayers})`
          : `🚀 Start Group Game (${playingList.length} Players) →`;
      }
    }

    // =========================================================
    // HOST LEADERBOARD-ONLY LIVE VIEW
    // =========================================================
    _renderHostLeaderboardScreen() {
      const r = this.room;
      const q = r.currentQuestion;
      const pct = Math.round(((r.questionIndex + 1) / r.totalQuestions) * 100);

      this.root.innerHTML = `
        <div class="quiz-shell">
          <div class="quiz-top-bar">
            <div class="quiz-progress-meta">
              <div class="quiz-step-left">
                <span class="quiz-step-label">Question ${r.questionIndex + 1} of ${r.totalQuestions}</span>
                <span class="pill pill-topic">Room: ${r.code}</span>
                <span class="pill pill-type">${r.questionMode === 'same' ? '📋 Same Question' : '🎲 Different Questions'}</span>
              </div>
              <div class="quiz-badges">
                <span class="setup-count-pill" id="host-lb-answered">${r.answeredCount} / ${r.activePlayerCount} answered</span>
                <button type="button" class="btn-subtle" id="btn-host-advance">Next Question →</button>
              </div>
            </div>
            <div class="quiz-progress-track">
              <div class="quiz-progress-fill" style="width:${pct}%"></div>
            </div>
          </div>

          <div class="round-timer-banner phase-reading" id="round-timer-banner">
            <div class="round-timer-top">
              <span id="round-timer-label">📖 Read the question — Answering opens in 5s</span>
              <span class="round-timer-pts" id="round-timer-pts">Up to 100 pts (−3/sec)</span>
            </div>
            <div class="round-timer-track">
              <div class="round-timer-fill" id="round-timer-fill" style="width:100%"></div>
            </div>
          </div>

          <div class="host-lb-layout">
            ${
              r.questionMode === 'same' && q
                ? `<div class="quiz-card host-q-preview">
                     <div class="comp-badges">
                       <span class="pill pill-topic">${q.topic}</span>
                       <span class="pill pill-diff diff-${q.difficulty}">${q.difficulty}</span>
                       ${q.source === 'ai' ? '<span class="pill pill-ai">✨ AI Generated</span>' : ''}
                     </div>
                     <h2 class="quiz-prompt">${q.prompt}</h2>
                     ${q.givenElements ? this._renderGivenElementsStrip(q.givenElements) : ''}
                     <div class="host-wait-status" id="host-round-banner">Waiting for all players to lock in their answers...</div>
                   </div>`
                : `<div class="quiz-card host-q-preview">
                     <h2>Players Are Answering Unique Questions</h2>
                     <p class="quiz-instruction">Each player received their own question for Round ${r.questionIndex + 1}. The game advances automatically once everyone answers!</p>
                     <div class="host-wait-status" id="host-round-banner">Waiting for all players to lock in their answers...</div>
                   </div>`
            }

            <div class="quiz-card live-lb-card">
              <div class="roster-header">
                <h3>🏆 Live Leaderboard</h3>
                <span class="muted-note">Updates in real time</span>
              </div>
              <div class="leaderboard-table" id="host-live-lb-table"></div>
            </div>
          </div>
        </div>
      `;

      this.root.querySelector('#btn-host-advance').addEventListener('click', async () => {
        try {
          const res = await apiRequest(`/api/rooms/${encodeURIComponent(this.roomCode)}/advance`, {
            method: 'POST',
            body: JSON.stringify({ hostToken: this.hostToken })
          });
          this.room = res.room;
          this.lastSyncAt = performance.now();
          this._renderRoomState();
        } catch (_) {}
      });

      this._patchHostLeaderboardLive();
    }

    _patchHostLeaderboardLive() {
      const r = this.room;
      if (!r) return;
      const ansBadge = this.root.querySelector('#host-lb-answered');
      const banner = this.root.querySelector('#host-round-banner');
      const table = this.root.querySelector('#host-live-lb-table');

      if (ansBadge) {
        ansBadge.textContent = `${r.answeredCount} / ${r.activePlayerCount} answered`;
      }
      if (banner) {
        if (r.allAnswered) {
          banner.className = 'host-wait-status all-done';
          banner.textContent =
            r.questionIndex + 1 >= r.totalQuestions
              ? '✨ Everyone answered! Revealing final podium...'
              : `✨ Everyone answered! Moving to Question ${r.questionIndex + 2}...`;
        } else {
          banner.className = 'host-wait-status';
          banner.textContent = `⏳ Waiting for ${r.activePlayerCount - r.answeredCount} more ${
            r.activePlayerCount - r.answeredCount === 1 ? 'player' : 'players'
          } to answer before advancing...`;
        }
      }
      if (table) {
        table.innerHTML = this._renderLeaderboardRows(r.leaderboard, true);
      }
    }

    // =========================================================
    // ACTIVE PLAYER GAMEPLAY VIEW (WAITS FOR EVERYONE!)
    // =========================================================
    _renderActivePlayerQuestion() {
      const r = this.room;
      const q = r.currentQuestion;
      if (!q) return;

      this.selectedMcqIndex = null;
      this.selectedTableSymbol = null;
      this.quizChamber = null;
      this.quizPtable = null;

      const pct = Math.round((r.questionIndex / r.totalQuestions) * 100);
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
                <span class="quiz-step-label">Question ${r.questionIndex + 1} of ${r.totalQuestions}</span>
                <span class="pill pill-topic">Room: ${r.code}</span>
              </div>
              <div class="quiz-badges">
                <span class="setup-count-pill" id="player-answered-pill">${r.answeredCount} / ${r.activePlayerCount} answered</span>
                <span class="pill pill-topic">${q.topic}</span>
                <span class="pill pill-diff diff-${q.difficulty}">${q.difficulty}</span>
                <span class="pill pill-type">${typeLabel}</span>
                ${q.source === 'ai' ? '<span class="pill pill-ai">✨ AI Generated</span>' : ''}
              </div>
            </div>
            <div class="quiz-progress-track">
              <div class="quiz-progress-fill" style="width:${pct}%"></div>
            </div>
          </div>

          <div class="round-timer-banner phase-reading" id="round-timer-banner">
            <div class="round-timer-top">
              <span id="round-timer-label">📖 Read the question — Answering opens in 5s</span>
              <span class="round-timer-pts" id="round-timer-pts">Up to 100 pts (−3/sec)</span>
            </div>
            <div class="round-timer-track">
              <div class="round-timer-fill" id="round-timer-fill" style="width:100%"></div>
            </div>
          </div>

          <div class="quiz-card">
            <h2 class="quiz-prompt">${q.prompt}</h2>
            ${q.instruction ? `<p class="quiz-instruction">${q.instruction}</p>` : ''}

            <div class="quiz-interactive-area reading-locked" id="group-interactive-area"></div>

            <div class="quiz-feedback hidden" id="group-feedback" aria-live="polite"></div>

            <div class="group-wait-panel hidden" id="group-wait-panel">
              <div class="wait-panel-head">
                <span id="group-wait-title">⏳ Waiting for everyone else to answer...</span>
                ${
                  this.hostToken
                    ? '<button type="button" class="btn-subtle" id="btn-host-skip-wait">Next Question Now →</button>'
                    : ''
                }
              </div>
              <div class="wait-chips" id="group-wait-chips"></div>
            </div>

            <div class="quiz-actions">
              <button type="button" class="btn-primary" id="btn-group-submit">Lock In Answer</button>
            </div>
          </div>
        </div>
      `;

      const area = this.root.querySelector('#group-interactive-area');
      const submitBtn = this.root.querySelector('#btn-group-submit');

      if (q.type === 'mcq') this._mountMcq(area, q, submitBtn);
      else if (q.type === 'table-pick') this._mountTablePick(area, q, submitBtn);
      else if (q.type === 'builder') this._mountBuilder(area, q, submitBtn);

      submitBtn.addEventListener('click', () => this._submitGroupAnswer(q));

      const skipBtn = this.root.querySelector('#btn-host-skip-wait');
      if (skipBtn) {
        skipBtn.addEventListener('click', async () => {
          try {
            const res = await apiRequest(`/api/rooms/${encodeURIComponent(this.roomCode)}/advance`, {
              method: 'POST',
              body: JSON.stringify({ hostToken: this.hostToken })
            });
            this.room = res.room;
            this._renderRoomState();
          } catch (_) {}
        });
      }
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
        <div class="given-elements-strip">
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
          const t = this._getClientTiming();
          if (this.answeredQuestionIdx === this.room.questionIndex || (t && t.phase !== 'answering')) return;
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
          Selected Element: <strong id="group-pick-label">None yet — click a tile below</strong>
        </div>
        <div id="group-ptable-pick"></div>
      `;
      const lbl = area.querySelector('#group-pick-label');
      const mount = area.querySelector('#group-ptable-pick');
      this.quizPtable = new window.ChemLab.PeriodicTableView(mount, {
        draggable: false,
        showControls: false,
        showHoverBar: false,
        compact: true,
        hideNames: Boolean(q.hideNames),
        hideNumbers: Boolean(q.hideNumbers),
        onSelect: (el) => {
          const t = this._getClientTiming();
          if (this.answeredQuestionIdx === this.room.questionIndex || (t && t.phase !== 'answering')) return;
          this.selectedTableSymbol = el.symbol;
          this.quizPtable.clearTileMarks();
          this.quizPtable.markTile(el.symbol, 'quiz-selected');
          lbl.textContent = q.hideNumbers ? el.symbol : `${el.symbol} (#${el.number})`;
          submitBtn.disabled = false;
        }
      });
    }

    _mountBuilder(area, q, submitBtn) {
      submitBtn.disabled = true;
      area.innerHTML = `
        <div class="quiz-builder-wrap">
          <div class="quiz-chamber-bar">
            <span class="quiz-formula-live">Chamber: <strong id="group-live-formula">Empty</strong></span>
            <button type="button" class="btn-subtle danger" id="btn-group-clear">Clear Chamber</button>
          </div>
          <div class="quiz-chamber-box" id="group-chamber-mount"></div>
          <div class="quiz-ptable-box" id="group-builder-ptable"></div>
        </div>
      `;
      const liveFormula = area.querySelector('#group-live-formula');
      this.quizChamber = new window.ChemLab.SynthesisChamber(area.querySelector('#group-chamber-mount'), {
        width: 640,
        height: 215,
        showLonePairs: false,
        showAngles: false,
        quizMode: true,
        onChange: (analysis) => {
          const count = Object.values(analysis.composition).reduce((s, v) => s + v, 0);
          liveFormula.textContent = count > 0 ? analysis.formula : 'Empty';
          const t = this._getClientTiming();
          if (this.answeredQuestionIdx !== this.room.questionIndex && (!t || t.phase === 'answering')) {
            submitBtn.disabled = count === 0;
          }
        }
      });
      this.quizPtable = new window.ChemLab.PeriodicTableView(area.querySelector('#group-builder-ptable'), {
        draggable: true,
        showControls: false,
        showHoverBar: false,
        compact: true,
        onSelect: (el) => {
          if (this.answeredQuestionIdx === this.room.questionIndex) return;
          this.quizChamber.addAtom(el.symbol);
        }
      });
      area.querySelector('#btn-group-clear').addEventListener('click', () => {
        if (this.answeredQuestionIdx === this.room.questionIndex) return;
        this.quizChamber.clear();
      });
    }

    async _submitGroupAnswer(q) {
      const qIdx = this.room.questionIndex;
      const timing = this._getClientTiming();
      if (this.answeredQuestionIdx === qIdx || (timing && timing.phase === 'reading')) return;
      this.answeredQuestionIdx = qIdx;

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
        isCorrect = window.ChemLab.makeFormulaKey(comp) === window.ChemLab.makeFormulaKey(q.targetComposition);
        userAnswerLabel = window.ChemLab.formatSubscriptFormula(comp) || 'Empty';
        correctAnswerLabel = `${q.targetName} (${q.targetFormula})`;
        this.quizChamber.setOption('interactive', false);
        if (this.quizPtable) this.quizPtable.setDisabled(true);
      }

      const submitBtn = this.root.querySelector('#btn-group-submit');
      if (submitBtn) submitBtn.classList.add('hidden');

      const estPts = isCorrect && timing ? timing.maxPts : 0;
      const fb = this.root.querySelector('#group-feedback');
      fb.className = `quiz-feedback ${isCorrect ? 'is-correct' : 'is-wrong'}`;
      fb.innerHTML = `
        <div class="fb-header">
          <span class="fb-icon">${isCorrect ? '✓' : '✕'}</span>
          <strong id="group-fb-headline">${
            isCorrect
              ? `Correct! +${estPts} pts`
              : `Not quite (+0 pts) — Correct answer: ${correctAnswerLabel}`
          }</strong>
        </div>
        <p class="fb-explanation">${q.explanation}</p>
      `;

      const waitPanel = this.root.querySelector('#group-wait-panel');
      if (waitPanel) waitPanel.classList.remove('hidden');

      try {
        const res = await apiRequest(`/api/rooms/${encodeURIComponent(this.roomCode)}/answer`, {
          method: 'POST',
          body: JSON.stringify({
            playerId: this.playerId,
            questionIndex: qIdx,
            question: q,
            isCorrect,
            userAnswerLabel,
            correctAnswerLabel
          })
        });
        this.room = res.room;
        this.lastSyncAt = performance.now();
        const headline = this.root.querySelector('#group-fb-headline');
        if (headline && isCorrect && typeof res.pointsEarned === 'number') {
          headline.textContent = `Correct! +${res.pointsEarned} pts`;
        }
        this._patchActivePlayerWaitStatus();
      } catch (_) {}
    }

    _patchActivePlayerWaitStatus() {
      const r = this.room;
      if (!r) return;
      const pill = this.root.querySelector('#player-answered-pill');
      if (pill) pill.textContent = `${r.answeredCount} / ${r.activePlayerCount} answered`;

      const waitTitle = this.root.querySelector('#group-wait-title');
      const waitChips = this.root.querySelector('#group-wait-chips');
      if (waitTitle) {
        waitTitle.textContent = r.allAnswered
          ? r.questionIndex + 1 >= r.totalQuestions
            ? '✨ Everyone answered! Loading final leaderboard...'
            : `✨ Everyone answered! Moving to Question ${r.questionIndex + 2}...`
          : `⏳ Waiting for everyone to answer (${r.answeredCount} / ${r.activePlayerCount})...`;
      }
      if (waitChips) {
        waitChips.innerHTML = (r.leaderboard || [])
          .map(
            (p) => `
            <span class="wait-player-chip ${p.answeredCurrent ? 'done' : 'thinking'}">
              ${p.answeredCurrent ? '✓' : '⏳'} ${p.name} <strong>${p.points || 0} pts</strong>
            </span>
          `
          )
          .join('');
      }
    }

    // =========================================================
    // FINAL GROUP PODIUM & RESULTS
    // =========================================================
    _renderLeaderboardRows(leaderboard, showRoundStatus) {
      const medals = ['🥇', '🥈', '🥉'];
      return (leaderboard || [])
        .map((p, idx) => {
          const isMe = p.id === this.playerId;
          const rankLabel = medals[idx] || `#${idx + 1}`;
          return `
            <div class="lb-row ${idx === 0 ? 'rank-1' : ''} ${isMe ? 'is-me' : ''}">
              <span class="lb-rank">${rankLabel}</span>
              <span class="lb-name">${p.name} ${isMe ? '<span class="mini-tag me-tag">You</span>' : ''}</span>
              ${
                showRoundStatus
                  ? `<span class="lb-status ${p.answeredCurrent ? 'done' : 'thinking'}">${
                      p.answeredCurrent
                        ? `✓ ${p.lastCorrect ? `+${p.lastPoints || 0} pts` : '+0 pts'}`
                        : '⏳ Thinking'
                    }</span>`
                  : ''
              }
              <span class="lb-score"><strong>${p.points || 0} pts</strong> <small>(${p.score}/${this.room.totalQuestions})</small></span>
            </div>
          `;
        })
        .join('');
    }

    _renderGroupResults() {
      const r = this.room;
      const lb = r.leaderboard || [];
      const myResults = r.myResults || [];
      const myMissed = myResults.filter((x) => !x.isCorrect);
      const myScore = myResults.filter((x) => x.isCorrect).length;
      const myPoints = myResults.reduce((s, x) => s + (x.pointsEarned || 0), 0);
      const isPlayer = !this._isHostLeaderboardOnly();

      this.root.innerHTML = `
        <div class="quiz-results-shell">
          <div class="quiz-setup-card podium-card">
            <div class="podium-header">
              <div class="pill pill-topic">Room ${r.code} • Complete</div>
              <h2>🏆 Final Group Leaderboard</h2>
              ${
                lb.length > 0
                  ? `<p class="podium-winner">Winner: <strong>${lb[0].name}</strong> with <strong>${lb[0].points || 0} pts</strong> (${lb[0].score} / ${r.totalQuestions} correct)!</p>`
                  : ''
              }
            </div>

            <div class="leaderboard-table final-lb">${this._renderLeaderboardRows(lb, false)}</div>

            <div class="results-cta-row center" style="margin-top:20px">
              ${
                isPlayer && myMissed.length > 0
                  ? `<button type="button" class="btn-primary btn-review-wrong" id="btn-group-review-wrong">
                       🎯 Work on What You Got Wrong (${myMissed.length})
                     </button>`
                  : ''
              }
              ${
                this.hostToken
                  ? '<button type="button" class="btn-primary" id="btn-host-play-again">↻ Return to Lobby (Play Again)</button>'
                  : ''
              }
              <button type="button" class="btn-secondary" id="btn-group-done">Back to Quiz Menu</button>
              <button type="button" class="btn-subtle" id="btn-group-lab">⚛ Molecule Lab</button>
            </div>
          </div>

          ${
            isPlayer && myResults.length > 0
              ? `<div class="results-panel">
                   <h3>Your Personal Review — ${myPoints} pts (${myScore} / ${r.totalQuestions} correct)</h3>
                   <div class="result-items-list">
                     ${myResults
                       .map(
                         (item, idx) => `
                         <div class="result-item ${item.isCorrect ? 'pass' : 'fail'}">
                           <div class="result-item-head">
                             <span class="result-num">Q${idx + 1}</span>
                             <span class="result-status-icon">${item.isCorrect ? '✓' : '✕'}</span>
                             <span class="result-q-text">${item.question ? item.question.prompt : `Question ${idx + 1}`}</span>
                             <span class="result-pts-tag ${item.isCorrect ? 'pts-ok' : 'pts-zero'}">+${item.pointsEarned || 0} pts</span>
                           </div>
                           <div class="result-item-details">
                             <div><strong>Your answer:</strong> <span class="${item.isCorrect ? 'text-ok' : 'text-err'}">${item.userAnswerLabel}</span></div>
                             ${!item.isCorrect ? `<div><strong>Correct answer:</strong> <span class="text-ok">${item.correctAnswerLabel}</span></div>` : ''}
                             ${item.question ? `<p class="result-exp">${item.question.explanation}</p>` : ''}
                           </div>
                         </div>
                       `
                       )
                       .join('')}
                   </div>
                 </div>`
              : ''
          }
        </div>
      `;

      const reviewBtn = this.root.querySelector('#btn-group-review-wrong');
      if (reviewBtn && this.callbacks.onPracticeMissed) {
        reviewBtn.addEventListener('click', () => {
          this.stopPolling();
          this.callbacks.onPracticeMissed(myResults);
        });
      }

      const againBtn = this.root.querySelector('#btn-host-play-again');
      if (againBtn) {
        againBtn.addEventListener('click', async () => {
          try {
            const res = await apiRequest(`/api/rooms/${encodeURIComponent(this.roomCode)}/lobby`, {
              method: 'POST',
              body: JSON.stringify({ hostToken: this.hostToken })
            });
            this.room = res.room;
            this.renderedPhase = null;
            this._renderRoomState();
          } catch (_) {}
        });
      }

      this.root.querySelector('#btn-group-done').addEventListener('click', () => {
        this.leaveRoom();
        if (this.callbacks.onBackToModeSelect) this.callbacks.onBackToModeSelect();
      });

      this.root.querySelector('#btn-group-lab').addEventListener('click', () => {
        this.leaveRoom();
        if (this.callbacks.onOpenLab) this.callbacks.onOpenLab();
      });
    }
  }

  window.ChemLab.GroupQuizController = GroupQuizController;
})();
