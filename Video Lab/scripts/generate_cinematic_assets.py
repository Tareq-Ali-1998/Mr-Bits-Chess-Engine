"""Generate the authorized v2 score/effects; dry run unless --generate is set.

Each billable request has a durable ledger written before transmission. An
incomplete, failed or uncertain request is never retried automatically. Original
MP3s remain untouched. Credentials are loaded by the existing secret-safe helper.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import urllib.error
import urllib.request
import uuid

from elevenlabs_check import LAB, API_ORIGIN, load_api_key

ROOT = LAB / "audio/generated/cinematic-v2"
SFX = [
    ("commit", .8, "One close-miked wooden chess piece placed precisely on a felted wooden chessboard. A crisp short contact click with a small warm wood body. Single event immediately at the beginning, followed by quiet. Dry studio sound, no speech, no music, no echo."),
    ("transition", .9, "One short gentle airy cinematic transition. A soft clean breath of air passes across the stereo field and resolves smoothly. Restrained and elegant, no heavy bass boom, no voice, no music. Single event at the beginning."),
    ("encode", 1., "One compact digital encoding confirmation: three tiny clean soft electronic ticks form a brief ascending pattern, rounded sine-pluck timbre. Precise and restrained, suitable underneath quiet narration. Single short event at the beginning, no speech, no music, no harsh alarm."),
    ("restore", 1., "One gentle reverse wooden tick: a very short soft reverse-air swell resolves into a muted wooden click. A subtle sound for undoing a chess move and returning a saved state. Begin immediately. Dry and restrained, no speech, no music, no dramatic impact."),
    ("cutoff", .6, "One soft low digital cutoff pulse, a clean muted electronic tap with a short warm decay. A subtle confirmation that a search branch has stopped. Immediate precise attack, quiet cinematic interface sound, no alarm, no voice, no music, no heavy boom."),
]
MUSIC_PROMPT = (
    "An original restrained cinematic ambient electronic instrumental for a carefully animated chess-engine explanation. "
    "Quiet intellectual curiosity and patient discovery. Slow evolving warm low-register synthesizer pads, "
    "a sparse delicate muted piano motif and an understated soft electronic pulse. Spacious and polished, "
    "with gentle development across ninety seconds and a smooth ending. Leave abundant space in the middle "
    "and upper frequencies for a clear female documentary narrator. No vocals, no spoken words, "
    "no large drums, no trailer booms, no abrupt drops, no busy lead melody. Subtle tension resolving into clarity."
)


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def save(path: Path, data: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + f".{uuid.uuid4().hex}.tmp")
    temporary.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    temporary.replace(path)


def definitions() -> list[dict]:
    effects = [{"id": name, "kind": "sound_effect", "endpoint": "/v1/sound-generation?output_format=mp3_44100_192",
        "payload": {"text": prompt, "model_id": "eleven_text_to_sound_v3", "duration_seconds": duration,
                    "prompt_influence": .3, "loop": False}}
        for name, duration, prompt in SFX]
    return effects + [{"id": "music", "kind": "instrumental_score", "endpoint": "/v1/music",
        "payload": {"prompt": MUSIC_PROMPT, "model_id": "music_v2_5", "music_length_ms": 90000,
                    "force_instrumental": True}}]


def generate(asset: dict, key: str, revision: str) -> dict:
    folder = ROOT / revision / asset["id"]
    folder.mkdir(parents=True, exist_ok=True)
    ledger = folder / "request.json"
    identity = hashlib.sha256(json.dumps(asset, sort_keys=True).encode()).hexdigest()
    if ledger.exists():
        previous = json.loads(ledger.read_text(encoding="utf-8"))
        if previous.get("fingerprint") != identity:
            raise RuntimeError(f"{asset['id']}: preserve the existing request and use a new revision for changed parameters")
        if previous.get("state") == "complete":
            output = LAB / previous["file"]
            if output.is_file() and hashlib.sha256(output.read_bytes()).hexdigest() == previous.get("sha256"):
                return previous
            raise RuntimeError(f"{asset['id']}: completed audio is missing or changed; investigate before any paid regeneration")
        raise RuntimeError(f"{asset['id']}: prior request is {previous.get('state')}; inspect its ledger before any paid retry")
    record = {"id": asset["id"], "kind": asset["kind"], "fingerprint": identity,
        "endpoint": asset["endpoint"], "request_payload": asset["payload"], "requested_utc": now(),
        "state": "request_started", "revision": revision}
    save(ledger, record)
    request = urllib.request.Request(API_ORIGIN + asset["endpoint"], data=json.dumps(asset["payload"]).encode(),
        headers={"xi-api-key": key, "Content-Type": "application/json", "Accept": "audio/mpeg"}, method="POST")
    try:
        with urllib.request.urlopen(request, timeout=360) as response:
            content_type = response.headers.get("Content-Type", "")
            audio = response.read()
            if "json" in content_type.lower() or len(audio) < 1024:
                raise ValueError("Provider did not return a usable binary audio response")
            record.update(http_status=response.status, media_type=content_type,
                character_cost=response.headers.get("character-cost") or response.headers.get("xi-character-cost"),
                provider_request_id=response.headers.get("request-id"))
        output = folder / f"{asset['id']}.mp3"
        output.write_bytes(audio)
        record.update(state="complete", completed_utc=now(), file=output.relative_to(LAB).as_posix(),
            bytes=len(audio), sha256=hashlib.sha256(audio).hexdigest())
    except urllib.error.HTTPError as error:
        record.update(state="http_error_no_auto_retry", http_status=error.code,
            provider_error_sanitized=error.read(8000).decode("utf-8", errors="replace").replace(key, "[REDACTED]")[:2000])
    except Exception as error:
        record.update(state="uncertain_no_auto_retry", error_type=type(error).__name__)
    save(ledger, record)
    return record


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--generate", action="store_true", help="Make authorized billable ElevenLabs generation requests")
    parser.add_argument("--asset", action="append", choices=[asset["id"] for asset in definitions()])
    parser.add_argument("--revision", default="r1")
    args = parser.parse_args()
    if not args.revision.isalnum():
        parser.error("revision must contain letters/digits only")
    assets = definitions()
    selected = [asset for asset in assets if not args.asset or asset["id"] in args.asset]
    if not args.generate:
        print(json.dumps({"dry_run": True, "revision": args.revision, "assets": selected,
            "requests_if_uncached": len(selected), "automatic_retries": 0}, indent=2))
        return 0
    key = load_api_key()
    success = True
    for asset in selected:
        record = generate(asset, key, args.revision)
        print(json.dumps({"asset": asset["id"], "state": record["state"], "http_status": record.get("http_status"),
            "bytes": record.get("bytes"), "character_cost": record.get("character_cost")}), flush=True)
        success = success and record["state"] == "complete"
        if not success:
            break
    records = []
    for asset in assets:
        ledger = ROOT / args.revision / asset["id"] / "request.json"
        if ledger.is_file():
            records.append(json.loads(ledger.read_text(encoding="utf-8")))
    complete = len(records) == len(assets) and all(record.get("state") == "complete" for record in records)
    manifest = {"schema": "mrbits.video.cinematic-assets.v1", "updated_utc": now(), "revision": args.revision,
        "state": "complete" if complete else "incomplete_no_auto_retry", "assets": records,
        "note": "Generated original score and effects. The instrumental request contains no artist reference. No subscription changes or purchases were made."}
    save(ROOT / "manifest.json", manifest)
    return 0 if success else 1


if __name__ == "__main__":
    raise SystemExit(main())
