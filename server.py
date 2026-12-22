#!/usr/bin/env python3
"""
ElemixLab local web server + real-time Group Quiz room coordinator.
Uses only Python 3 standard library (zero external dependencies).
"""

import json
import os
import random
import socket
import sys
import threading
import time
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # Excludes confusing 0/O and 1/I
READING_DURATION_SEC = 5.0
ANSWER_DURATION_SEC = 30.0
MAX_QUESTION_POINTS = 100
POINTS_PENALTY_PER_SEC = 3
MIN_GROUP_PLAYERS = 2
AUTO_ADVANCE_DELAY_SEC = 2.4

ROOMS = {}
ROOMS_LOCK = threading.Lock()

BOT_PROFILES = [
    ("Maya 🤖", 0.88),
    ("Liam 🤖", 0.78),
    ("Priya 🤖", 0.84),
    ("Noah 🤖", 0.68),
    ("Zoe 🤖", 0.74),
    ("Ethan 🤖", 0.80),
    ("Chloe 🤖", 0.65),
    ("Lucas 🤖", 0.90),
]


def generate_room_code():
    for _ in range(100):
        code = "".join(random.choice(CODE_ALPHABET) for _ in range(6))
        if code not in ROOMS:
            return code
    raise RuntimeError("Could not allocate room code")


def generate_token(prefix="id"):
    return f"{prefix}_{random.getrandbits(48):012x}"


def cleanup_old_rooms():
    now = time.time()
    stale = [c for c, r in ROOMS.items() if now - r["updatedAt"] > 6 * 3600]
    for c in stale:
        del ROOMS[c]


def active_players(room):
    return [p for p in room["players"] if p["isPlaying"]]


def calculate_points(is_correct, answer_elapsed_sec):
    if not is_correct:
        return 0
    sec = max(0, int(answer_elapsed_sec))
    return max(0, MAX_QUESTION_POINTS - POINTS_PENALTY_PER_SEC * sec)


def get_round_timing(room, now=None):
    if now is None:
        now = time.time()
    started = room.get("roundStartedAt") or now
    elapsed = max(0.0, now - started)

    if room.get("roundCompleteAt") is not None:
        return {
            "phase": "round_complete",
            "readingRemainingMs": 0,
            "answerRemainingMs": 0,
            "answerElapsedSec": min(ANSWER_DURATION_SEC, max(0.0, elapsed - READING_DURATION_SEC)),
            "currentMaxPoints": 0,
        }

    if elapsed < READING_DURATION_SEC:
        return {
            "phase": "reading",
            "readingRemainingMs": int(max(0.0, (READING_DURATION_SEC - elapsed) * 1000)),
            "answerRemainingMs": int(ANSWER_DURATION_SEC * 1000),
            "answerElapsedSec": 0.0,
            "currentMaxPoints": MAX_QUESTION_POINTS,
        }

    ans_elapsed = elapsed - READING_DURATION_SEC
    ans_remaining = max(0.0, ANSWER_DURATION_SEC - ans_elapsed)
    return {
        "phase": "answering",
        "readingRemainingMs": 0,
        "answerRemainingMs": int(ans_remaining * 1000),
        "answerElapsedSec": min(ANSWER_DURATION_SEC, ans_elapsed),
        "currentMaxPoints": calculate_points(True, ans_elapsed),
    }


def schedule_bot_answers_locked(room):
    """Assign staggered realistic answer times for every bot AFTER the 5-second reading phase."""
    q_idx = room["questionIndex"]
    start_at = room.get("roundStartedAt") or time.time()
    answer_open_at = start_at + READING_DURATION_SEC
    schedule = {}
    for p in active_players(room):
        if p.get("isBot"):
            schedule[p["id"]] = answer_open_at + random.uniform(1.1, 10.5)
    room["botSchedule"] = {"qIdx": q_idx, "times": schedule}


def get_player_question(room, player_id, q_idx):
    if room["questionMode"] == "same":
        shared = room.get("sharedQuestions") or []
        return shared[q_idx] if 0 <= q_idx < len(shared) else None
    p_qs = (room.get("playerQuestions") or {}).get(player_id) or []
    return p_qs[q_idx] if 0 <= q_idx < len(p_qs) else None


def format_correct_label(q):
    if not q:
        return ""
    if q.get("type") == "mcq":
        opts = q.get("options") or []
        ans_i = q.get("answerIndex", 0)
        return opts[ans_i] if 0 <= ans_i < len(opts) else ""
    if q.get("type") == "builder":
        return f"{q.get('targetName', '')} ({q.get('targetFormula', '')})".strip()
    if q.get("type") == "table-pick":
        return q.get("targetSymbol", "")
    return ""


def process_due_bots_locked(room):
    """Submit answers for any bots whose simulated thinking time has elapsed (after 5s read phase)."""
    if room["status"] != "playing" or room.get("roundCompleteAt") is not None:
        return
    q_idx = room["questionIndex"]
    sched = room.get("botSchedule") or {}
    if sched.get("qIdx") != q_idx:
        schedule_bot_answers_locked(room)
        sched = room["botSchedule"]

    now = time.time()
    answer_open_at = (room.get("roundStartedAt") or now) + READING_DURATION_SEC
    if now < answer_open_at:
        return

    times = sched.get("times") or {}
    key = str(q_idx)
    changed = False

    for p in active_players(room):
        if not p.get("isBot"):
            continue
        if key in p["answers"]:
            continue
        due_at = times.get(p["id"])
        if due_at is not None and now >= due_at:
            q = get_player_question(room, p["id"], q_idx)
            skill = p.get("botSkill", 0.75)
            is_correct = random.random() < skill

            correct_label = format_correct_label(q)
            user_label = correct_label
            if not is_correct:
                if q and q.get("type") == "mcq":
                    opts = q.get("options") or []
                    ans_i = q.get("answerIndex", 0)
                    wrongs = [o for i, o in enumerate(opts) if i != ans_i]
                    user_label = random.choice(wrongs) if wrongs else "Incorrect"
                elif q and q.get("type") == "builder":
                    user_label = "Wrong formula"
                else:
                    user_label = "Other element"

            ans_elapsed_sec = max(0.0, due_at - answer_open_at)
            pts = calculate_points(is_correct, ans_elapsed_sec)
            p["answers"][key] = {
                "questionIndex": q_idx,
                "question": q,
                "isCorrect": is_correct,
                "pointsEarned": pts,
                "timedOut": False,
                "userAnswerLabel": user_label,
                "correctAnswerLabel": correct_label,
            }
            if is_correct:
                p["score"] += 1
                p["points"] += pts
            p["totalAnswerMs"] += int(ans_elapsed_sec * 1000)
            changed = True

    if changed:
        actives = active_players(room)
        if actives and all(key in ap["answers"] for ap in actives):
            if room["roundCompleteAt"] is None:
                room["roundCompleteAt"] = time.time()
        room["updatedAt"] = time.time()


def process_round_timeout_locked(room):
    """If the 30-second answering timer expires, record 0-point timeouts for unanswered players."""
    if room["status"] != "playing" or room.get("roundCompleteAt") is not None:
        return
    now = time.time()
    deadline = (room.get("roundStartedAt") or now) + READING_DURATION_SEC + ANSWER_DURATION_SEC
    if now < deadline:
        return

    q_idx = room["questionIndex"]
    key = str(q_idx)
    for p in active_players(room):
        if key not in p["answers"]:
            q = get_player_question(room, p["id"], q_idx)
            p["answers"][key] = {
                "questionIndex": q_idx,
                "question": q,
                "isCorrect": False,
                "pointsEarned": 0,
                "timedOut": True,
                "userAnswerLabel": "Time's up (No answer)",
                "correctAnswerLabel": format_correct_label(q),
            }
            p["totalAnswerMs"] += int(ANSWER_DURATION_SEC * 1000)

    room["roundCompleteAt"] = now
    room["updatedAt"] = now


def maybe_auto_advance(room):
    if room["status"] != "playing":
        return
    process_due_bots_locked(room)
    process_round_timeout_locked(room)
    rc = room.get("roundCompleteAt")
    if rc is None:
        return
    if time.time() - rc >= AUTO_ADVANCE_DELAY_SEC:
        advance_round_locked(room)


def advance_round_locked(room):
    if room["status"] != "playing":
        return
    total_q = room.get("totalQuestions", 10)
    if room["questionIndex"] + 1 >= total_q:
        room["status"] = "finished"
        room["roundCompleteAt"] = None
        room["botSchedule"] = None
    else:
        room["questionIndex"] += 1
        room["roundStartedAt"] = time.time()
        room["roundCompleteAt"] = None
        schedule_bot_answers_locked(room)
    room["updatedAt"] = time.time()


def build_room_snapshot(room, requester_id=None, host_token=None):
    maybe_auto_advance(room)
    is_host = bool(host_token and host_token == room["hostToken"])
    q_idx = room["questionIndex"]
    actives = active_players(room)

    leaderboard = []
    for p in actives:
        ans_map = p["answers"]
        answered_cur = str(q_idx) in ans_map
        cur_ans = ans_map.get(str(q_idx))
        leaderboard.append(
            {
                "id": p["id"],
                "name": p["name"],
                "isHost": p["isHost"],
                "points": p.get("points", 0),
                "score": p["score"],
                "answeredCount": len(ans_map),
                "answeredCurrent": answered_cur,
                "lastCorrect": cur_ans["isCorrect"] if cur_ans else None,
                "lastPoints": cur_ans.get("pointsEarned", 0) if cur_ans else None,
                "totalAnswerMs": p["totalAnswerMs"],
            }
        )

    leaderboard.sort(key=lambda x: (-x["points"], -x["score"], x["totalAnswerMs"], x["name"].lower()))

    answered_now = sum(1 for item in leaderboard if item["answeredCurrent"])
    total_active = len(leaderboard)
    timing = get_round_timing(room) if room["status"] == "playing" else None

    # Pick the current question visible to this requester
    current_question = None
    if room["status"] == "playing":
        if room["questionMode"] == "same":
            shared = room.get("sharedQuestions") or []
            if 0 <= q_idx < len(shared):
                current_question = shared[q_idx]
        else:
            if requester_id:
                p_qs = (room.get("playerQuestions") or {}).get(requester_id) or []
                if 0 <= q_idx < len(p_qs):
                    current_question = p_qs[q_idx]

    # Personal results history for requester (so players get personal review + Work on What You Got Wrong!)
    my_results = []
    if requester_id:
        me = next((p for p in room["players"] if p["id"] == requester_id), None)
        if me:
            for idx_str, rec in sorted(me["answers"].items(), key=lambda kv: int(kv[0])):
                my_results.append(rec)

    advance_in_ms = None
    if room.get("roundCompleteAt") is not None and room["status"] == "playing":
        remaining = AUTO_ADVANCE_DELAY_SEC - (time.time() - room["roundCompleteAt"])
        advance_in_ms = max(0, int(remaining * 1000))

    return {
        "code": room["code"],
        "status": room["status"],
        "categories": room["categories"],
        "difficulty": room["difficulty"],
        "hostMode": room["hostMode"],
        "questionMode": room["questionMode"],
        "hostName": room["hostName"],
        "totalQuestions": room["totalQuestions"],
        "questionIndex": q_idx,
        "answeredCount": answered_now,
        "activePlayerCount": total_active,
        "minPlayers": MIN_GROUP_PLAYERS,
        "allAnswered": total_active > 0 and answered_now >= total_active,
        "advanceInMs": advance_in_ms,
        "readingDurationSec": int(READING_DURATION_SEC),
        "answerDurationSec": int(ANSWER_DURATION_SEC),
        "maxQuestionPoints": MAX_QUESTION_POINTS,
        "pointsPenaltyPerSec": POINTS_PENALTY_PER_SEC,
        "roundPhase": timing["phase"] if timing else None,
        "readingRemainingMs": timing["readingRemainingMs"] if timing else 0,
        "answerRemainingMs": timing["answerRemainingMs"] if timing else 0,
        "currentMaxPoints": timing["currentMaxPoints"] if timing else 0,
        "players": [
            {
                "id": p["id"],
                "name": p["name"],
                "isHost": p["isHost"],
                "isPlaying": p["isPlaying"],
            }
            for p in room["players"]
        ],
        "leaderboard": leaderboard,
        "currentQuestion": current_question,
        "myResults": my_results,
        "isHost": is_host,
    }


GEMINI_MODEL = "gemini-4-hydrogen"
GEMINI_INTERACTIONS_URL = "https://generativelanguage.googleapis.com/v1/interactions"

CATEGORY_DESCRIPTIONS = {
    "symbols": "Periodic Table Symbols (chemical symbols, Latin symbols like Na/Fe/Au/W/Pb/Hg/Sn/Sb, element names, groups/families, states of matter, or interactive table-pick questions)",
    "build": "Create Compounds (interactive 'builder' questions where the user builds a real molecule using 2 to 6 atoms from the periodic table — MUST include targetComposition map like {'H':2,'O':1}, targetFormula, and targetName)",
    "reactions": "What Does It Create? (MCQ where the user is given elements in givenElements array like [{'symbol':'C','count':1},{'symbol':'O','count':2}] and must pick which compound they form, OR reagent reaction MCQs)",
    "mass-neutrons": "Atomic Mass & Neutrons (calculating neutrons = mass number - atomic number, atomic mass, isotopes, mass numbers, or molar mass of compounds)",
    "protons": "Protons & Atomic Number (atomic numbers, proton counts, nuclear identity, or interactive 'table-pick' questions asking the user to click an element by proton count)",
    "electrons": "Electrons & Shells (neutral electron counts, electron shells like [2, 8, 6], valence electrons, ions like Na+ or Cl-, noble gas octets, duet rule)",
    "bonds": "Chemical Bonds (covalent vs ionic vs metallic bonds, single/double/triple bonds, lone pairs, polarity, electronegativity)"
}

QUIZ_JSON_SCHEMA = {
    "type": "object",
    "properties": {
        "questions": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "categoryId": {"type": "string"},
                    "difficulty": {"type": "string", "enum": ["easy", "medium", "hard"]},
                    "topic": {"type": "string"},
                    "type": {"type": "string", "enum": ["mcq", "table-pick", "builder"]},
                    "prompt": {"type": "string"},
                    "instruction": {"type": "string"},
                    "options": {"type": "array", "items": {"type": "string"}},
                    "answerIndex": {"type": "integer"},
                    "targetSymbol": {"type": "string"},
                    "hideNames": {"type": "boolean"},
                    "hideNumbers": {"type": "boolean"},
                    "targetFormula": {"type": "string"},
                    "targetName": {"type": "string"},
                    "targetAtoms": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "symbol": {"type": "string"},
                                "count": {"type": "integer"}
                            },
                            "required": ["symbol", "count"]
                        }
                    },
                    "givenElements": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "symbol": {"type": "string"},
                                "count": {"type": "integer"}
                            },
                            "required": ["symbol", "count"]
                        }
                    },
                    "hint": {"type": "string"},
                    "explanation": {"type": "string"}
                },
                "required": ["categoryId", "difficulty", "topic", "type", "prompt", "hint", "explanation"]
            }
        }
    },
    "required": ["questions"]
}


def extract_interaction_text(resp_obj):
    """Extract text output from v1 Interactions API response (supports steps[] and outputs[])."""
    if isinstance(resp_obj.get("output_text"), str) and resp_obj["output_text"].strip():
        return resp_obj["output_text"]
    steps = resp_obj.get("steps") or []
    for step in reversed(steps):
        if step.get("type") == "model_output":
            parts = step.get("parts") or []
            texts = [p.get("text", "") for p in parts if isinstance(p, dict) and p.get("type") == "text"]
            if texts:
                return "".join(texts)
        elif step.get("type") == "text" and isinstance(step.get("text"), str) and step["text"].strip():
            return step["text"]
    outputs = resp_obj.get("outputs") or []
    for out in reversed(outputs):
        if isinstance(out, dict) and isinstance(out.get("text"), str) and out["text"].strip():
            return out["text"]
    return ""


def generate_ai_questions(api_key, categories, difficulty, count, recent_prompts):
    cat_list = [c for c in (categories or []) if c in CATEGORY_DESCRIPTIONS]
    if not cat_list:
        cat_list = list(CATEGORY_DESCRIPTIONS.keys())
    diff = difficulty if difficulty in ("easy", "medium", "hard", "mixed") else "mixed"
    n = max(1, min(15, int(count or 10)))

    cat_guide = "\n".join(f"- {cid}: {CATEGORY_DESCRIPTIONS[cid]}" for cid in cat_list)
    avoid_block = ""
    if recent_prompts:
        trimmed = [str(p).strip()[:140] for p in recent_prompts[-60:] if p]
        if trimmed:
            avoid_block = "\nDO NOT repeat, reuse, or closely paraphrase any of these recently asked questions:\n" + "\n".join(
                f"- {p}" for p in trimmed
            )

    diff_guide = (
        "Balance evenly across easy, medium, and hard (ordered easy -> medium -> hard)."
        if diff == "mixed"
        else f"Every single question MUST have difficulty = '{diff}'."
    )

    prompt = f"""You are an enthusiastic, scientifically rigorous chemistry educator generating a fresh, creative set of {n} unique quiz questions for ElemixLab.

Selected categories (distribute questions evenly across ONLY these categoryId values):
{cat_guide}

Difficulty rule:
{diff_guide}

Strict rules:
1. 100% scientifically accurate chemistry (standard IUPAC atomic numbers, masses, valence shells, real formulas).
2. Keep safety strictly focused on everyday, educational, classroom-safe chemistry.
3. For type='mcq': provide EXACTLY 4 distinct plausible options and the exact 0-based answerIndex (0..3).
4. For categoryId='build': ALWAYS set type='builder', include targetAtoms (array of {{symbol, count}}, total atoms between 2 and 7), targetFormula (with unicode subscripts like H₂O, CO₂, NaCl, CH₄, NH₃, NaHCO₃), targetName, and instruction.
5. For categoryId='reactions': set type='mcq' and whenever asking what elements create, include givenElements (array of {{symbol, count}}).
6. For type='table-pick': provide a valid chemical targetSymbol (e.g. 'C', 'Na', 'Fe', 'Cl', 'Ne', 'Au'), set hideNames=true, and hideNumbers=(difficulty=='hard').
7. Every question must include a helpful non-spoiler 'hint' and a crisp 1-sentence 'explanation'.
8. Make each question fresh, varied, and engaging — explore diverse elements across the entire 118-element periodic table and diverse everyday compounds!{avoid_block}
"""

    payload = {
        "model": GEMINI_MODEL,
        "input": prompt,
        "store": False,
        "response_format": {
            "type": "text",
            "mime_type": "application/json",
            "schema": QUIZ_JSON_SCHEMA
        }
    }

    req = urllib.request.Request(
        GEMINI_INTERACTIONS_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": api_key.strip(),
        },
        method="POST",
    )

    with urllib.request.urlopen(req, timeout=28) as resp:
        raw_body = json.loads(resp.read().decode("utf-8"))

    text = extract_interaction_text(raw_body)
    if not text:
        raise ValueError("Empty response from Gemini API")

    parsed = json.loads(text)
    raw_qs = parsed.get("questions") if isinstance(parsed, dict) else []
    cleaned = []
    for idx, q in enumerate(raw_qs or []):
        if not isinstance(q, dict):
            continue
        qtype = q.get("type")
        cid = q.get("categoryId")
        if cid not in cat_list or qtype not in ("mcq", "table-pick", "builder"):
            continue
        qdiff = q.get("difficulty") if q.get("difficulty") in ("easy", "medium", "hard") else (diff if diff != "mixed" else "medium")
        item = {
            "id": f"ai_{int(time.time()*1000)}_{idx}_{random.randint(100,999)}",
            "source": "ai",
            "categoryId": cid,
            "difficulty": qdiff,
            "topic": q.get("topic") or cid,
            "type": qtype,
            "prompt": str(q.get("prompt") or "").strip(),
            "hint": str(q.get("hint") or "Think about the element's position on the periodic table.").strip(),
            "explanation": str(q.get("explanation") or "").strip(),
        }
        if not item["prompt"]:
            continue

        if qtype == "mcq":
            opts = [str(o).strip() for o in (q.get("options") or []) if str(o).strip()]
            ai = q.get("answerIndex")
            if len(opts) != 4 or not isinstance(ai, int) or ai < 0 or ai > 3:
                continue
            item["options"] = opts
            item["answerIndex"] = ai
            ge = q.get("givenElements")
            if isinstance(ge, list) and len(ge) >= 2:
                valid_ge = [
                    {"symbol": str(g.get("symbol", "")).strip(), "count": int(g.get("count", 1))}
                    for g in ge
                    if isinstance(g, dict) and g.get("symbol") and int(g.get("count", 0)) > 0
                ]
                if valid_ge:
                    item["givenElements"] = valid_ge
        elif qtype == "table-pick":
            ts = str(q.get("targetSymbol") or "").strip()
            if not ts or len(ts) > 2:
                continue
            item["targetSymbol"] = ts
            item["hideNames"] = bool(q.get("hideNames", True))
            item["hideNumbers"] = bool(q.get("hideNumbers", qdiff == "hard"))
        elif qtype == "builder":
            ta = q.get("targetAtoms")
            if not isinstance(ta, list) or len(ta) == 0:
                continue
            comp = {}
            total_a = 0
            for a in ta:
                sym = str(a.get("symbol", "")).strip()
                cnt = int(a.get("count", 0))
                if sym and 0 < cnt <= 8:
                    comp[sym] = comp.get(sym, 0) + cnt
                    total_a += cnt
            if total_a < 2 or total_a > 8 or not comp:
                continue
            item["targetComposition"] = comp
            item["targetFormula"] = str(q.get("targetFormula") or "").strip()
            item["targetName"] = str(q.get("targetName") or "").strip()
            item["instruction"] = str(q.get("instruction") or "Build this molecule in the chamber below.").strip()

        cleaned.append(item)

    return cleaned


def get_lan_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "localhost"


class ElemixLabHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def log_message(self, format, *args):
        # Keep daemon logs tidy
        pass

    def end_headers(self):
        # Prevent stale browser caching on local JS/CSS/HTML
        self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()

    def _send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self):
        length = int(self.headers.get("Content-Length", "0") or "0")
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        try:
            return json.loads(raw.decode("utf-8"))
        except Exception:
            return {}

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/health":
            return self._send_json(
                200,
                {
                    "ok": True,
                    "lanIp": get_lan_ip(),
                    "aiConfigured": bool(os.environ.get("GEMINI_API_KEY")),
                    "aiModel": GEMINI_MODEL,
                },
            )

        if parsed.path.startswith("/api/rooms/"):
            code = parsed.path[len("/api/rooms/"):].strip("/").upper()
            qs = parse_qs(parsed.query)
            player_id = (qs.get("playerId") or [None])[0]
            host_token = (qs.get("hostToken") or [None])[0]

            with ROOMS_LOCK:
                cleanup_old_rooms()
                room = ROOMS.get(code)
                if not room:
                    return self._send_json(404, {"error": "Room not found. Check the 6-character code."})
                return self._send_json(200, {"room": build_room_snapshot(room, player_id, host_token)})

        return super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        data = self._read_json()

        # Endless AI Quiz Question Generator (Gemini 4 Hydrogen via v1 Interactions API)
        if parsed.path == "/api/quiz/generate":
            api_key = (data.get("apiKey") or os.environ.get("GEMINI_API_KEY") or "").strip()
            if not api_key:
                return self._send_json(
                    200,
                    {
                        "source": "procedural",
                        "questions": [],
                        "message": "No GEMINI_API_KEY configured; using local endless synthesizer.",
                    },
                )
            try:
                qs = generate_ai_questions(
                    api_key=api_key,
                    categories=data.get("categories") or [],
                    difficulty=data.get("difficulty") or "mixed",
                    count=data.get("count") or 10,
                    recent_prompts=data.get("recentPrompts") or [],
                )
                return self._send_json(200, {"source": "ai", "model": GEMINI_MODEL, "questions": qs})
            except urllib.error.HTTPError as he:
                return self._send_json(
                    200,
                    {
                        "source": "procedural",
                        "questions": [],
                        "error": f"Gemini API HTTP {he.code} — fell back to local endless synthesizer.",
                    },
                )
            except Exception as exc:
                return self._send_json(
                    200,
                    {
                        "source": "procedural",
                        "questions": [],
                        "error": f"AI generation unavailable ({exc}) — fell back to local endless synthesizer.",
                    },
                )

        # Create a new hosted room
        if parsed.path == "/api/rooms":
            with ROOMS_LOCK:
                cleanup_old_rooms()
                code = generate_room_code()
                host_token = generate_token("host")
                host_player_id = generate_token("p")
                host_mode = data.get("hostMode") if data.get("hostMode") in ("play", "leaderboard") else "play"
                question_mode = data.get("questionMode") if data.get("questionMode") in ("same", "different") else "same"
                host_name = (data.get("hostName") or "Host").strip()[:24] or "Host"
                categories = data.get("categories") or []
                difficulty = data.get("difficulty") or "mixed"

                room = {
                    "code": code,
                    "hostToken": host_token,
                    "hostPlayerId": host_player_id,
                    "hostName": host_name,
                    "hostMode": host_mode,
                    "questionMode": question_mode,
                    "categories": categories,
                    "difficulty": difficulty,
                    "status": "lobby",  # lobby | playing | finished
                    "totalQuestions": 10,
                    "questionIndex": 0,
                    "sharedQuestions": [],
                    "playerQuestions": {},
                    "roundStartedAt": None,
                    "roundCompleteAt": None,
                    "updatedAt": time.time(),
                    "players": [
                        {
                            "id": host_player_id,
                            "name": host_name,
                            "isHost": True,
                            "isPlaying": host_mode == "play",
                            "score": 0,
                            "points": 0,
                            "totalAnswerMs": 0,
                            "answers": {},
                        }
                    ],
                }
                ROOMS[code] = room
                return self._send_json(
                    201,
                    {
                        "code": code,
                        "hostToken": host_token,
                        "playerId": host_player_id,
                        "room": build_room_snapshot(room, host_player_id, host_token),
                    },
                )

        parts = [p for p in parsed.path.split("/") if p]
        if len(parts) == 4 and parts[0] == "api" and parts[1] == "rooms":
            code = parts[2].upper()
            action = parts[3]

            with ROOMS_LOCK:
                room = ROOMS.get(code)
                if not room:
                    return self._send_json(404, {"error": "Room not found. Double-check the 6-character code."})

                if action == "join":
                    if room["status"] != "lobby":
                        return self._send_json(409, {"error": "This game has already started!"})
                    name = (data.get("name") or "").strip()[:24]
                    if not name:
                        return self._send_json(400, {"error": "Please enter your display name."})
                    if len(room["players"]) >= 40:
                        return self._send_json(409, {"error": "Room is full."})

                    # Ensure distinct display name if duplicate
                    existing_names = {p["name"].lower() for p in room["players"]}
                    final_name = name
                    suffix = 2
                    while final_name.lower() in existing_names:
                        final_name = f"{name} {suffix}"
                        suffix += 1

                    pid = generate_token("p")
                    room["players"].append(
                        {
                            "id": pid,
                            "name": final_name,
                            "isHost": False,
                            "isPlaying": True,
                            "score": 0,
                            "points": 0,
                            "totalAnswerMs": 0,
                            "answers": {},
                        }
                    )
                    room["updatedAt"] = time.time()
                    return self._send_json(
                        200,
                        {"playerId": pid, "room": build_room_snapshot(room, pid)},
                    )

                if action == "settings":
                    if data.get("hostToken") != room["hostToken"]:
                        return self._send_json(403, {"error": "Only the host can change room settings."})
                    if room["status"] != "lobby":
                        return self._send_json(409, {"error": "Cannot change settings after game starts."})

                    if data.get("hostMode") in ("play", "leaderboard"):
                        room["hostMode"] = data["hostMode"]
                        host_p = next((p for p in room["players"] if p["isHost"]), None)
                        if host_p:
                            host_p["isPlaying"] = room["hostMode"] == "play"
                    if data.get("questionMode") in ("same", "different"):
                        room["questionMode"] = data["questionMode"]
                    if "hostName" in data:
                        hn = (data.get("hostName") or "Host").strip()[:24] or "Host"
                        room["hostName"] = hn
                        host_p = next((p for p in room["players"] if p["isHost"]), None)
                        if host_p:
                            host_p["name"] = hn
                    if isinstance(data.get("categories"), list) and len(data["categories"]) > 0:
                        room["categories"] = data["categories"]
                    if data.get("difficulty"):
                        room["difficulty"] = data["difficulty"]

                    room["updatedAt"] = time.time()
                    return self._send_json(
                        200,
                        {"room": build_room_snapshot(room, room["hostPlayerId"], room["hostToken"])},
                    )

                if action == "start":
                    if data.get("hostToken") != room["hostToken"]:
                        return self._send_json(403, {"error": "Only the host can start the game."})
                    actives = active_players(room)
                    if len(actives) < MIN_GROUP_PLAYERS:
                        return self._send_json(
                            400,
                            {
                                "error": f"At least {MIN_GROUP_PLAYERS} players are needed to start a group game (currently {len(actives)})."
                            },
                        )

                    # Reset player scores & answers (supports replaying in the same room!)
                    for p in room["players"]:
                        p["score"] = 0
                        p["points"] = 0
                        p["totalAnswerMs"] = 0
                        p["answers"] = {}

                    shared_qs = data.get("sharedQuestions") or []
                    player_qs = data.get("playerQuestions") or {}
                    total_q = len(shared_qs) if room["questionMode"] == "same" else 10
                    if room["questionMode"] == "different" and actives:
                        first_qs = player_qs.get(actives[0]["id"]) or []
                        if first_qs:
                            total_q = len(first_qs)

                    room["sharedQuestions"] = shared_qs
                    room["playerQuestions"] = player_qs
                    room["totalQuestions"] = max(1, total_q)
                    room["questionIndex"] = 0
                    room["status"] = "playing"
                    room["roundStartedAt"] = time.time()
                    room["roundCompleteAt"] = None
                    schedule_bot_answers_locked(room)
                    room["updatedAt"] = time.time()
                    return self._send_json(
                        200,
                        {"room": build_room_snapshot(room, room["hostPlayerId"], room["hostToken"])},
                    )

                if action == "bots":
                    if data.get("hostToken") != room["hostToken"]:
                        return self._send_json(403, {"error": "Only the host can add simulated players."})
                    if room["status"] != "lobby":
                        return self._send_json(409, {"error": "Bots can only be added in the lobby."})

                    mode = data.get("mode", "add")
                    if mode == "clear":
                        room["players"] = [p for p in room["players"] if not p.get("isBot")]
                    else:
                        desired_add = int(data.get("count", 1))
                        if mode == "fill":
                            target_total = max(1, min(10, desired_add))
                            current_active = len(active_players(room))
                            desired_add = max(0, target_total - current_active)

                        used_names = {p["name"] for p in room["players"]}
                        added = 0
                        for b_name, b_skill in BOT_PROFILES:
                            if added >= desired_add:
                                break
                            if b_name in used_names:
                                continue
                            room["players"].append(
                                {
                                    "id": generate_token("bot"),
                                    "name": b_name,
                                    "isHost": False,
                                    "isBot": True,
                                    "botSkill": b_skill,
                                    "isPlaying": True,
                                    "score": 0,
                                    "points": 0,
                                    "totalAnswerMs": 0,
                                    "answers": {},
                                }
                            )
                            used_names.add(b_name)
                            added += 1

                    room["updatedAt"] = time.time()
                    return self._send_json(
                        200,
                        {"room": build_room_snapshot(room, room["hostPlayerId"], room["hostToken"])},
                    )

                if action == "answer":
                    if room["status"] != "playing":
                        return self._send_json(409, {"error": "Game is not currently active."})
                    pid = data.get("playerId")
                    q_idx = data.get("questionIndex")
                    if q_idx != room["questionIndex"]:
                        return self._send_json(200, {"room": build_room_snapshot(room, pid)})

                    player = next((p for p in room["players"] if p["id"] == pid and p["isPlaying"]), None)
                    if not player:
                        return self._send_json(403, {"error": "Not an active player in this room."})

                    now = time.time()
                    timing = get_round_timing(room, now)
                    if timing["phase"] == "reading":
                        return self._send_json(400, {"error": "Reading phase is still active — wait for the 5-second countdown!"})

                    key = str(q_idx)
                    points_earned = 0
                    if key not in player["answers"]:
                        is_correct = bool(data.get("isCorrect"))
                        ans_elapsed_sec = timing["answerElapsedSec"]
                        points_earned = calculate_points(is_correct, ans_elapsed_sec)
                        player["answers"][key] = {
                            "questionIndex": q_idx,
                            "question": data.get("question"),
                            "isCorrect": is_correct,
                            "pointsEarned": points_earned,
                            "timedOut": False,
                            "userAnswerLabel": data.get("userAnswerLabel", ""),
                            "correctAnswerLabel": data.get("correctAnswerLabel", ""),
                        }
                        if is_correct:
                            player["score"] += 1
                            player["points"] += points_earned
                        player["totalAnswerMs"] += int(ans_elapsed_sec * 1000)
                    else:
                        points_earned = player["answers"][key].get("pointsEarned", 0)

                    # Check if ALL active players have now answered this question!
                    actives = active_players(room)
                    if actives and all(str(q_idx) in ap["answers"] for ap in actives):
                        if room["roundCompleteAt"] is None:
                            room["roundCompleteAt"] = time.time()

                    room["updatedAt"] = time.time()
                    return self._send_json(
                        200,
                        {"pointsEarned": points_earned, "room": build_room_snapshot(room, pid)},
                    )

                if action == "advance":
                    if data.get("hostToken") != room["hostToken"]:
                        return self._send_json(403, {"error": "Only the host can advance the round."})
                    advance_round_locked(room)
                    return self._send_json(
                        200,
                        {"room": build_room_snapshot(room, room["hostPlayerId"], room["hostToken"])},
                    )

                if action == "lobby":
                    if data.get("hostToken") != room["hostToken"]:
                        return self._send_json(403, {"error": "Only the host can return to the lobby."})
                    room["status"] = "lobby"
                    room["questionIndex"] = 0
                    room["roundCompleteAt"] = None
                    room["updatedAt"] = time.time()
                    return self._send_json(
                        200,
                        {"room": build_room_snapshot(room, room["hostPlayerId"], room["hostToken"])},
                    )

        return self._send_json(404, {"error": "Unknown API endpoint."})


class ReusableThreadingHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True
    address_family = socket.AF_INET6

    def server_bind(self):
        self.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0)
        super().server_bind()


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8844
    server = ReusableThreadingHTTPServer(("::", port), ElemixLabHandler)
    print(f"ElemixLab server running on http://localhost:{port}/ (LAN: http://{get_lan_ip()}:{port}/)", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
