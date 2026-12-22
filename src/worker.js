import { DurableObject } from "cloudflare:workers";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Excludes confusing 0/O and 1/I
const READING_DURATION_SEC = 5.0;
const ANSWER_DURATION_SEC = 30.0;
const MAX_QUESTION_POINTS = 100;
const POINTS_PENALTY_PER_SEC = 3;
const MIN_GROUP_PLAYERS = 2;
const AUTO_ADVANCE_DELAY_SEC = 2.4;
const ROOM_TTL_MS = 6 * 3600 * 1000;

const GEMINI_MODEL = "gemini-4-hydrogen";
const GEMINI_INTERACTIONS_URL = "https://generativelanguage.googleapis.com/v1/interactions";
const WORKERS_AI_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

const BOT_PROFILES = [
  ["Maya 🤖", 0.88],
  ["Liam 🤖", 0.78],
  ["Priya 🤖", 0.84],
  ["Noah 🤖", 0.68],
  ["Zoe 🤖", 0.74],
  ["Ethan 🤖", 0.80],
  ["Chloe 🤖", 0.65],
  ["Lucas 🤖", 0.90],
];

const CATEGORY_DESCRIPTIONS = {
  symbols:
    "Periodic Table Symbols (chemical symbols, Latin symbols like Na/Fe/Au/W/Pb/Hg/Sn/Sb, element names, groups/families, states of matter, or interactive table-pick questions)",
  build:
    "Create Compounds (interactive 'builder' questions where the user builds a real molecule using 2 to 6 atoms from the periodic table — MUST include targetAtoms array like [{'symbol':'H','count':2},{'symbol':'O','count':1}], targetFormula, and targetName)",
  reactions:
    "What Does It Create? (MCQ where the user is given elements in givenElements array like [{'symbol':'C','count':1},{'symbol':'O','count':2}] and must pick which compound they form, OR reagent reaction MCQs)",
  "mass-neutrons":
    "Atomic Mass & Neutrons (calculating neutrons = mass number - atomic number, atomic mass, isotopes, mass numbers, or molar mass of compounds)",
  protons:
    "Protons & Atomic Number (atomic numbers, proton counts, nuclear identity, or interactive 'table-pick' questions asking the user to click an element by proton count)",
  electrons:
    "Electrons & Shells (neutral electron counts, electron shells like [2, 8, 6], valence electrons, ions like Na+ or Cl-, noble gas octets, duet rule)",
  bonds:
    "Chemical Bonds (covalent vs ionic vs metallic bonds, single/double/triple bonds, lone pairs, polarity, electronegativity)",
};

const QUIZ_JSON_SCHEMA = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          categoryId: { type: "string" },
          difficulty: { type: "string", enum: ["easy", "medium", "hard"] },
          topic: { type: "string" },
          type: { type: "string", enum: ["mcq", "table-pick", "builder"] },
          prompt: { type: "string" },
          instruction: { type: "string" },
          options: { type: "array", items: { type: "string" } },
          answerIndex: { type: "integer" },
          targetSymbol: { type: "string" },
          hideNames: { type: "boolean" },
          hideNumbers: { type: "boolean" },
          targetFormula: { type: "string" },
          targetName: { type: "string" },
          targetAtoms: {
            type: "array",
            items: {
              type: "object",
              properties: {
                symbol: { type: "string" },
                count: { type: "integer" },
              },
              required: ["symbol", "count"],
            },
          },
          givenElements: {
            type: "array",
            items: {
              type: "object",
              properties: {
                symbol: { type: "string" },
                count: { type: "integer" },
              },
              required: ["symbol", "count"],
            },
          },
          hint: { type: "string" },
          explanation: { type: "string" },
        },
        required: ["categoryId", "difficulty", "topic", "type", "prompt", "hint", "explanation"],
      },
    },
  },
  required: ["questions"],
};

function randomBytesHex(byteCount) {
  const arr = new Uint8Array(byteCount);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

function generateToken(prefix = "id") {
  return `${prefix}_${randomBytesHex(6)}`;
}

function generateRoomCode() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return code;
}

function nowSec() {
  return Date.now() / 1000;
}

function activePlayers(room) {
  return (room.players || []).filter((p) => p.isPlaying);
}

function calculatePoints(isCorrect, answerElapsedSec) {
  if (!isCorrect) return 0;
  const sec = Math.max(0, Math.floor(answerElapsedSec));
  return Math.max(0, MAX_QUESTION_POINTS - POINTS_PENALTY_PER_SEC * sec);
}

function getRoundTiming(room, now = nowSec()) {
  const started = room.roundStartedAt || now;
  const elapsed = Math.max(0, now - started);

  if (room.roundCompleteAt != null) {
    return {
      phase: "round_complete",
      readingRemainingMs: 0,
      answerRemainingMs: 0,
      answerElapsedSec: Math.min(ANSWER_DURATION_SEC, Math.max(0, elapsed - READING_DURATION_SEC)),
      currentMaxPoints: 0,
    };
  }

  if (elapsed < READING_DURATION_SEC) {
    return {
      phase: "reading",
      readingRemainingMs: Math.floor(Math.max(0, (READING_DURATION_SEC - elapsed) * 1000)),
      answerRemainingMs: Math.floor(ANSWER_DURATION_SEC * 1000),
      answerElapsedSec: 0,
      currentMaxPoints: MAX_QUESTION_POINTS,
    };
  }

  const ansElapsed = elapsed - READING_DURATION_SEC;
  const ansRemaining = Math.max(0, ANSWER_DURATION_SEC - ansElapsed);
  return {
    phase: "answering",
    readingRemainingMs: 0,
    answerRemainingMs: Math.floor(ansRemaining * 1000),
    answerElapsedSec: Math.min(ANSWER_DURATION_SEC, ansElapsed),
    currentMaxPoints: calculatePoints(true, ansElapsed),
  };
}

function getPlayerQuestion(room, playerId, qIdx) {
  if (room.questionMode === "same") {
    const shared = room.sharedQuestions || [];
    return qIdx >= 0 && qIdx < shared.length ? shared[qIdx] : null;
  }
  const pQs = (room.playerQuestions || {})[playerId] || [];
  return qIdx >= 0 && qIdx < pQs.length ? pQs[qIdx] : null;
}

function formatCorrectLabel(q) {
  if (!q) return "";
  if (q.type === "mcq") {
    const opts = q.options || [];
    const ansI = q.answerIndex ?? 0;
    return ansI >= 0 && ansI < opts.length ? opts[ansI] : "";
  }
  if (q.type === "builder") {
    return `${q.targetName || ""} (${q.targetFormula || ""})`.trim();
  }
  if (q.type === "table-pick") {
    return q.targetSymbol || "";
  }
  return "";
}

function scheduleBotAnswers(room) {
  const qIdx = room.questionIndex;
  const startAt = room.roundStartedAt || nowSec();
  const answerOpenAt = startAt + READING_DURATION_SEC;
  const times = {};
  for (const p of activePlayers(room)) {
    if (p.isBot) {
      times[p.id] = answerOpenAt + (1.1 + Math.random() * 9.4);
    }
  }
  room.botSchedule = { qIdx, times };
}

function processDueBots(room) {
  if (room.status !== "playing" || room.roundCompleteAt != null) return false;
  const qIdx = room.questionIndex;
  let sched = room.botSchedule;
  if (!sched || sched.qIdx !== qIdx) {
    scheduleBotAnswers(room);
    sched = room.botSchedule;
  }

  const now = nowSec();
  const answerOpenAt = (room.roundStartedAt || now) + READING_DURATION_SEC;
  if (now < answerOpenAt) return false;

  const times = sched.times || {};
  const key = String(qIdx);
  let changed = false;

  for (const p of activePlayers(room)) {
    if (!p.isBot) continue;
    if (key in p.answers) continue;
    const dueAt = times[p.id];
    if (dueAt != null && now >= dueAt) {
      const q = getPlayerQuestion(room, p.id, qIdx);
      const skill = p.botSkill ?? 0.75;
      const isCorrect = Math.random() < skill;

      const correctLabel = formatCorrectLabel(q);
      let userLabel = correctLabel;
      if (!isCorrect) {
        if (q && q.type === "mcq") {
          const opts = q.options || [];
          const ansI = q.answerIndex ?? 0;
          const wrongs = opts.filter((_, i) => i !== ansI);
          userLabel = wrongs.length ? wrongs[Math.floor(Math.random() * wrongs.length)] : "Incorrect";
        } else if (q && q.type === "builder") {
          userLabel = "Wrong formula";
        } else {
          userLabel = "Other element";
        }
      }

      const ansElapsedSec = Math.max(0, dueAt - answerOpenAt);
      const pts = calculatePoints(isCorrect, ansElapsedSec);
      p.answers[key] = {
        questionIndex: qIdx,
        question: q,
        isCorrect,
        pointsEarned: pts,
        timedOut: false,
        userAnswerLabel: userLabel,
        correctAnswerLabel: correctLabel,
      };
      if (isCorrect) {
        p.score += 1;
        p.points += pts;
      }
      p.totalAnswerMs += Math.floor(ansElapsedSec * 1000);
      changed = true;
    }
  }

  if (changed) {
    const actives = activePlayers(room);
    if (actives.length > 0 && actives.every((ap) => key in ap.answers)) {
      if (room.roundCompleteAt == null) {
        room.roundCompleteAt = nowSec();
      }
    }
    room.updatedAt = nowSec();
  }
  return changed;
}

function processRoundTimeout(room) {
  if (room.status !== "playing" || room.roundCompleteAt != null) return false;
  const now = nowSec();
  const deadline = (room.roundStartedAt || now) + READING_DURATION_SEC + ANSWER_DURATION_SEC;
  if (now < deadline) return false;

  const qIdx = room.questionIndex;
  const key = String(qIdx);
  for (const p of activePlayers(room)) {
    if (!(key in p.answers)) {
      const q = getPlayerQuestion(room, p.id, qIdx);
      p.answers[key] = {
        questionIndex: qIdx,
        question: q,
        isCorrect: false,
        pointsEarned: 0,
        timedOut: true,
        userAnswerLabel: "Time's up (No answer)",
        correctAnswerLabel: formatCorrectLabel(q),
      };
      p.totalAnswerMs += Math.floor(ANSWER_DURATION_SEC * 1000);
    }
  }

  room.roundCompleteAt = now;
  room.updatedAt = now;
  return true;
}

function advanceRound(room) {
  if (room.status !== "playing") return false;
  const totalQ = room.totalQuestions || 10;
  if (room.questionIndex + 1 >= totalQ) {
    room.status = "finished";
    room.roundCompleteAt = null;
    room.botSchedule = null;
  } else {
    room.questionIndex += 1;
    room.roundStartedAt = nowSec();
    room.roundCompleteAt = null;
    scheduleBotAnswers(room);
  }
  room.updatedAt = nowSec();
  return true;
}

function tickRoomState(room) {
  if (room.status !== "playing") return false;
  let dirty = false;
  if (processDueBots(room)) dirty = true;
  if (processRoundTimeout(room)) dirty = true;
  if (room.roundCompleteAt != null && nowSec() - room.roundCompleteAt >= AUTO_ADVANCE_DELAY_SEC) {
    if (advanceRound(room)) dirty = true;
  }
  return dirty;
}

function buildRoomSnapshot(room, requesterId = null, hostToken = null) {
  const isHost = Boolean(hostToken && hostToken === room.hostToken);
  const qIdx = room.questionIndex;
  const actives = activePlayers(room);

  const leaderboard = actives.map((p) => {
    const ansMap = p.answers || {};
    const curAns = ansMap[String(qIdx)] || null;
    return {
      id: p.id,
      name: p.name,
      isHost: Boolean(p.isHost),
      points: p.points || 0,
      score: p.score || 0,
      answeredCount: Object.keys(ansMap).length,
      answeredCurrent: curAns !== null,
      lastCorrect: curAns ? curAns.isCorrect : null,
      lastPoints: curAns ? curAns.pointsEarned || 0 : null,
      totalAnswerMs: p.totalAnswerMs || 0,
    };
  });

  leaderboard.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.score !== a.score) return b.score - a.score;
    if (a.totalAnswerMs !== b.totalAnswerMs) return a.totalAnswerMs - b.totalAnswerMs;
    return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
  });

  const answeredNow = leaderboard.filter((item) => item.answeredCurrent).length;
  const totalActive = leaderboard.length;
  const timing = room.status === "playing" ? getRoundTiming(room) : null;

  let currentQuestion = null;
  if (room.status === "playing") {
    if (room.questionMode === "same") {
      const shared = room.sharedQuestions || [];
      if (qIdx >= 0 && qIdx < shared.length) currentQuestion = shared[qIdx];
    } else if (requesterId) {
      const pQs = (room.playerQuestions || {})[requesterId] || [];
      if (qIdx >= 0 && qIdx < pQs.length) currentQuestion = pQs[qIdx];
    }
  }

  const myResults = [];
  if (requesterId) {
    const me = (room.players || []).find((p) => p.id === requesterId);
    if (me && me.answers) {
      const keys = Object.keys(me.answers).sort((a, b) => Number(a) - Number(b));
      for (const k of keys) {
        myResults.push(me.answers[k]);
      }
    }
  }

  let advanceInMs = null;
  if (room.roundCompleteAt != null && room.status === "playing") {
    const rem = AUTO_ADVANCE_DELAY_SEC - (nowSec() - room.roundCompleteAt);
    advanceInMs = Math.max(0, Math.floor(rem * 1000));
  }

  return {
    code: room.code,
    status: room.status,
    categories: room.categories,
    difficulty: room.difficulty,
    hostMode: room.hostMode,
    questionMode: room.questionMode,
    hostName: room.hostName,
    totalQuestions: room.totalQuestions,
    questionIndex: qIdx,
    answeredCount: answeredNow,
    activePlayerCount: totalActive,
    minPlayers: MIN_GROUP_PLAYERS,
    allAnswered: totalActive > 0 && answeredNow >= totalActive,
    advanceInMs,
    readingDurationSec: Math.floor(READING_DURATION_SEC),
    answerDurationSec: Math.floor(ANSWER_DURATION_SEC),
    maxQuestionPoints: MAX_QUESTION_POINTS,
    pointsPenaltyPerSec: POINTS_PENALTY_PER_SEC,
    roundPhase: timing ? timing.phase : null,
    readingRemainingMs: timing ? timing.readingRemainingMs : 0,
    answerRemainingMs: timing ? timing.answerRemainingMs : 0,
    currentMaxPoints: timing ? timing.currentMaxPoints : 0,
    players: (room.players || []).map((p) => ({
      id: p.id,
      name: p.name,
      isHost: Boolean(p.isHost),
      isPlaying: Boolean(p.isPlaying),
    })),
    leaderboard,
    currentQuestion,
    myResults,
    isHost,
  };
}

// ============================================================================
// DURABLE OBJECT: ONE SQLITE-BACKED INSTANCE PER 6-CHARACTER ROOM CODE
// ============================================================================
export class QuizRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.roomCache = null;
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS room_state (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          json TEXT NOT NULL
        )
      `);
    });
  }

  _loadRoom() {
    if (this.roomCache) return this.roomCache;
    const rows = [...this.ctx.storage.sql.exec("SELECT json FROM room_state WHERE id = 1")];
    if (!rows.length) return null;
    try {
      this.roomCache = JSON.parse(rows[0].json);
      return this.roomCache;
    } catch {
      return null;
    }
  }

  async _saveRoom(room) {
    this.ctx.storage.sql.exec(
      "INSERT OR REPLACE INTO room_state (id, json) VALUES (1, ?)",
      JSON.stringify(room)
    );
    this.roomCache = room;
    await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
  }

  async alarm() {
    const room = this._loadRoom();
    if (!room) return;
    const ageMs = (nowSec() - (room.updatedAt || 0)) * 1000;
    if (ageMs >= ROOM_TTL_MS - 1000) {
      this.ctx.storage.sql.exec("DELETE FROM room_state WHERE id = 1");
      this.roomCache = null;
    } else {
      await this.ctx.storage.setAlarm(Date.now() + Math.max(60_000, ROOM_TTL_MS - ageMs));
    }
  }

  async createRoom(code, data) {
    if (this._loadRoom()) {
      return { status: 409, body: { error: "Room code collision, please retry." } };
    }
    const hostToken = generateToken("host");
    const hostPlayerId = generateToken("p");
    const hostMode = data.hostMode === "leaderboard" ? "leaderboard" : "play";
    const questionMode = data.questionMode === "different" ? "different" : "same";
    const hostName = String(data.hostName || "Host").trim().slice(0, 24) || "Host";
    const categories = Array.isArray(data.categories) ? data.categories : [];
    const difficulty = data.difficulty || "mixed";

    const room = {
      code,
      hostToken,
      hostPlayerId,
      hostName,
      hostMode,
      questionMode,
      categories,
      difficulty,
      status: "lobby",
      totalQuestions: 10,
      questionIndex: 0,
      sharedQuestions: [],
      playerQuestions: {},
      roundStartedAt: null,
      roundCompleteAt: null,
      botSchedule: null,
      updatedAt: nowSec(),
      players: [
        {
          id: hostPlayerId,
          name: hostName,
          isHost: true,
          isPlaying: hostMode === "play",
          score: 0,
          points: 0,
          totalAnswerMs: 0,
          answers: {},
        },
      ],
    };

    await this._saveRoom(room);
    return {
      status: 201,
      body: {
        code,
        hostToken,
        playerId: hostPlayerId,
        room: buildRoomSnapshot(room, hostPlayerId, hostToken),
      },
    };
  }

  async getSnapshot(playerId, hostToken) {
    const room = this._loadRoom();
    if (!room) {
      return { status: 404, body: { error: "Room not found. Check the 6-character code." } };
    }
    if (tickRoomState(room)) {
      await this._saveRoom(room);
    }
    return { status: 200, body: { room: buildRoomSnapshot(room, playerId, hostToken) } };
  }

  async joinRoom(data) {
    const room = this._loadRoom();
    if (!room) {
      return { status: 404, body: { error: "Room not found. Double-check the 6-character code." } };
    }
    if (room.status !== "lobby") {
      return { status: 409, body: { error: "This game has already started!" } };
    }
    const name = String(data.name || "").trim().slice(0, 24);
    if (!name) {
      return { status: 400, body: { error: "Please enter your display name." } };
    }
    if (room.players.length >= 40) {
      return { status: 409, body: { error: "Room is full." } };
    }

    const existing = new Set(room.players.map((p) => p.name.toLowerCase()));
    let finalName = name;
    let suffix = 2;
    while (existing.has(finalName.toLowerCase())) {
      finalName = `${name} ${suffix}`;
      suffix++;
    }

    const pid = generateToken("p");
    room.players.push({
      id: pid,
      name: finalName,
      isHost: false,
      isPlaying: true,
      score: 0,
      points: 0,
      totalAnswerMs: 0,
      answers: {},
    });
    room.updatedAt = nowSec();
    await this._saveRoom(room);
    return { status: 200, body: { playerId: pid, room: buildRoomSnapshot(room, pid) } };
  }

  async updateSettings(data) {
    const room = this._loadRoom();
    if (!room) {
      return { status: 404, body: { error: "Room not found. Double-check the 6-character code." } };
    }
    if (data.hostToken !== room.hostToken) {
      return { status: 403, body: { error: "Only the host can change room settings." } };
    }
    if (room.status !== "lobby") {
      return { status: 409, body: { error: "Cannot change settings after game starts." } };
    }

    if (data.hostMode === "play" || data.hostMode === "leaderboard") {
      room.hostMode = data.hostMode;
      const hostP = room.players.find((p) => p.isHost);
      if (hostP) hostP.isPlaying = room.hostMode === "play";
    }
    if (data.questionMode === "same" || data.questionMode === "different") {
      room.questionMode = data.questionMode;
    }
    if ("hostName" in data) {
      const hn = String(data.hostName || "Host").trim().slice(0, 24) || "Host";
      room.hostName = hn;
      const hostP = room.players.find((p) => p.isHost);
      if (hostP) hostP.name = hn;
    }
    if (Array.isArray(data.categories) && data.categories.length > 0) {
      room.categories = data.categories;
    }
    if (data.difficulty) {
      room.difficulty = data.difficulty;
    }

    room.updatedAt = nowSec();
    await this._saveRoom(room);
    return { status: 200, body: { room: buildRoomSnapshot(room, room.hostPlayerId, room.hostToken) } };
  }

  async startGame(data) {
    const room = this._loadRoom();
    if (!room) {
      return { status: 404, body: { error: "Room not found. Double-check the 6-character code." } };
    }
    if (data.hostToken !== room.hostToken) {
      return { status: 403, body: { error: "Only the host can start the game." } };
    }
    const actives = activePlayers(room);
    if (actives.length < MIN_GROUP_PLAYERS) {
      return {
        status: 400,
        body: {
          error: `At least ${MIN_GROUP_PLAYERS} players are needed to start a group game (currently ${actives.length}).`,
        },
      };
    }

    for (const p of room.players) {
      p.score = 0;
      p.points = 0;
      p.totalAnswerMs = 0;
      p.answers = {};
    }

    const sharedQs = Array.isArray(data.sharedQuestions) ? data.sharedQuestions : [];
    const playerQs = data.playerQuestions && typeof data.playerQuestions === "object" ? data.playerQuestions : {};
    let totalQ = room.questionMode === "same" ? sharedQs.length : 10;
    if (room.questionMode === "different" && actives.length > 0) {
      const firstQs = playerQs[actives[0].id] || [];
      if (firstQs.length > 0) totalQ = firstQs.length;
    }

    room.sharedQuestions = sharedQs;
    room.playerQuestions = playerQs;
    room.totalQuestions = Math.max(1, totalQ);
    room.questionIndex = 0;
    room.status = "playing";
    room.roundStartedAt = nowSec();
    room.roundCompleteAt = null;
    scheduleBotAnswers(room);
    room.updatedAt = nowSec();

    await this._saveRoom(room);
    return { status: 200, body: { room: buildRoomSnapshot(room, room.hostPlayerId, room.hostToken) } };
  }

  async manageBots(data) {
    const room = this._loadRoom();
    if (!room) {
      return { status: 404, body: { error: "Room not found. Double-check the 6-character code." } };
    }
    if (data.hostToken !== room.hostToken) {
      return { status: 403, body: { error: "Only the host can add simulated players." } };
    }
    if (room.status !== "lobby") {
      return { status: 409, body: { error: "Bots can only be added in the lobby." } };
    }

    const mode = data.mode || "add";
    if (mode === "clear") {
      room.players = room.players.filter((p) => !p.isBot);
    } else {
      let desiredAdd = Number.parseInt(data.count ?? 1, 10) || 1;
      if (mode === "fill") {
        const targetTotal = Math.max(1, Math.min(10, desiredAdd));
        desiredAdd = Math.max(0, targetTotal - activePlayers(room).length);
      }

      const usedNames = new Set(room.players.map((p) => p.name));
      let added = 0;
      for (const [bName, bSkill] of BOT_PROFILES) {
        if (added >= desiredAdd) break;
        if (usedNames.has(bName)) continue;
        room.players.push({
          id: generateToken("bot"),
          name: bName,
          isHost: false,
          isBot: true,
          botSkill: bSkill,
          isPlaying: true,
          score: 0,
          points: 0,
          totalAnswerMs: 0,
          answers: {},
        });
        usedNames.add(bName);
        added++;
      }
    }

    room.updatedAt = nowSec();
    await this._saveRoom(room);
    return { status: 200, body: { room: buildRoomSnapshot(room, room.hostPlayerId, room.hostToken) } };
  }

  async submitAnswer(data) {
    const room = this._loadRoom();
    if (!room) {
      return { status: 404, body: { error: "Room not found. Double-check the 6-character code." } };
    }
    tickRoomState(room);
    if (room.status !== "playing") {
      return { status: 409, body: { error: "Game is not currently active." } };
    }
    const pid = data.playerId;
    const qIdx = data.questionIndex;
    if (qIdx !== room.questionIndex) {
      return { status: 200, body: { room: buildRoomSnapshot(room, pid) } };
    }

    const player = room.players.find((p) => p.id === pid && p.isPlaying);
    if (!player) {
      return { status: 403, body: { error: "Not an active player in this room." } };
    }

    const now = nowSec();
    const timing = getRoundTiming(room, now);
    if (timing.phase === "reading") {
      return {
        status: 400,
        body: { error: "Reading phase is still active — wait for the 5-second countdown!" },
      };
    }

    const key = String(qIdx);
    let pointsEarned = 0;
    if (!(key in player.answers)) {
      const isCorrect = Boolean(data.isCorrect);
      const ansElapsedSec = timing.answerElapsedSec;
      pointsEarned = calculatePoints(isCorrect, ansElapsedSec);
      player.answers[key] = {
        questionIndex: qIdx,
        question: data.question,
        isCorrect,
        pointsEarned,
        timedOut: false,
        userAnswerLabel: data.userAnswerLabel || "",
        correctAnswerLabel: data.correctAnswerLabel || "",
      };
      if (isCorrect) {
        player.score += 1;
        player.points += pointsEarned;
      }
      player.totalAnswerMs += Math.floor(ansElapsedSec * 1000);
    } else {
      pointsEarned = player.answers[key].pointsEarned || 0;
    }

    const actives = activePlayers(room);
    if (actives.length > 0 && actives.every((ap) => key in ap.answers)) {
      if (room.roundCompleteAt == null) {
        room.roundCompleteAt = nowSec();
      }
    }

    room.updatedAt = nowSec();
    await this._saveRoom(room);
    return { status: 200, body: { pointsEarned, room: buildRoomSnapshot(room, pid) } };
  }

  async advanceRoundAction(data) {
    const room = this._loadRoom();
    if (!room) {
      return { status: 404, body: { error: "Room not found. Double-check the 6-character code." } };
    }
    if (data.hostToken !== room.hostToken) {
      return { status: 403, body: { error: "Only the host can advance the round." } };
    }
    advanceRound(room);
    await this._saveRoom(room);
    return { status: 200, body: { room: buildRoomSnapshot(room, room.hostPlayerId, room.hostToken) } };
  }

  async returnToLobby(data) {
    const room = this._loadRoom();
    if (!room) {
      return { status: 404, body: { error: "Room not found. Double-check the 6-character code." } };
    }
    if (data.hostToken !== room.hostToken) {
      return { status: 403, body: { error: "Only the host can return to the lobby." } };
    }
    room.status = "lobby";
    room.questionIndex = 0;
    room.roundCompleteAt = null;
    room.botSchedule = null;
    room.updatedAt = nowSec();
    await this._saveRoom(room);
    return { status: 200, body: { room: buildRoomSnapshot(room, room.hostPlayerId, room.hostToken) } };
  }
}

// ============================================================================
// AI QUESTION GENERATOR (GEMINI 4 HYDROGEN + CLOUDFLARE WORKERS AI)
// ============================================================================
function buildAiPrompt(catList, diff, n, recentPrompts) {
  const catGuide = catList.map((cid) => `- ${cid}: ${CATEGORY_DESCRIPTIONS[cid]}`).join("\n");
  const trimmed = (recentPrompts || [])
    .slice(-60)
    .map((p) => String(p || "").trim().slice(0, 140))
    .filter(Boolean);
  const avoidBlock = trimmed.length
    ? `\nDO NOT repeat, reuse, or closely paraphrase any of these recently asked questions:\n${trimmed
        .map((p) => `- ${p}`)
        .join("\n")}`
    : "";
  const diffGuide =
    diff === "mixed"
      ? "Balance evenly across easy, medium, and hard (ordered easy -> medium -> hard)."
      : `Every single question MUST have difficulty = '${diff}'.`;

  return `You are an enthusiastic, scientifically rigorous chemistry educator generating a fresh, creative set of ${n} unique quiz questions for ElemixLab.

Selected categories (distribute questions evenly across ONLY these categoryId values):
${catGuide}

Difficulty rule:
${diffGuide}

Strict rules:
1. 100% scientifically accurate chemistry (standard IUPAC atomic numbers, masses, valence shells, real formulas).
2. Keep safety strictly focused on everyday, educational, classroom-safe chemistry.
3. For type='mcq': provide EXACTLY 4 distinct plausible options and the exact 0-based answerIndex (0..3).
4. For categoryId='build': ALWAYS set type='builder', include targetAtoms (array of {symbol, count}, total atoms between 2 and 7), targetFormula (with unicode subscripts like H₂O, CO₂, NaCl, CH₄, NH₃, NaHCO₃), targetName, and instruction.
5. For categoryId='reactions': set type='mcq' and whenever asking what elements create, include givenElements (array of {symbol, count}).
6. For type='table-pick': provide a valid chemical targetSymbol (e.g. 'C', 'Na', 'Fe', 'Cl', 'Ne', 'Au'), set hideNames=true, and hideNumbers=(difficulty=='hard').
7. Every question must include a helpful non-spoiler 'hint' and a crisp 1-sentence 'explanation'.
8. Make each question fresh, varied, and engaging — explore diverse elements across the entire 118-element periodic table and diverse everyday compounds!${avoidBlock}`;
}

function extractInteractionText(respObj) {
  if (!respObj || typeof respObj !== "object") return "";
  if (typeof respObj.output_text === "string" && respObj.output_text.trim()) {
    return respObj.output_text;
  }
  const steps = Array.isArray(respObj.steps) ? respObj.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i];
    if (step && step.type === "model_output" && Array.isArray(step.parts)) {
      const texts = step.parts.filter((p) => p && p.type === "text" && p.text).map((p) => p.text);
      if (texts.length) return texts.join("");
    } else if (step && step.type === "text" && typeof step.text === "string" && step.text.trim()) {
      return step.text;
    }
  }
  const outputs = Array.isArray(respObj.outputs) ? respObj.outputs : [];
  for (let i = outputs.length - 1; i >= 0; i--) {
    const out = outputs[i];
    if (out && typeof out.text === "string" && out.text.trim()) {
      return out.text;
    }
  }
  return "";
}

function sanitizeAiQuestions(rawQs, catList, diff) {
  const cleaned = [];
  const list = Array.isArray(rawQs) ? rawQs : [];
  const nowTs = Date.now();
  for (let idx = 0; idx < list.length; idx++) {
    const q = list[idx];
    if (!q || typeof q !== "object") continue;
    const qtype = q.type;
    const cid = q.categoryId;
    if (!catList.includes(cid) || !["mcq", "table-pick", "builder"].includes(qtype)) continue;
    const qdiff = ["easy", "medium", "hard"].includes(q.difficulty)
      ? q.difficulty
      : diff !== "mixed"
      ? diff
      : "medium";
    const prompt = String(q.prompt || "").trim();
    if (!prompt) continue;

    const item = {
      id: `ai_${nowTs}_${idx}_${Math.floor(100 + Math.random() * 900)}`,
      source: "ai",
      categoryId: cid,
      difficulty: qdiff,
      topic: q.topic || cid,
      type: qtype,
      prompt,
      hint: String(q.hint || "Think about the element's position on the periodic table.").trim(),
      explanation: String(q.explanation || "").trim(),
    };

    if (qtype === "mcq") {
      const opts = Array.isArray(q.options) ? q.options.map((o) => String(o || "").trim()).filter(Boolean) : [];
      const ai = Number(q.answerIndex);
      if (opts.length !== 4 || !Number.isInteger(ai) || ai < 0 || ai > 3 || new Set(opts).size !== 4) {
        continue;
      }
      item.options = opts;
      item.answerIndex = ai;
      if (Array.isArray(q.givenElements) && q.givenElements.length >= 2) {
        const validGe = q.givenElements
          .filter((g) => g && g.symbol && Number(g.count) > 0)
          .map((g) => ({ symbol: String(g.symbol).trim(), count: Number.parseInt(g.count, 10) || 1 }));
        if (validGe.length >= 2) item.givenElements = validGe;
      }
    } else if (qtype === "table-pick") {
      const ts = String(q.targetSymbol || "").trim();
      if (!ts || ts.length > 2) continue;
      item.targetSymbol = ts;
      item.hideNames = q.hideNames !== undefined ? Boolean(q.hideNames) : true;
      item.hideNumbers = q.hideNumbers !== undefined ? Boolean(q.hideNumbers) : qdiff === "hard";
    } else if (qtype === "builder") {
      if (!Array.isArray(q.targetAtoms) || q.targetAtoms.length === 0) continue;
      const comp = {};
      let totalA = 0;
      for (const a of q.targetAtoms) {
        const sym = String(a?.symbol || "").trim();
        const cnt = Number.parseInt(a?.count, 10) || 0;
        if (sym && cnt > 0 && cnt <= 8) {
          comp[sym] = (comp[sym] || 0) + cnt;
          totalA += cnt;
        }
      }
      if (totalA < 2 || totalA > 8 || Object.keys(comp).length === 0) continue;
      item.targetComposition = comp;
      item.targetFormula = String(q.targetFormula || "").trim();
      item.targetName = String(q.targetName || "").trim();
      item.instruction = String(q.instruction || "Build this molecule in the chamber below.").trim();
    }

    cleaned.push(item);
  }
  return cleaned;
}

async function generateWithGemini(apiKey, catList, diff, n, recentPrompts) {
  const prompt = buildAiPrompt(catList, diff, n, recentPrompts);
  const res = await fetch(GEMINI_INTERACTIONS_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey.trim(),
    },
    body: JSON.stringify({
      model: GEMINI_MODEL,
      input: prompt,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: QUIZ_JSON_SCHEMA,
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`Gemini API HTTP ${res.status}`);
  }
  const rawBody = await res.json();
  const text = extractInteractionText(rawBody);
  if (!text) throw new Error("Empty response from Gemini API");
  const parsed = JSON.parse(text);
  return sanitizeAiQuestions(parsed?.questions, catList, diff);
}

async function generateWithWorkersAi(aiBinding, catList, diff, n, recentPrompts) {
  const prompt = buildAiPrompt(catList, diff, n, recentPrompts);
  const result = await aiBinding.run(WORKERS_AI_MODEL, {
    messages: [
      {
        role: "system",
        content:
          'You are a chemistry quiz generator. Output ONLY a raw JSON object of the form {"questions":[...]} with no markdown fences and no extra text. Every object in "questions" MUST include: categoryId, difficulty ("easy"|"medium"|"hard"), topic, type ("mcq"|"table-pick"|"builder"), prompt, hint, explanation — plus options (4 distinct strings) & answerIndex (0..3) for mcq; targetSymbol/hideNames/hideNumbers for table-pick; targetAtoms ([{symbol,count}]), targetFormula, targetName, instruction for builder; and givenElements ([{symbol,count}]) for reactions mcq.',
      },
      { role: "user", content: prompt },
    ],
    max_tokens: 2800,
    temperature: 0.75,
  });

  let parsed = result?.response;
  if (!parsed || (typeof parsed === "object" && !Array.isArray(parsed.questions))) {
    const content = result?.choices?.[0]?.message?.content;
    if (content) parsed = content;
  }
  if (typeof parsed === "string") {
    let text = parsed.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start !== -1 && end > start) text = text.slice(start, end + 1);
    parsed = JSON.parse(text);
  }
  return sanitizeAiQuestions(parsed?.questions, catList, diff);
}

// ============================================================================
// MAIN WORKER FETCH HANDLER
// ============================================================================
function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

async function readJsonBody(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (!pathname.startsWith("/api/")) {
      if (env.ASSETS) {
        return env.ASSETS.fetch(request);
      }
      return new Response("Not Found", { status: 404 });
    }

    if (request.method === "GET" && pathname === "/api/health") {
      const hasGemini = Boolean(env.GEMINI_API_KEY);
      const hasWorkersAi = Boolean(env.AI);
      return jsonResponse({
        ok: true,
        runtime: "cloudflare-workers",
        aiConfigured: hasGemini || hasWorkersAi,
        aiModel: hasGemini ? GEMINI_MODEL : hasWorkersAi ? "Workers AI (Llama 3.3 70B)" : GEMINI_MODEL,
      });
    }

    if (request.method === "POST" && pathname === "/api/quiz/generate") {
      const data = await readJsonBody(request);
      const catList = (Array.isArray(data.categories) ? data.categories : []).filter(
        (c) => c in CATEGORY_DESCRIPTIONS
      );
      const finalCats = catList.length ? catList : Object.keys(CATEGORY_DESCRIPTIONS);
      const diff = ["easy", "medium", "hard", "mixed"].includes(data.difficulty) ? data.difficulty : "mixed";
      const n = Math.max(1, Math.min(15, Number.parseInt(data.count ?? 10, 10) || 10));
      const recentPrompts = Array.isArray(data.recentPrompts) ? data.recentPrompts : [];
      const geminiKey = String(data.apiKey || env.GEMINI_API_KEY || "").trim();

      if (geminiKey) {
        try {
          const qs = await generateWithGemini(geminiKey, finalCats, diff, n, recentPrompts);
          if (qs.length > 0) {
            return jsonResponse({ source: "ai", model: GEMINI_MODEL, questions: qs });
          }
        } catch (err) {
          console.error(JSON.stringify({ event: "gemini_generate_error", message: String(err) }));
          if (!env.AI) {
            return jsonResponse({
              source: "procedural",
              questions: [],
              error: `${err.message} — fell back to local endless synthesizer.`,
            });
          }
        }
      }

      if (env.AI) {
        try {
          const qs = await generateWithWorkersAi(env.AI, finalCats, diff, n, recentPrompts);
          if (qs.length > 0) {
            return jsonResponse({ source: "ai", model: WORKERS_AI_MODEL, questions: qs });
          }
        } catch (err) {
          console.error(JSON.stringify({ event: "workers_ai_generate_error", message: String(err) }));
          return jsonResponse({
            source: "procedural",
            questions: [],
            error: `Workers AI unavailable (${err.message}) — fell back to local endless synthesizer.`,
          });
        }
      }

      return jsonResponse({
        source: "procedural",
        questions: [],
        message: "No AI key configured; using local endless synthesizer.",
      });
    }

    // Create a new hosted multiplayer room -> allocated on its own Durable Object!
    if (request.method === "POST" && pathname === "/api/rooms") {
      const data = await readJsonBody(request);
      for (let attempt = 0; attempt < 8; attempt++) {
        const code = generateRoomCode();
        const stub = env.QUIZ_ROOM.getByName(code);
        const result = await stub.createRoom(code, data);
        if (result.status !== 409) {
          return jsonResponse(result.body, result.status);
        }
      }
      return jsonResponse({ error: "Could not allocate a unique room code. Please try again." }, 503);
    }

    // Room GET snapshot: GET /api/rooms/:code
    const parts = pathname.split("/").filter(Boolean);
    if (request.method === "GET" && parts.length === 3 && parts[0] === "api" && parts[1] === "rooms") {
      const code = parts[2].toUpperCase();
      const playerId = url.searchParams.get("playerId");
      const hostToken = url.searchParams.get("hostToken");
      const stub = env.QUIZ_ROOM.getByName(code);
      const result = await stub.getSnapshot(playerId, hostToken);
      return jsonResponse(result.body, result.status);
    }

    // Room POST actions: POST /api/rooms/:code/:action
    if (request.method === "POST" && parts.length === 4 && parts[0] === "api" && parts[1] === "rooms") {
      const code = parts[2].toUpperCase();
      const action = parts[3];
      const data = await readJsonBody(request);
      const stub = env.QUIZ_ROOM.getByName(code);

      if (action === "join") {
        const res = await stub.joinRoom(data);
        return jsonResponse(res.body, res.status);
      }
      if (action === "settings") {
        const res = await stub.updateSettings(data);
        return jsonResponse(res.body, res.status);
      }
      if (action === "start") {
        const res = await stub.startGame(data);
        return jsonResponse(res.body, res.status);
      }
      if (action === "bots") {
        const res = await stub.manageBots(data);
        return jsonResponse(res.body, res.status);
      }
      if (action === "answer") {
        const res = await stub.submitAnswer(data);
        return jsonResponse(res.body, res.status);
      }
      if (action === "advance") {
        const res = await stub.advanceRoundAction(data);
        return jsonResponse(res.body, res.status);
      }
      if (action === "lobby") {
        const res = await stub.returnToLobby(data);
        return jsonResponse(res.body, res.status);
      }
    }

    return jsonResponse({ error: "Unknown API endpoint." }, 404);
  },
};
