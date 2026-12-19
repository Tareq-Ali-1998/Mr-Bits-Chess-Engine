"""Generate original ElevenLabs voice-design previews, with a durable request ledger.

Default is a dry run. --generate makes billable preview requests. Completed or
uncertain requests are never silently retried. Saving a reusable account voice
is a separate step after the creator chooses a preview.
"""
from __future__ import annotations

import argparse
import base64
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import urllib.error
import urllib.request

from elevenlabs_check import LAB, API_ORIGIN, load_api_key

PASSAGE = (
    "Before a chess engine can choose a move, it has to imagine what comes next. "
    "A move. A reply. Another possibility. Mr. Bits is a chess engine built in C plus plus. "
    "It explores those futures by changing one board, following a branch, and returning "
    "exactly to where it started. Every move fits into sixteen bits. The story is how "
    "those small decisions make a much larger search possible."
)
DESIGNS = [
    {"id": "A", "name": "The Thoughtful Storyteller", "direction": "Warm British male; calm curiosity and precise diction.",
     "prompt": "An original English-language educational documentary narrator, an adult man in his thirties with a warm resonant mid-low register and a light contemporary British accent. Intellectually curious, quietly engaging and conversational, with crisp technical diction, natural sentence endings and unhurried expressive pauses. A friendly storyteller inviting a programmer to understand a beautiful idea. Close studio microphone, clean dry recording, comfortable long-form listening.", "seed": 20261201},
    {"id": "B", "name": "The Curious Engineer", "direction": "Clear American male; approachable, thoughtful energy.",
     "prompt": "An original English-language voice for a thoughtful engineering YouTube channel. An adult man around thirty with a distinctive clear mid-register, a gentle natural grain and a neutral American accent. Warm, approachable and alert, with restrained enthusiasm and excellent articulation of technical terms. Speech feels like an intelligent conversation, with varied cadence, comfortable breaths and complete relaxed sentence endings. Clean intimate studio recording suited to fifteen-minute explanations.", "seed": 20261202},
    {"id": "C", "name": "The Clear Guide", "direction": "Warm female alto; confident, inviting technical storytelling.",
     "prompt": "An original English-language educational documentary voice, an adult woman with a warm distinctive lower-alto register and a lightly British international English accent. Calm confidence, genuine curiosity and a welcoming conversational presence. Exceptionally clear technical articulation without stiffness, natural melodic variation, measured pauses and softly resolved sentence endings. An engaging guide through visual mathematics and chess engineering, recorded close and dry in a professional studio.", "seed": 20261203},
]


def save(path: Path, value: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8")


def generate(design: dict, key: str, revision: str) -> dict:
    folder = LAB / "audio/generated/voice-design" / design["id"] / revision
    folder.mkdir(parents=True, exist_ok=True)
    ledger = folder / "request.json"
    payload = {"voice_description": design["prompt"], "model_id": "eleven_ttv_v3",
        "text": PASSAGE, "auto_generate_text": False}
    fingerprint = hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()
    if ledger.exists():
        record = json.loads(ledger.read_text(encoding="utf-8"))
        if record.get("fingerprint") != fingerprint:
            raise RuntimeError("A previous design exists; preserve it and create a new revision directory.")
        if record.get("state") == "complete":
            return record
        raise RuntimeError("A previous request is incomplete/uncertain; inspect it before any paid retry.")
    record = {"design": {k: v for k, v in design.items() if k != "prompt"},
        "fingerprint": fingerprint, "request_payload": payload,
        "requested_utc": datetime.now(timezone.utc).isoformat(), "state": "request_started",
        "previews": [], "saved_as_reusable_voice": False}
    save(ledger, record)
    request = urllib.request.Request(API_ORIGIN + "/v1/text-to-voice/design?output_format=mp3_44100_192",
        data=json.dumps(payload).encode(), headers={"xi-api-key": key,
        "Content-Type": "application/json", "Accept": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(request, timeout=180) as response:
            result = json.load(response)
        for index, preview in enumerate(result.get("previews", []), 1):
            audio = base64.b64decode(preview["audio_base_64"], validate=True)
            output = folder / f"{design['id']}{index}.mp3"
            output.write_bytes(audio)
            record["previews"].append({"choice": f"{design['id']}{index}",
                "file": output.relative_to(LAB).as_posix(), "bytes": len(audio),
                "sha256": hashlib.sha256(audio).hexdigest(),
                "generated_voice_id": preview["generated_voice_id"],
                "duration_seconds": preview.get("duration_secs"),
                "media_type": preview.get("media_type"), "language": preview.get("language")})
        if not record["previews"]:
            raise RuntimeError("Voice design returned no audio previews")
        record.update(state="complete", response_text=result.get("text"),
                      completed_utc=datetime.now(timezone.utc).isoformat())
    except urllib.error.HTTPError as error:
        record.update(state="http_error_no_auto_retry", http_status=error.code)
        detail = error.read(8000).decode("utf-8", errors="replace").replace(key, "[REDACTED]")
        record["provider_error_sanitized"] = detail[:2000]
    except Exception as error:
        record.update(state="uncertain_no_auto_retry", error_type=type(error).__name__)
    save(ledger, record)
    return record


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--generate", action="store_true")
    parser.add_argument("--design", choices=[r["id"] for r in DESIGNS], action="append")
    parser.add_argument("--revision", default="r2")
    args = parser.parse_args()
    if not args.revision.isalnum():
        parser.error("revision must contain letters and digits only")
    selected = [r for r in DESIGNS if not args.design or r["id"] in args.design]
    if not args.generate:
        print(json.dumps({"dry_run": True, "characters_per_design": len(PASSAGE),
            "designs": [{k: row[k] for k in ("id", "name", "direction")} for row in selected]}, indent=2))
        return 0
    key = load_api_key()
    records = []
    for design in selected:
        record = generate(design, key, args.revision)
        records.append(record)
        print(json.dumps({"design": design["id"], "state": record["state"],
            "preview_count": len(record["previews"]), "http_status": record.get("http_status")}))
        if record["state"] != "complete":
            print(record.get("provider_error_sanitized", record.get("error_type", "Inspect request ledger")))
            return 1
    save(LAB / "audio/generated/voice-design/manifest.json", {"text": PASSAGE,
        "purpose": "Three original channel-voice directions; choose before saving a reusable voice.",
        "designs": records})
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
