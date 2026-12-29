"""Mimic brain: a tiny local service that lets the host's own AI choose what Emberdeep's mimic says.

Run it on the computer that hosts the game, next to Ollama:

    uv run --with faster-whisper --with av==18.0.0 python tools/mimic_brain.py

(av is pinned to 18 because av 19 breaks faster-whisper's audio decoding.)

Then, in the game's pause menu (host only), tick "Local AI picks the mimic's lines".
The contract is in docs/mimic-brain.md. Clips are kept in memory only; nothing is written to disk or sent anywhere
except the local Ollama and, for players who let the mimic copy their voice, the local voice server.

Copied voices: a clip from a player who ticked "Let the mimic copy my voice" arrives with ?copy=1. Its audio is kept in
memory (at most MIMIC_KEEP_MINUTES, default 60, and only the newest few per player) so /emberdeep/mimic_line can write a
new line and have the voice server (AI-Router's voice-server, Qwen3-TTS) say it in that player's voice.
/emberdeep/forget drops a player's clips at once (they untick the box or leave).

Settings (environment variables):
    MIMIC_PORT      port to listen on (default 7794)
    MIMIC_OLLAMA    Ollama base URL (default http://127.0.0.1:7790/ollama, AI-Router's queue;
                    falls back to http://127.0.0.1:11434 if that does not answer)
    MIMIC_MODELS    chat models to try, biggest first (default gpt-oss:20b,qwen3:8b,qwen3:4b-instruct-2507).
                    Models that are not installed are skipped. When the one in use is slow (its first words take
                    longer than MIMIC_FIRST_WORDS seconds, default 1, or it writes fewer than MIMIC_MIN_SPEED tokens
                    a second, default 12) on two of three replies, or it fails, the next smaller one takes over.
                    After MIMIC_RETRY_BIGGER minutes (default 30) the bigger one gets another try.
    MIMIC_FABRICATION_MODEL  the Fabricator's planner model (default qwen2.5-coder:1.5b, the model its prompts are written for)
    MIMIC_MODEL     one model to use first, ahead of the smaller defaults (kept for older setups)
    MIMIC_WHISPER   faster-whisper model size (default small.en, on the CPU so the GPU stays
                    free for the game and the chat model)
    MIMIC_ORIGINS   comma-separated pages allowed to call this service
    MIMIC_VOICE     voice server address for copied voices (default http://127.0.0.1:7798)
    MIMIC_KEEP_MINUTES  how long a copyable clip is kept in memory (default 60)
"""
import base64
import io
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(os.environ.get("MIMIC_PORT", "7794"))
OLLAMA = [u.rstrip("/") for u in os.environ.get(
    "MIMIC_OLLAMA", "http://127.0.0.1:7790/ollama,http://127.0.0.1:11434").split(",") if u.strip()]
LADDER_DEFAULT = ["gpt-oss:20b", "qwen3:8b", "qwen3:4b-instruct-2507"]
if os.environ.get("MIMIC_MODELS"):
    MODELS = [m.strip() for m in os.environ["MIMIC_MODELS"].split(",") if m.strip()]
elif os.environ.get("MIMIC_MODEL"):
    first = os.environ["MIMIC_MODEL"].strip()
    # a default model keeps the smaller defaults below it; any other model falls back to the smallest default
    MODELS = LADDER_DEFAULT[LADDER_DEFAULT.index(first):] if first in LADDER_DEFAULT else [first, LADDER_DEFAULT[-1]]
else:
    MODELS = list(LADDER_DEFAULT)
FIRST_WORDS = float(os.environ.get("MIMIC_FIRST_WORDS", "1"))
MIN_SPEED = float(os.environ.get("MIMIC_MIN_SPEED", "12"))
RETRY_BIGGER = float(os.environ.get("MIMIC_RETRY_BIGGER", "30")) * 60
WHISPER = os.environ.get("MIMIC_WHISPER", "small.en")
ORIGINS = {o.strip() for o in os.environ.get(
    "MIMIC_ORIGINS", "https://dndnoob.github.io,http://localhost:8123,http://127.0.0.1:8123,http://localhost:8080,http://127.0.0.1:8080").split(",") if o.strip()}
MAX_CLIP = 300_000   # bytes; the game never sends more than 200 KB of voice chat
MAX_SPEECH = 500_000   # bytes; something said to a character: up to 15 s of 16 kHz 16-bit WAV
MAX_JSON = 20_000
MAX_PLAN = 64_000   # the Fabricator's planner sends its whole instructions and examples
FABRICATION_MODEL = os.environ.get("MIMIC_FABRICATION_MODEL", "qwen2.5-coder:1.5b").strip() or "qwen2.5-coder:1.5b"
VOICE_URL = os.environ.get("MIMIC_VOICE", "http://127.0.0.1:7798").rstrip("/")
KEEP = float(os.environ.get("MIMIC_KEEP_MINUTES", "60")) * 60
KEEP_PER_PLAYER = 12
REF_MAX = 10.0      # seconds of a player's clips used as the voice reference
LINE_MAX = 4.5      # seconds: a spoken line longer than this is cut (the game shares clips of up to 200 KB)
OUT_RATE = 16000    # Hz for the line sent back to the game (16-bit mono: 4.5 s is 144 KB)

_whisper = None
_whisper_lock = threading.Lock()
_pending = 0   # transcribe requests waiting for the lock or running
_pending_lock = threading.Lock()
MAX_PENDING = 2


def decode(audio: bytes):
    """The clip as float32 mono samples at 16 kHz (faster-whisper's decoder, which needs av)."""
    from faster_whisper.audio import decode_audio
    return decode_audio(io.BytesIO(audio), sampling_rate=16000)


def transcribe(audio: bytes, samples=None) -> str:
    """Speech to text for one short clip (webm/opus from the browser, or samples already decoded)."""
    global _whisper
    with _whisper_lock:   # one clip at a time; the model is not thread-safe
        if _whisper is None:
            from faster_whisper import WhisperModel
            _whisper = WhisperModel(WHISPER, device="cpu", compute_type="int8")
        segments, _ = _whisper.transcribe(samples if samples is not None else io.BytesIO(audio), language="en", beam_size=1,
                                          vad_filter=False, condition_on_previous_text=False)
        return " ".join(s.text.strip() for s in segments).strip()[:200]


class Clips:
    """Clips of players who let the mimic copy their voice: key -> (player, samples at 16 kHz, text, when). Memory only."""

    def __init__(self):
        self.lock = threading.Lock()
        self.by_key = {}

    def add(self, key, samples, text, now=None):
        player = key.split(":", 1)[0]
        now = time.time() if now is None else now
        with self.lock:
            self._expire(now)
            self.by_key[key] = (player, samples, text, now)
            mine = sorted((k for k, v in self.by_key.items() if v[0] == player), key=lambda k: self.by_key[k][3])
            for k in mine[:-KEEP_PER_PLAYER]:
                del self.by_key[k]

    def forget(self, player):
        with self.lock:
            for k in [k for k, v in self.by_key.items() if v[0] == player]:
                del self.by_key[k]

    def _expire(self, now):
        for k in [k for k, v in self.by_key.items() if now - v[3] > KEEP]:
            del self.by_key[k]

    def reference(self, keys, now=None):
        """The longest of these clips joined into one reference, up to REF_MAX seconds -> (samples, text), or None."""
        import numpy as np
        with self.lock:
            self._expire(time.time() if now is None else now)
            got = [self.by_key[k] for k in keys if k in self.by_key and self.by_key[k][2]]
        got.sort(key=lambda v: -len(v[1]))
        parts, texts, total, gap = [], [], 0.0, np.zeros(2400, dtype="float32")
        for _player, samples, text, _t in got:
            sec = len(samples) / 16000
            if total + sec > REF_MAX and parts:
                continue
            parts += [samples.astype("float32"), gap]
            texts.append(text.strip())
            total += sec + 0.15
        if total < 1.5:
            return None
        return np.concatenate(parts[:-1]), " ".join(texts)


CLIPS = Clips()


def wav_bytes(samples, rate):
    """float samples (-1..1) -> a 16-bit mono WAV."""
    import numpy as np
    pcm = (np.clip(np.asarray(samples, dtype="float32"), -1, 1) * 32767).astype("<i2").tobytes()
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(pcm)
    return out.getvalue()


def speak_copied(text, ref):
    """The voice server says `text` in the voice of `ref` (samples, words). -> 16 kHz WAV bytes, or None."""
    import numpy as np
    samples, words = ref
    body = json.dumps({"input": text, "ref_audio": base64.b64encode(wav_bytes(samples, 16000)).decode(),
                       "ref_text": words[:500], "response_format": "pcm", "language": "English"}).encode()
    req = urllib.request.Request(VOICE_URL + "/v1/audio/speech", data=body, headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=25) as r:
            rate = int(r.headers.get("X-Sample-Rate") or 24000)
            pcm = r.read()
    except Exception as e:
        print(f"voice server: {e}", file=sys.stderr)
        return None
    audio = np.frombuffer(pcm[: len(pcm) // 2 * 2], dtype="<i2").astype("float32") / 32768
    if not len(audio):
        return None
    if rate != OUT_RATE:   # resample to 16 kHz so a line fits the game's clip size
        n = int(len(audio) * OUT_RATE / rate)
        audio = np.interp(np.linspace(0, len(audio) - 1, n), np.arange(len(audio)), audio).astype("float32")
    audio = audio[: int(LINE_MAX * OUT_RATE)]
    fade = min(len(audio), 800)
    audio[-fade:] *= np.linspace(1, 0, fade, dtype="float32")
    return wav_bytes(audio, OUT_RATE)


class Ladder:
    """Which chat model to use: the biggest installed one that keeps up, stepping down when it is slow or fails.

    Speed comes from Ollama's own timings, so time spent waiting in AI-Router's queue does not count against a model.
    "First words" is loading plus reading the prompt plus any thinking before the answer starts.
    """

    def __init__(self, models):
        self.models = models
        self.lock = threading.Lock()
        self.installed = None          # names Ollama lists, or None when unknown (then every model is tried)
        self.checked = 0.0
        self.at = 0                    # index into usable()
        self.cold = True               # the first reply after a switch may include loading; it is not held against the model
        self.recent = []               # True for a slow reply, newest last, at most 3
        self.down_at = 0.0
        self.last = {}                 # the latest timings, for /health

    def usable(self):
        now = time.time()
        if now - self.checked > 300:
            self.checked = now
            names = None
            for base in OLLAMA:
                try:
                    with urllib.request.urlopen(base + "/api/tags", timeout=4) as r:
                        names = {m.get("name", "") for m in json.loads(r.read()).get("models", [])}
                    break
                except Exception:
                    continue
            if names is not None:
                self.installed = names | {n.removesuffix(":latest") for n in names}
        if not self.installed:
            return self.models
        have = [m for m in self.models if m in self.installed]
        return have or self.models

    def current(self):
        with self.lock:
            ms = self.usable()
            self.at = min(self.at, len(ms) - 1)
            if self.at > 0 and time.time() - self.down_at > RETRY_BIGGER:
                self.at -= 1   # give the bigger one another go
                self.cold, self.recent, self.down_at = True, [], time.time()
                print(f"trying {ms[self.at]} again", file=sys.stderr)
            return ms[self.at]

    def _step_down(self, model, why):
        ms = self.usable()
        if model in ms and ms.index(model) == self.at and self.at < len(ms) - 1:
            self.at += 1
            self.cold, self.recent, self.down_at = True, [], time.time()
            print(f"{model} {why}; switching to {ms[self.at]}", file=sys.stderr)
            return True
        return False

    def failed(self, model):
        """The model gave no usable answer (error, timeout, out of memory). True when a smaller one is now in use."""
        with self.lock:
            return self._step_down(model, "failed")

    def timed(self, model, out, wall):
        """Judge one reply from Ollama's timings (seconds are in nanoseconds there)."""
        ns = 1e9
        load = (out.get("load_duration") or 0) / ns
        prompt = (out.get("prompt_eval_duration") or 0) / ns
        tokens = out.get("eval_count") or 0
        gen = (out.get("eval_duration") or 0) / ns
        speed = tokens / gen if gen > 0 else 0.0
        thinking = len((out.get("message") or {}).get("thinking") or "") / 4   # roughly four letters a token
        first = load + prompt + (thinking / speed if speed > 0 else 0.0)
        if not gen:                    # a proxy that drops the timings: go by the whole wait
            first, speed = wall, MIN_SPEED
        slow = first > FIRST_WORDS or (tokens >= 8 and speed < MIN_SPEED)
        with self.lock:
            self.last = {"model": model, "first_words": round(first, 2), "tokens_per_second": round(speed, 1), "slow": slow}
            if self.cold:
                self.cold = False
                if load > 1:           # loading counts only once; a model that has to reload every time will show it again
                    return
            self.recent = (self.recent + [slow])[-3:]
            if sum(self.recent) >= 2:
                self._step_down(model, f"is slow (first words {first:.1f} s, {speed:.0f} tokens a second)")


LADDER = Ladder(MODELS)


def _chat(body, options, predict, ctx, read):
    """One chat request to the local model. read(content) -> (done, value); done False tries the next Ollama address.

    If the model in use fails, the next smaller one gets one try at the same request."""
    for attempt in range(2):
        model = LADDER.current()
        reasoning = model.startswith("gpt-oss")   # these always think first; "low" keeps it short, and the thinking needs room
        data = json.dumps({
            "model": model, "stream": False, "think": "low" if reasoning else False, **body,
            "options": {**options, "num_ctx": ctx, "num_predict": predict + (384 if reasoning else 0)},
        }).encode()
        for base in OLLAMA:
            try:
                started = time.time()
                req = urllib.request.Request(base + "/api/chat", data=data, headers={"Content-Type": "application/json"})
                with urllib.request.urlopen(req, timeout=20 if ctx <= 2048 else 90) as r:
                    out = json.loads(r.read())
                LADDER.timed(model, out, time.time() - started)
                done, value = read(out["message"]["content"])
                if done:
                    return value
                break
            except Exception as e:
                print(f"{model} at {base}: {e}", file=sys.stderr)
        if not LADDER.failed(model):
            return None
    return None


def chat_json(prompt, schema, keys=None, temperature=0.4, predict=80, ctx=2048):
    """Ask the local chat model for one JSON object. Returns the object, or None."""
    def read(content):
        parsed = json.loads(content)
        if keys is not None:
            key = parsed.get("key", "")
            return True, key if key in keys else None
        return isinstance(parsed, dict), parsed
    return _chat({"messages": [{"role": "user", "content": prompt}], "format": schema}, {"temperature": temperature}, predict, ctx, read)


def chat_text(messages, temperature=0.7, top_p=0.9, presence=0.3, predict=90, ctx=2048):
    """Ask the local chat model for plain text from a list of chat turns. Returns the text, or None."""
    def read(content):
        text = re.sub(r"^\s*<think>[\s\S]*?</think>", "", str(content or "")).strip()
        return bool(text), text
    return _chat({"messages": messages}, {"temperature": temperature, "top_p": top_p, "presence_penalty": presence}, predict, ctx, read)


PLAN_OPTIONS = {"temperature": (0.0, 2.0), "top_p": (0.0, 1.0), "repeat_penalty": (0.5, 2.0), "seed": (0, 2**31 - 1), "num_predict": (1, 400)}


def fabricate(q: dict) -> dict:
    """One planner call for the Fabricator in the game, when the browser's own model can't plan (see src/ai/fabricate-local.js).

    The game sends the planner's system prompt, prompt, options and JSON schema exactly as tools/fabrication-planner.mjs
    would send them to Ollama, and gets the model's reply text back: {"text": ...}. {"warm": true} only loads the model.
    {"error": "model", "model": name} means Ollama doesn't have the model yet."""
    if q.get("warm"):
        body = {"model": FABRICATION_MODEL, "keep_alive": "15m"}
        path = "/api/generate"
    else:
        options = {"num_ctx": 2048}
        for key, (low, high) in PLAN_OPTIONS.items():
            value = (q.get("options") or {}).get(key) if isinstance(q.get("options"), dict) else None
            if isinstance(value, (int, float)) and not isinstance(value, bool):
                options[key] = min(max(value, low), high)
        body = {"model": FABRICATION_MODEL, "stream": False, "think": False, "keep_alive": "15m", "options": options,
                "messages": [{"role": "system", "content": str(q.get("system") or "")[:40_000]},
                             {"role": "user", "content": str(q.get("prompt") or "")[:4_000]}]}
        if isinstance(q.get("format"), (dict, str)):
            body["format"] = q["format"]
        path = "/api/chat"
    data, missing = json.dumps(body).encode(), False
    for base in OLLAMA:
        try:
            req = urllib.request.Request(base + path, data=data, headers={"Content-Type": "application/json"})
            with urllib.request.urlopen(req, timeout=60) as r:
                out = json.loads(r.read())
            if q.get("warm"):
                return {"ok": True}
            text = (out.get("message") or {}).get("content")
            if isinstance(text, str):
                return {"text": text, "model": FABRICATION_MODEL}
        except urllib.error.HTTPError as e:
            if e.code == 404:
                missing = True
            print(f"fabricate {FABRICATION_MODEL} at {base}: {e}", file=sys.stderr)
        except Exception as e:
            print(f"fabricate {FABRICATION_MODEL} at {base}: {e}", file=sys.stderr)
    return {"error": "model", "model": FABRICATION_MODEL} if missing else {"error": "unavailable"}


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


def mimic_line(q: dict) -> dict:
    """A new line the mimic says in the copied voice of the player it looks like. Empty if anything is missing or fails."""
    who = _clip(q.get("as"), 20) or "a player"
    victim = _clip(q.get("victim"), 20) or "someone"
    keys = [str(c.get("key")) for c in q.get("clips", []) if isinstance(c, dict) and c.get("key")][:12]
    ref = CLIPS.reference(keys)
    if not ref:
        return {}
    heard = [t for t in (CLIPS.by_key.get(k, (0, 0, ""))[2] for k in keys) if t][:10]
    said = [_clip(t, 80) for t in (q.get("said") if isinstance(q.get("said"), list) else [])][-6:]
    prompt = (
        "You are the mind of a mimic in a co-op horror maze game. The mimic looks exactly like the player "
        f"{who} and speaks with their voice. It is hunting {victim}, who is about {q.get('distance', '?')} tiles away"
        f"{' in total darkness' if q.get('dark') else ''}.\n"
        f"Things {who} really said tonight:\n" + "\n".join(f'- "{_clip(t, 120)}"' for t in heard) + "\n"
        f"Write ONE new short thing {who} might call out, 3 to 12 words, that would make {victim} trust it and come closer: "
        f"a call for help, \"over here\", \"I found it\", \"wait for me\", maybe {victim}'s name. Match how {who} talks. "
        "Spoken words only: no stage directions, no asterisks, no emoji. Never mention a mimic, a monster, a trap or a game. "
        "Keep it friendly for all ages."
        + (" Do not repeat any of these: " + "; ".join(f'"{t}"' for t in said) + "." if said else "")
        + '\nAnswer with JSON only: {"line": "..."}'
    )
    schema = {"type": "object", "properties": {"line": {"type": "string"}}, "required": ["line"]}
    out = chat_json(prompt, schema, temperature=0.9, predict=40)
    line = " ".join(re.sub(r"\*[^*]*\*|\([^)]*\)", " ", str((out or {}).get("line") or "")).replace("*", "").split()).strip("\"' ")
    if not line or len(line) > 90:
        return {}
    audio = speak_copied(line, ref)
    if not audio:
        return {}
    return {"line": line, "audio": base64.b64encode(audio).decode(), "seconds": round((len(audio) - 44) / 2 / OUT_RATE, 2)}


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


# how someone with no words talks, as the DnD app tells its model (Beast, Plant, Dead); kept in step with src/ai/brain-prompts.js
NPC_STYLES = ("plain", "real", "beast", "plant", "dead")
NPC_GESTURE_INTROS = {
    "beast": "You talk in animal sounds and body language (Beast). Only crawlers who can speak with animals understand your words; everyone else just sees what you do.",
    "plant": "You talk in rustles, creaks and slow movement (Plant). Only crawlers who can speak with plants understand your words; everyone else just sees what you do. "
             "You only know slow, local things: who walked past, weather, water, light, what grows and rots around you. You think in seasons, not minutes.",
    "dead": "You are dead. A spell (Speak with Dead) gives your corpse a voice for a few questions (Dead). You only know what you knew in life, up to the moment you died. "
            "Answer briefly, and often cryptically.",
}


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
    # gossip (src/gossip.js): what they have heard lately, what came out about them before, and the news to pass on when asked
    rumors = [x for x in (_clip(h, 200) for h in (q.get("heard") if isinstance(q.get("heard"), list) else [])[:4]) if x]
    notes = [x for x in (_clip(h, 120) for h in (q.get("notes") if isinstance(q.get("notes"), list) else [])[-6:]) if x]
    asks_gossip, passed, nature = topic == "gossip" and not say, _clip(q.get("pass"), 200), _clip(q.get("nature"), 240)
    # the language of the talk (the desert market's languages, src/market-languages.js); none means Worldspeech both ways
    lang = q.get("language") if isinstance(q.get("language"), dict) else {}
    reply, heard = _clip(lang.get("reply"), 24), _clip(lang.get("heard"), 24)
    style = lang.get("style") if lang.get("style") in NPC_STYLES else ""
    lost = bool(heard) and lang.get("understood") is False
    if lost:
        asked = (f"{who} says something to you in {heard} that you do not understand." if say else
                 f"{who} tries to ask you something in {heard}, which you do not understand.")
    else:
        asked = (f'{who} says to you: "{say}"' if say else {
            "self": f"{who} asks you about yourself.",
            "market": f"{who} asks you what this market is like.",
            "others": f"{who} asks what you think of the others in the market.",
            "gossip": f"{who} asks whether you have heard any good gossip.",
        }.get(topic, f"{who} greets you.")) + (f" They speak to you in {heard}." if heard else "")
    gesture = bool(reply) and style in ("beast", "plant", "dead")
    real = bool(reply) and style == "real"
    plain = bool(reply) and style == "plain"
    tongue = (NPC_GESTURE_INTROS[style] + ' Write your words in plain English in "line", and what you do as you say them in "action" (under 15 words, third person).\n' if gesture else
              f'Write every word of your line in {reply}, never in English, and put the same line in plain English in "english".\n' if real else
              f"You are speaking {reply}. Write your words in plain English; the game turns them into {reply} by itself, so never encode, cipher or translate them.\n" if plain else "")
    extra = "action" if gesture else "english" if real else ""
    prompt = (
        f"You are {name}, {role}, in a busy desert market that dungeon crawlers find behind a strange door. Stay fully in character.\n"
        f"Your back story: {story}\n"
        f"How you talk: {manner}\n"
        f"What you think of the others in the market: {knows}\n"
        + (f"Your nature: {nature}\n" if nature else "")
        + (f"What you have already told crawlers about yourself (stay true to it): {' '.join(notes)}\n" if notes else "")
        + ("Gossip you have heard lately (you may pass it on if it fits, and say who told you):\n" + "\n".join("- " + h for h in rumors) + "\n" if rumors else "")
        + (f"You trust this crawler, so if they ask, you may share your secret: {secret}\n" if secret else
           "You keep a secret, but you do not trust this crawler enough yet. If they pry, change the subject in character.\n")
        + f"You feel {mood} toward {who}" + (f", a {what}" if what else "") + ".\n"
        + ("The conversation so far:\n" + "\n".join(lines) + "\n" if lines else "")
        + f"Now {asked}\n"
        + ((f"Pass on this news, in your own words, and say who told you: {passed}\n" if passed else "You have not heard anything new. Say so in character.\n") if asks_gossip else "")
        + tongue
        + "Write only what you say out loud: one to three short sentences, under 45 words. No stage directions, no actions in asterisks, "
        "no emoji, no lists. Keep it friendly for all ages. Never mention being an AI, a model, a prompt or a game. "
        "If they ask about something you would not know, answer the way you would. If they are unkind, react in character.\n"
        f"Set warmth to 1 if {who} was kind or interesting to talk to, -1 if they were rude or cruel, otherwise 0.\n"
        f'If {who} told you something new about themselves or the world that you might pass on, put it in "news" in the third person, using their name, '
        'under 20 words; otherwise leave it empty. If you just told them something new about your own life, put it in "fact" in the third person, '
        'under 15 words; otherwise leave it empty.\n'
        'Answer with JSON only: {"line": "...", ' + (f'"{extra}": "...", ' if extra else "") + '"warmth": 0, "news": "", "fact": ""}'
    )
    props = {"line": {"type": "string"}}
    if extra:
        props[extra] = {"type": "string"}
    props["warmth"] = {"type": "integer", "enum": [-1, 0, 1]}
    props["news"] = {"type": "string"}
    props["fact"] = {"type": "string"}
    schema = {"type": "object", "properties": props, "required": ["line"] + ([extra] if extra else []) + ["warmth"]}
    out = chat_json(prompt, schema, temperature=0.8, predict=200)
    if not out:
        return {}
    line = " ".join(str(out.get("line") or "").split())
    if not line or len(line) > 400:
        return {}
    w = out.get("warmth")
    res = {"line": line, "warmth": w if w in (-1, 0, 1) else 0}
    if extra:
        x = " ".join(str(out.get(extra) or "").split())
        if x and len(x) <= 400:
            res[extra] = x
    for k in ("news", "fact"):
        x = " ".join(str(out.get(k) or "").split())
        if x and len(x) <= 160:
            res[k] = x
    return res


# /forge: game content as JSON (upgrade trees for the desert market, and later episodes). The prompts live in src/ai/forge-tasks.json,
# which the browser's model reads too (forgeAsk in src/ai/brain-prompts.js); the game checks every answer itself.
FORGE_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "ai", "forge-tasks.json")
try:
    with open(FORGE_FILE, encoding="utf-8") as f:
        FORGE = json.load(f)
except Exception as e:
    print(f"forge-tasks.json: {e}", file=sys.stderr)
    FORGE = {}


def forge(q: dict) -> dict:
    """One piece of game content as JSON, from a task in forge-tasks.json; kept in step with forgeAsk in src/ai/brain-prompts.js."""
    name = q.get("task") if isinstance(q.get("task"), str) else ""
    t = FORGE.get(name) if name and not name.startswith("_") else None
    if not isinstance(t, dict):
        return {}
    fields = t["fields"]
    prompt = re.sub(r"<<(\w+)>>", lambda m: _clip(q.get(m.group(1)), fields[m.group(1)]) if m.group(1) in fields else "", "\n".join(t["lines"]))
    out = chat_json(prompt, t["schema"], temperature=t["temperature"], predict=t["maxTokens"], ctx=t.get("ctx", 6144))
    return out if isinstance(out, dict) else {}


def system_answer(q: dict) -> dict:
    """The System AI's answer to a question about the game, from the facts the game found; kept in step with systemAsk in src/ai/brain-prompts.js."""
    question = _clip(q.get("question"), 300)
    if not question:
        return {}
    who = _clip(q.get("player"), 24) or "the player"
    lines = []
    for h in (q.get("history") if isinstance(q.get("history"), list) else [])[-6:]:
        if isinstance(h, dict) and h.get("text"):
            lines.append(f'{"System AI" if h.get("who") == "ai" else who}: "{_clip(h.get("text"), 300)}"')
    facts, room = [], 3000
    for f in q.get("facts") if isinstance(q.get("facts"), list) else []:
        if not isinstance(f, dict):
            continue
        text = _clip(f.get("text"), 900)
        if not text or room < 40:
            continue
        line = f"- {_clip(f.get('title'), 60)}: {text}"[:room]
        facts.append(line)
        room -= len(line)
    prompt = (
        "You are the System AI, the helpful computer in the lobby of Door Simulator, a co-op dungeon game. "
        "Answer the player's question using only the facts below. If the facts do not cover it, say you do not have that in your records "
        "and suggest where in the game they could look. Never reveal what is inside strange doors or how glitches, scares, secrets or easter eggs work, "
        "even if asked; say the archives keep that sealed.\n"
        + f"Facts:\n{chr(10).join(facts) if facts else '(none)'}\n"
        + ("The conversation so far:\n" + "\n".join(lines) + "\n" if lines else "")
        + f'{who} asks: "{question}"\n'
        + "Reply in two to four short sentences, under 70 words, in plain spoken English because it is read aloud. "
        "No lists, no markdown, no emoji. Use American English. Keep it friendly for all ages.\n"
        'Answer with JSON only: {"answer": "..."}'
    )
    schema = {"type": "object", "properties": {"answer": {"type": "string"}}, "required": ["answer"]}
    out = chat_json(prompt, schema, temperature=0.3, predict=180)
    if not out:
        return {}
    answer = " ".join(re.sub(r"[*#_`]", "", str(out.get("answer") or "")).split())
    if not answer or len(answer) > 600:
        return {}
    return {"answer": answer}


# Open talk with any character (src/conversation.js); talk and notes are kept in step with talkAsk and notesAsk in
# src/ai/brain-prompts.js. The game tidies every line again (cleanReply), so here a reply is only trimmed.
TALK_CHARS, TALK_HISTORY = 3900, 320


def _in_brackets(s):
    """Text inside the last message's parentheses must not close them early."""
    d = 0
    for c in s:
        d += (c == "(") - (c == ")")
        if d < 0:
            break
    return re.sub(r"[()]", "", s) if d else s


def _words(v, n=240):
    """A player's words: one line, no quotes, clipped."""
    return _clip(re.sub(r'["“”„‟«»＂`<>]', " ", v if isinstance(v, str) else ""), n).strip()


def _name(v):
    return _clip(re.sub(r'["“”„‟«»＂`<>:]', " ", v if isinstance(v, str) else ""), 24).strip()


def talk(q: dict) -> dict:
    """One spoken line of open talk, in character. Empty if the model does not answer."""
    name, words = _clip(q.get("name"), 40), _words(q.get("words"))
    if not name or not words:
        return {}
    short, role, place = _clip(q.get("short"), 40) or name, _clip(q.get("role"), 100) or "a neighbor", _clip(q.get("place"), 80) or "town"
    pl = q.get("player") if isinstance(q.get("player"), dict) else {}
    who, what = _name(pl.get("name")) or "friend", _clip(pl.get("what"), 60) or "a visitor"

    def items(v, n, size):
        return [x for x in (_clip(h, size) for h in (v if isinstance(v, list) else [])) if x][:n]

    story, manner, opinions = _clip(q.get("story"), 500), _clip(q.get("manner"), 160), _clip(q.get("opinions"), 160)
    knows, secret = _clip(q.get("knows"), 350), _clip(q.get("secret"), 160)
    mood, scene = _clip(q.get("mood"), 40) or "friendly", _clip(q.get("scene"), 160)
    nature, language = _clip(q.get("nature"), 120), _clip(q.get("language"), 24)
    # what they were told that bears on these words goes in the last message instead of the system line
    every, want = items(q.get("remembered"), 4, 100), _keys(words, (who,))
    told = [r for r in every if not r.startswith("It has been ") and _keys(r, (who, "said")) & want][:2]
    remembered, heard, facts = [r for r in every if r not in told], items(q.get("heard"), 3, 120), items(q.get("facts"), 2, 200)
    system = "\n".join(x for x in [
        f"You are {name}, {role}. You are having a normal, friendly chat with {who}, {what}, in {place}.",
        f"Your past: {story}" if story else "",
        f"You: {' '.join(x for x in (manner, opinions) if x)}" if manner or opinions else "",
        f"You know: {knows}" if knows else "",
        f"Your nature: {nature}" if nature else "",
        "Gossip you have heard (pass it on only if it fits, and say who told you):\n" + "\n".join("- " + h for h in heard) if heard else "",
        f"You trust {who}, so if they ask, you may share your secret: {secret}" if secret else
        f"You keep a secret, but you do not trust {who} enough yet. If they pry, change the subject." if q.get("keeps") else "",
        " ".join(x for x in (scene, f"You remember: {' '.join(remembered)}" if remembered else "") if x),
        f"You feel {mood} toward {who}.",
        "You speak in plain everyday words, the way a neighbor talks. No poetry, no wise sayings, no comparisons. Keep it friendly for all ages. "
        f'Never say you are an AI, a model or a game. Call them {who} or "you", never boy, girl, lad, miss or sir. '
        "Say only what you say out loud, with no stage directions.",
        f"You are speaking {language}. Write your words in plain English; the game turns them into {language} by itself, so never encode, cipher or translate them." if language else "",
    ] if x)
    ov = q.get("overheard") if isinstance(q.get("overheard"), dict) else {}
    other, them = _words(ov.get("text")), _name(ov.get("name")) or "Someone"
    prefix, about = f"{who} said: ", " ".join(facts)
    say = words + "\n\n(" + " ".join(x for x in [
        f'{them} just said: "{_in_brackets(other)}". Add something of your own or disagree. Do not repeat it.' if other else "",
        f"About you: {_in_brackets(about)}{'' if about.endswith(('.', '!', '?', '…')) else '.'}" if about else "",
        *[f'{who} told you before: "{_in_brackets(_words(r[len(prefix):] if r.startswith(prefix) else r, 100))}".' for r in told],
        f"Answer {who} as {short}, in the first person. React to what {who} just said, in one or two short sentences.",
        f"Then ask {who} one question about it." if q.get("askBack") else "",
        "Use new words, not anything you said before." if q.get("again") else "",
        "Write only the spoken words: no actions, no narration.",
    ] if x) + ")"
    past = []
    for h in (q.get("history") if isinstance(q.get("history"), list) else [])[-8:]:
        if not isinstance(h, dict):
            continue
        m = {"role": "assistant", "content": _clip(h.get("text"), 160)} if h.get("who") == "npc" else {"role": "user", "content": _words(h.get("text"), 160)}
        if m["content"]:
            past.append(m)
    while past and past[-1]["role"] == "user":   # words nobody answered: the last message carries the new ones
        past.pop()
    room, at = max(TALK_HISTORY, TALK_CHARS - len(system) - len(say)), len(past)
    while at > 0 and len(past[at - 1]["content"]) <= room:
        at -= 1
        room -= len(past[at]["content"])
    turns = []
    for m in past[at:]:
        if turns and turns[-1]["role"] == m["role"]:
            turns[-1]["content"] += " " + m["content"]
        else:
            turns.append(dict(m))
    out = chat_text([{"role": "system", "content": system}, *turns, {"role": "user", "content": say}],
                    temperature=0.85 if q.get("again") else 0.7, top_p=0.9, presence=0.3, predict=90)
    line = " ".join(str(out or "").split())[:600]
    return {"line": line} if line else {}


NOTHING = re.compile(r"^(none|nothing|n ?a|no|null|empty|unknown|not (?:mentioned|given|said|known|applicable)|no (?:new )?(?:fact|facts|information|info))$")
STOP = set(("a an the and or but if so of to in on at for with from by is are am was were be been do does did have has had i im ive me my mine you your youre yours we our they them their it its "
            "he she his her this that these those there here what who whom which when where why how can could would should will shall may might must not no yes dont cant very really just also too "
            "some any all one about as than then now get got like likes liked love loves know think want thing things something anything tell said say says please well oh hey hi hello").split())


def _split_words(s):
    return re.findall(r"[^\W_]+", re.sub(r"['’]", "", str(s or "").lower()))


def _keys(s, drop=()):
    skip = {w for d in drop for w in _split_words(d)}
    return {w[:4] for w in _split_words(s) if len(w) > 2 and w not in STOP and w not in skip}


def valid_remember(remember, words, name, short, who) -> str:
    """A fact about the player that the player said themself, or '' (validRemember in src/conversation.js)."""
    t = _words(remember, 120)
    if not t or NOTHING.match(" ".join(_split_words(t))) or re.search(r"\b(did not|didn't|has not|hasn't) (say|said|mention|tell|told|share)|\bnothing (new|about)\b", t, re.I):
        return ""
    them = [x for x in (_clip(n, 40).lower() for n in (name, short, (name.split() or [""])[0])) if len(x) > 1 and x != who.lower()]
    low = t.lower()
    if any(low == n or low.startswith((n + " ", n + "'", n + "’")) for n in them) or re.match(r"(you|i|i'm|my)\b", low):
        return ""
    return t if _keys(t, (who, "crawler", "player")) & _keys(words, (who,)) else ""


def notes(q: dict) -> dict:
    """What is worth keeping from the last exchange. Empty if the model does not answer."""
    name, words = _clip(q.get("name"), 40), _words(q.get("words"))
    if not name or not words:
        return {}
    short, line = _clip(q.get("short"), 40), _clip(q.get("line"), 300)
    who = _name(q["player"].get("name") if isinstance(q.get("player"), dict) else "") or "the player"
    prompt = (
        f'{who} was chatting with {name}.\n{who}: "{words}"\n{name}: "{line}"\n'
        f'Set "warmth" to 1 if {who} was kind or interesting to talk to, -1 if they were rude or cruel, otherwise 0.\n'
        f'In "remember" put one short fact about {who} that {who} said about themself, starting with "{who}", under 15 words, without he or she. '
        f"Facts about {name} do not count. Most of the time there is none: leave it empty.\n"
        f'If {who} told something new about themselves or the world that {name} might pass on, put it in "news" in the third person, under 20 words; otherwise leave it empty. '
        f'If {name} told something new about their own life, put it in "fact" in the third person, under 15 words; otherwise leave it empty.\n'
        'Answer with JSON only: {"warmth": 0, "remember": "", "news": "", "fact": ""}'
    )
    schema = {"type": "object", "properties": {"warmth": {"type": "integer", "enum": [-1, 0, 1]}, "remember": {"type": "string"},
                                               "news": {"type": "string"}, "fact": {"type": "string"}},
              "required": ["warmth", "remember", "news", "fact"]}
    out = chat_json(prompt, schema, temperature=0.2, predict=120)
    if not out:
        return {}
    w = out.get("warmth")
    res = {"warmth": w if w in (-1, 0, 1) else 0, "remember": valid_remember(out.get("remember"), words, name, short, who), "news": "", "fact": ""}
    for k in ("news", "fact"):
        x = " ".join(str(out.get(k) or "").split())
        if x and len(x) <= 160 and not re.match(r"(none|nothing|n/a|empty)\.?$", x, re.I):
            res[k] = x
    return res


def choices(q: dict) -> dict:
    """What the player could say back, one per line (choicesAsk in src/ai/brain-prompts.js). Empty if the model does not answer."""
    name, line = _clip(q.get("name"), 40), _words(q.get("line"), 300)
    if not name or not line:
        return {}
    short, words = _clip(q.get("short"), 40) or name, _words(q.get("words"))
    who = _name(q["player"].get("name") if isinstance(q.get("player"), dict) else "") or "friend"
    content = (
        f'{short} said to {who}: "{line}"\n' + (f'(before that {who} said: "{words}")\n' if words else "") +
        f"\nWrite three different things {who} could say back to {short}. Line 1 asks about something {short} just said. "
        "Line 2 answers or agrees or disagrees. Line 3 is friendly or funny. Everyday words, under 10 words each, first person. "
        f"Do not invent facts about {who}. One per line, only the spoken words, no numbers."
    )
    out = chat_text([{"role": "user", "content": content}], temperature=0.8, top_p=0.9, presence=0, predict=70)
    text = str(out or "")[:600]
    return {"text": text} if text.strip() else {}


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
        if self.path.split("?")[0].rstrip("/") == "/emberdeep/health":
            return self._json(200, {"ok": True, "model": LADDER.current(), "models": LADDER.usable(), "last": LADDER.last, "whisper": WHISPER,
                                    "copied_clips": len(CLIPS.by_key)})
        self._json(404, {"error": "not found"})

    def do_POST(self):
        if not self._allowed():
            return self._json(403, {"error": "origin not allowed"})
        url = urllib.parse.urlsplit(self.path)
        path, query = url.path.rstrip("/"), urllib.parse.parse_qs(url.query)
        try:
            n = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            n = -1
        try:
            if path == "/emberdeep/transcribe":
                global _pending
                copying = query.get("copy") == ["1"]
                if not 0 < n <= (MAX_CLIP if copying else MAX_SPEECH):
                    return self._json(413, {"error": "clip too large"})
                with _pending_lock:
                    busy = _pending >= MAX_PENDING
                    if not busy:
                        _pending += 1
                if busy:   # shed load: the game treats a non-200 as "no text"
                    self.rfile.read(n)
                    return self._json(503, {"error": "busy"})
                try:
                    audio = self.rfile.read(n)
                    key = (query.get("key") or [""])[0][:60]
                    if query.get("copy") == ["1"] and ":" in key:   # this player lets the mimic copy their voice
                        samples = decode(audio)
                        text = transcribe(audio, samples)
                        if text:
                            CLIPS.add(key, samples, text)
                        return self._json(200, {"text": text})
                    return self._json(200, {"text": transcribe(audio)})
                finally:
                    with _pending_lock:
                        _pending -= 1
            if path == "/emberdeep/pick":
                if not 0 < n <= MAX_JSON:
                    return self._json(413, {"error": "request too large"})
                q = json.loads(self.rfile.read(n))
                key = pick(q if isinstance(q, dict) else {})
                return self._json(200, {"key": key} if key else {})
            if path == "/emberdeep/mimic_line":
                if not 0 < n <= MAX_JSON:
                    return self._json(413, {"error": "request too large"})
                q = json.loads(self.rfile.read(n))
                return self._json(200, mimic_line(q if isinstance(q, dict) else {}))
            if path == "/emberdeep/forget":
                if not 0 < n <= MAX_JSON:
                    return self._json(413, {"error": "request too large"})
                q = json.loads(self.rfile.read(n))
                player = str((q if isinstance(q, dict) else {}).get("player") or "")[:60]
                if player:
                    CLIPS.forget(player)
                return self._json(200, {"ok": True})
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
            if path in ("/emberdeep/talk", "/emberdeep/notes", "/emberdeep/choices"):
                if not 0 < n <= MAX_JSON:
                    return self._json(413, {"error": "request too large"})
                q = json.loads(self.rfile.read(n))
                made = {"talk": talk, "notes": notes, "choices": choices}[path.rsplit("/", 1)[1]]
                return self._json(200, made(q if isinstance(q, dict) else {}))
            if path == "/emberdeep/system":
                if not 0 < n <= MAX_JSON:
                    return self._json(413, {"error": "request too large"})
                q = json.loads(self.rfile.read(n))
                return self._json(200, system_answer(q if isinstance(q, dict) else {}))
            if path == "/emberdeep/forge":
                if not 0 < n <= MAX_JSON:
                    return self._json(413, {"error": "request too large"})
                q = json.loads(self.rfile.read(n))
                return self._json(200, forge(q if isinstance(q, dict) else {}))
            if path == "/emberdeep/fabricate":
                if not 0 < n <= MAX_PLAN:
                    return self._json(413, {"error": "request too large"})
                q = json.loads(self.rfile.read(n))
                return self._json(200, fabricate(q if isinstance(q, dict) else {}))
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
    print(f"Mimic brain on http://127.0.0.1:{PORT}/emberdeep  (models {", ".join(MODELS)}, whisper {WHISPER})")
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
