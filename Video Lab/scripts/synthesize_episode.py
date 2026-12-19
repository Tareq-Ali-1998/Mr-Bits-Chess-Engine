"""Generate cached, complete chapter narration with character timing.

Default: dry run. --generate makes authorized ElevenLabs requests. Each request
has a durable ledger; uncertain requests never silently consume credits again.
No next_text is sent, and no chapter audio is cut to fit an editorial window.
"""
from __future__ import annotations

import argparse
import base64
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import subprocess
import urllib.error
import urllib.request

import imageio_ffmpeg

from design_voice_auditions import save
from elevenlabs_check import API_ORIGIN, LAB, load_api_key
from production_profile import load_profile

ROOT = LAB / "audio/generated/episode01/F5-v1"
MODEL = "eleven_multilingual_v2"
SETTINGS = {"stability": .65, "similarity_boost": .85, "style": .15,
            "use_speaker_boost": True, "speed": .9}


def narration_text(chapter: dict) -> str:
    # Spoken initialism; the reader script retains conventional typography.
    return chapter["narration"].replace("UCI", "U C I")


def validate_audio(audio: Path, alignment: dict, expected: str) -> dict:
    result = subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-i", str(audio),
        "-f", "f32le", "-ac", "1", "-ar", "44100", "-"], capture_output=True, check=True, timeout=60)
    if result.stderr.strip():
        raise ValueError("Decoder reported an audio error")
    seconds = len(result.stdout) / 4 / 44100
    characters = alignment["characters"]
    starts = alignment["character_start_times_seconds"]
    ends = alignment["character_end_times_seconds"]
    if not characters or not len(characters) == len(starts) == len(ends):
        raise ValueError("Missing or inconsistent speech alignment")
    if "".join(characters) != expected:
        raise ValueError("Alignment differs from the submitted complete chapter text")
    if not all(0 <= start <= end <= seconds + .15 for start, end in zip(starts, ends)):
        raise ValueError("Alignment lies outside the audio")
    if not all(a <= b for a, b in zip(starts, starts[1:])):
        raise ValueError("Alignment is not monotonic")
    return {"decoded_seconds": seconds, "alignment_end_seconds": max(ends),
        "complete_text_alignment": True, "full_audio_decode": True,
        "note": "These are structural checks, not a human listening or pronunciation review."}


def generate_chapter(chapter: dict, voice: dict, key: str, previous_request_ids: list[str]) -> dict:
    folder = ROOT / chapter["id"]
    ledger_path = folder / "request.json"
    text = narration_text(chapter)
    payload = {"text": text, "model_id": MODEL, "voice_settings": SETTINGS}
    # IDs improve continuity without injecting the next chapter's text.
    if previous_request_ids:
        payload["previous_request_ids"] = previous_request_ids[-3:]
    fingerprint = hashlib.sha256(json.dumps({"voice_id": voice["voice_id"],
        "model": MODEL, "text": text, "settings": SETTINGS}, sort_keys=True).encode()).hexdigest()
    if ledger_path.is_file():
        cached = json.loads(ledger_path.read_text(encoding="utf-8"))
        if cached.get("fingerprint") != fingerprint:
            raise RuntimeError("Narration changed; preserve the old generation and use a new revision folder")
        if cached.get("state") == "complete":
            audio = LAB / cached["audio_file"]
            if hashlib.sha256(audio.read_bytes()).hexdigest() != cached["sha256"]:
                raise ValueError("Cached narration checksum mismatch")
            return cached
        raise RuntimeError("Earlier narration request incomplete/uncertain; inspect it before any paid retry")
    folder.mkdir(parents=True, exist_ok=True)
    record = {"chapter_id": chapter["id"], "state": "request_started", "fingerprint": fingerprint,
        "requested_utc": datetime.now(timezone.utc).isoformat(), "model_id": MODEL,
        "voice_choice": voice["choice"], "audition_revision": voice.get("audition_revision"), "payload": payload}
    save(ledger_path, record)
    url = API_ORIGIN + "/v1/text-to-speech/" + voice["voice_id"] + "/with-timestamps?output_format=mp3_44100_192"
    request = urllib.request.Request(url, data=json.dumps(payload).encode(),
        headers={"xi-api-key": key, "Content-Type": "application/json", "Accept": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(request, timeout=240) as response:
            result = json.load(response)
            request_id = response.headers.get("request-id") or response.headers.get("x-request-id")
        audio = folder / "narration.mp3"
        audio.write_bytes(base64.b64decode(result["audio_base64"], validate=True))
        # Retain alignments separately; never print base64 response data.
        alignment_file = folder / "alignment.json"
        save(alignment_file, {k: result.get(k) for k in ("alignment", "normalized_alignment")})
        alignment = result.get("alignment")
        if not alignment:
            raise ValueError("The provider returned no character alignment")
        checks = validate_audio(audio, alignment, text)
        record.update(state="complete", audio_file=audio.relative_to(LAB).as_posix(),
            alignment_file=alignment_file.relative_to(LAB).as_posix(), request_id=request_id,
            sha256=hashlib.sha256(audio.read_bytes()).hexdigest(), bytes=audio.stat().st_size,
            completed_utc=datetime.now(timezone.utc).isoformat(), checks=checks)
    except urllib.error.HTTPError as error:
        record.update(state="http_error_no_auto_retry", http_status=error.code,
            provider_error_sanitized=error.read(5000).decode("utf-8", errors="replace").replace(key, "[REDACTED]"))
    except Exception as error:
        record.update(state="uncertain_no_auto_retry", error_type=type(error).__name__)
    save(ledger_path, record)
    return record


def main() -> int:
    global ROOT, MODEL, SETTINGS
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--generate", action="store_true")
    parser.add_argument("--chapter", action="append", help="Chapter ID; omitted means all chapters")
    parser.add_argument("--profile", type=Path, help="Local production profile; omitted preserves the original F5 cut")
    args = parser.parse_args()
    profile = load_profile(args.profile)
    ROOT, MODEL, SETTINGS = profile["narration_root"], profile["model"], profile["voice_settings"]
    storyboard = json.loads(profile["storyboard"].read_text(encoding="utf-8"))
    voice = json.loads(profile["voice"].read_text(encoding="utf-8"))
    if voice.get("state") != "saved" or not voice.get("voice_id"):
        raise ValueError("An approved, verified voice must be configured first")
    selected = [c for c in storyboard["chapters"] if not args.chapter or c["id"] in args.chapter]
    if args.chapter and set(args.chapter) != {c["id"] for c in selected}:
        parser.error("Unknown chapter ID")
    if not args.generate:
        print(json.dumps({"dry_run": True, "voice": voice["choice"], "model": MODEL,
            "chapters": len(selected), "characters": sum(len(narration_text(c)) for c in selected),
            "settings": SETTINGS}, indent=2))
        return 0
    key = load_api_key()
    records, request_ids = [], []
    for chapter in selected:
        record = generate_chapter(chapter, voice, key, request_ids)
        records.append(record)
        print(json.dumps({"chapter": chapter["id"], "state": record["state"],
            "decoded_seconds": record.get("checks", {}).get("decoded_seconds"),
            "http_status": record.get("http_status"), "error_type": record.get("error_type")}), flush=True)
        if record["state"] != "complete":
            print("Inspect the saved request ledger; no automatic retry was made.")
            return 1
        if record.get("request_id"):
            request_ids.append(record["request_id"])
    if len(records) == len(storyboard["chapters"]):
        save(ROOT / "manifest.json", {"state": "complete", "voice": voice["choice"], "model_id": MODEL,
            "created_utc": datetime.now(timezone.utc).isoformat(), "chapters": records,
            "total_raw_audio_seconds": sum(r["checks"]["decoded_seconds"] for r in records)})
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
