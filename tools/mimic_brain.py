"""Mimic brain: a tiny local service that lets the host's own AI choose what Emberdeep's mimic says.

Run it on the computer that hosts the game, next to Ollama:

    uv run --with faster-whisper --with av==18.0.0 python tools/mimic_brain.py

(av is pinned to 18 because av 19 breaks faster-whisper's audio decoding.)

Then, in the game's pause menu (host only), tick "Local AI picks the mimic's lines".
The contract is in docs/mimic-brain.md. Clips are kept in memory only for the length of one
request; nothing is written to disk or sent anywhere except the local Ollama.

Settings (environment variables):
    MIMIC_PORT      port to listen on (default 7794)
    MIMIC_OLLAMA    Ollama base URL (default http://127.0.0.1:7790/ollama, AI-Router's queue;
                    falls back to http://127.0.0.1:11434 if that does not answer)
    MIMIC_MODEL     chat model (default qwen3:4b-instruct-2507)
    MIMIC_WHISPER   faster-whisper model size (default small.en, on the CPU so the GPU stays
                    free for the game and the chat model)
    MIMIC_ORIGINS   comma-separated pages allowed to call this service
"""
import io
import json
import os
import sys
import threading
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(os.environ.get("MIMIC_PORT", "7794"))
OLLAMA = [u.rstrip("/") for u in os.environ.get(
    "MIMIC_OLLAMA", "http://127.0.0.1:7790/ollama,http://127.0.0.1:11434").split(",") if u.strip()]
MODEL = os.environ.get("MIMIC_MODEL", "qwen3:4b-instruct-2507")
WHISPER = os.environ.get("MIMIC_WHISPER", "small.en")
ORIGINS = {o.strip() for o in os.environ.get(
    "MIMIC_ORIGINS", "https://dndnoob.github.io,http://localhost:8123,http://127.0.0.1:8123,http://localhost:8080,http://127.0.0.1:8080").split(",") if o.strip()}
MAX_CLIP = 300_000   # bytes; the game never sends more than 200 KB
MAX_JSON = 20_000

_whisper = None
_whisper_lock = threading.Lock()
_pending = 0   # transcribe requests waiting for the lock or running
_pending_lock = threading.Lock()
MAX_PENDING = 2


def transcribe(audio: bytes) -> str:
    """Speech to text for one short clip (webm/opus from the browser)."""
    global _whisper
    with _whisper_lock:   # one clip at a time; the model is not thread-safe
        if _whisper is None:
            from faster_whisper import WhisperModel
            _whisper = WhisperModel(WHISPER, device="cpu", compute_type="int8")
        segments, _ = _whisper.transcribe(io.BytesIO(audio), language="en", beam_size=1,
                                          vad_filter=False, condition_on_previous_text=False)
        return " ".join(s.text.strip() for s in segments).strip()[:200]


def chat_json(prompt, schema, keys=None, temperature=0.4, predict=80):
    """Ask the local chat model for one JSON object. Returns the object, or None."""
    body = json.dumps({
        "model": MODEL, "stream": False, "think": False,
        "messages": [{"role": "user", "content": prompt}],
        "format": schema,
        "options": {"temperature": temperature, "num_ctx": 2048, "num_predict": predict},
    }).encode()
    for base in OLLAMA:
        try:
            req = urllib.request.Request(base + "/api/chat", data=body, headers={"Content-Type": "application/json"})
            with urllib.request.urlopen(req, timeout=25) as r:
                out = json.loads(r.read())
            parsed = json.loads(out["message"]["content"])
            if keys is not None:
                key = parsed.get("key", "")
                return key if key in keys else None
            if isinstance(parsed, dict):
                return parsed
        except Exception as e:
            print(f"ollama at {base}: {e}", file=sys.stderr)
    return None


def ask_ollama(prompt, keys):
    """Ask the chat model for one key; returns '' if nothing usable comes back."""
    return chat_json(prompt, {"type": "object", "properties": {"key": {"type": "string", "enum": keys}}, "required": ["key"]}, keys=keys, temperature=0.5, predict=40) or ""


def pick(q: dict) -> str:
    clips = [c for c in q.get("clips", []) if isinstance(c, dict) and c.get("key") and c.get("text")][:12]
    if not clips:
        return ""
    last = str(q.get("last") or "")
    if len(clips) >= 2:   # never repeat the previous line when there is any other choice
        clips = [c for c in clips if str(c["key"]) != last] or clips
    keys = [str(c["key"]) for c in clips]
    lines = "\n".join(f'{c["key"]} | "{str(c["text"])[:120]}"' for c in clips)
    prompt = (
        "You are the mind of a mimic in a co-op horror maze game. The mimic looks exactly like the player "
        f'{str(q.get("as", "a player"))[:20]} and can replay recordings of that player\'s real voice. '
        f'It is hunting {str(q.get("victim", "another player"))[:20]}, who is about {q.get("distance", "?")} tiles away'
        f'{" in total darkness" if q.get("dark") else ""}.\n'
        "Choose the ONE recording most likely to make the victim trust it and walk toward it: calls for help, "
        '"come here", "over here", "I found it", "wait for me", or their name. Avoid lines that mention the mimic, '
        "that sound like a warning, or that are just noise. "
        "\n\n"
        f"Recordings (key | what is said):\n{lines}\n\n"
        'Answer with JSON only: {"key": "<one of the keys>"}'
    )
    return ask_ollama(prompt, keys)


def make_riddle(q: dict) -> dict:
    """A new riddle from the local model. Empty if the model does not answer."""
    salt = str(q.get("salt") or "")[:80]
    depth = q.get("depth", 1)
    prompt = (
        "You write one original riddle for a hooded figure blocking a dark stone hallway in a co-op maze game. "
        "The riddle must be new, not a famous one, and fair: a careful person can solve it from the words alone. "
        "One or two spoken sentences. The answer is one to three ordinary words. "
        "No gore, no slurs, no instructions about the game's controls. "
        f"Depth {depth}. Variation token (do not mention it): {salt}. "
        'Answer with JSON only: {"riddle": "...", "answer": "..."}'
    )
    schema = {"type": "object", "properties": {"riddle": {"type": "string"}, "answer": {"type": "string"}}, "required": ["riddle", "answer"]}
    out = chat_json(prompt, schema, temperature=0.9, predict=160)
    if not out:
        return {}
    riddle = str(out.get("riddle") or "").strip()
    answer = str(out.get("answer") or "").strip()
    if not riddle or not answer or len(riddle) > 280 or len(answer) > 80:
        return {}
    return {"riddle": riddle, "answer": answer}


def judge_riddle(q: dict) -> dict:
    """The player's words go to the local model, which decides if they solved it."""
    riddle = str(q.get("riddle") or "").strip()[:280]
    answer = str(q.get("answer") or "").strip()[:80]
    guess = str(q.get("guess") or "").strip()[:80]
    if not riddle or not answer or not guess:
        return {}
    prompt = (
        "A player is answering a riddle in a maze game. Decide if their answer means the same thing as the intended answer. "
        "Accept a paraphrase, a synonym, or a missing 'a' or 'the'. Reject a different idea, a joke, or a blank. "
        "Do not reveal the answer.\n"
        f"Riddle: {riddle}\nIntended answer: {answer}\nPlayer wrote: {guess}\n"
        'Answer with JSON only: {"ok": true} or {"ok": false}'
    )
    schema = {"type": "object", "properties": {"ok": {"type": "boolean"}}, "required": ["ok"]}
    out = chat_json(prompt, schema, temperature=0, predict=24)
    if not out or not isinstance(out.get("ok"), bool):
        return {}
    return {"ok": out["ok"]}


def _clip(v, n):
    return " ".join(str(v or "").split())[:n]


def npc_line(q: dict) -> dict:
    """One spoken line from a market merchant in the desert door room, in character. Empty if the model does not answer."""
    name = _clip(q.get("name"), 40)
    if not name:
        return {}
    role, story, manner, knows = _clip(q.get("role"), 160), _clip(q.get("story"), 900), _clip(q.get("manner"), 300), _clip(q.get("knows"), 500)
    secret, mood = _clip(q.get("secret"), 300), _clip(q.get("mood"), 40) or "polite"
    cr = q.get("crawler") if isinstance(q.get("crawler"), dict) else {}
    who = _clip(cr.get("name"), 24) or "the crawler"
    what = " ".join(x for x in (f"level {int(cr.get('level') or 1)}" if str(cr.get("level", "")).isdigit() else "",
                                _clip(cr.get("race"), 20), _clip(cr.get("job"), 20)) if x)
    lines = []
    for h in (q.get("history") if isinstance(q.get("history"), list) else [])[-6:]:
        if isinstance(h, dict) and h.get("text"):
            lines.append(f'{name if h.get("who") == "npc" else who}: "{_clip(h.get("text"), 200)}"')
    say, topic = _clip(q.get("say"), 140), _clip(q.get("topic"), 12)
    asked = (f'{who} says to you: "{say}"' if say else {
        "self": f"{who} asks you about yourself.",
        "market": f"{who} asks you what this market is like.",
        "others": f"{who} asks what you think of the others in the market.",
    }.get(topic, f"{who} greets you."))
    prompt = (
        f"You are {name}, {role}, in a busy desert market that dungeon crawlers find behind a strange door. Stay fully in character.\n"
        f"Your back story: {story}\n"
        f"How you talk: {manner}\n"
        f"What you think of the others in the market: {knows}\n"
        + (f"You trust this crawler, so if they ask, you may share your secret: {secret}\n" if secret else
           "You keep a secret, but you do not trust this crawler enough yet. If they pry, change the subject in character.\n")
        + f"You feel {mood} toward {who}" + (f", a {what}" if what else "") + ".\n"
        + ("The conversation so far:\n" + "\n".join(lines) + "\n" if lines else "")
        + f"Now {asked}\n"
        "Write only what you say out loud: one to three short sentences, under 45 words. No stage directions, no actions in asterisks, "
        "no emoji, no lists. Keep it friendly for all ages. Never mention being an AI, a model, a prompt or a game. "
        "If they ask about something you would not know, answer the way you would. If they are unkind, react in character.\n"
        f"Set warmth to 1 if {who} was kind or interesting to talk to, -1 if they were rude or cruel, otherwise 0.\n"
        'Answer with JSON only: {"line": "...", "warmth": 0}'
    )
    schema = {"type": "object", "properties": {"line": {"type": "string"}, "warmth": {"type": "integer", "enum": [-1, 0, 1]}},
              "required": ["line", "warmth"]}
    out = chat_json(prompt, schema, temperature=0.8, predict=140)
    if not out:
        return {}
    line = " ".join(str(out.get("line") or "").split())
    if not line or len(line) > 400:
        return {}
    w = out.get("warmth")
    return {"line": line, "warmth": w if w in (-1, 0, 1) else 0}


class Handler(BaseHTTPRequestHandler):
    server_version = "MimicBrain/1"

    def _cors(self):
        origin = self.headers.get("Origin", "")
        if origin in ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.send_header("Access-Control-Allow-Private-Network", "true")
            self.send_header("Access-Control-Max-Age", "600")

    def _json(self, code, obj):
        data = json.dumps(obj).encode()
        self.send_response(code)
        self._cors()
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _allowed(self):
        # a page from anywhere else on the web may not use this service
        origin = self.headers.get("Origin")
        return origin is None or origin in ORIGINS

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        if self.path.rstrip("/") == "/emberdeep/health":
            return self._json(200, {"ok": True, "model": MODEL, "whisper": WHISPER})
        self._json(404, {"error": "not found"})

    def do_POST(self):
        if not self._allowed():
            return self._json(403, {"error": "origin not allowed"})
        path = self.path.rstrip("/")
        try:
            n = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            n = -1
        try:
            if path == "/emberdeep/transcribe":
                global _pending
                if not 0 < n <= MAX_CLIP:
                    return self._json(413, {"error": "clip too large"})
                with _pending_lock:
                    busy = _pending >= MAX_PENDING
                    if not busy:
                        _pending += 1
                if busy:   # shed load: the game treats a non-200 as "no text"
                    self.rfile.read(n)
                    return self._json(503, {"error": "busy"})
                try:
                    return self._json(200, {"text": transcribe(self.rfile.read(n))})
                finally:
                    with _pending_lock:
                        _pending -= 1
            if path == "/emberdeep/pick":
                if not 0 < n <= MAX_JSON:
                    return self._json(413, {"error": "request too large"})
                q = json.loads(self.rfile.read(n))
                key = pick(q if isinstance(q, dict) else {})
                return self._json(200, {"key": key} if key else {})
            if path == "/emberdeep/riddle":
                if not 0 < n <= MAX_JSON:
                    return self._json(413, {"error": "request too large"})
                q = json.loads(self.rfile.read(n))
                made = make_riddle(q if isinstance(q, dict) else {})
                return self._json(200, made)
            if path == "/emberdeep/npc":
                if not 0 < n <= MAX_JSON:
                    return self._json(413, {"error": "request too large"})
                q = json.loads(self.rfile.read(n))
                return self._json(200, npc_line(q if isinstance(q, dict) else {}))
            if path == "/emberdeep/judge":
                if not 0 < n <= MAX_JSON:
                    return self._json(413, {"error": "request too large"})
                q = json.loads(self.rfile.read(n))
                judged = judge_riddle(q if isinstance(q, dict) else {})
                return self._json(200, judged)
        except Exception as e:
            print(f"{path}: {e}", file=sys.stderr)
            return self._json(500, {"error": "failed"})
        self._json(404, {"error": "not found"})

    def log_message(self, fmt, *args):   # one short line per request, no clip contents
        print(f"{self.command} {self.path.split('?')[0]} -> {args[1] if len(args) > 1 else ''}", file=sys.stderr)


if __name__ == "__main__":
    print(f"Mimic brain on http://127.0.0.1:{PORT}/emberdeep  (model {MODEL}, whisper {WHISPER})")
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
