"""Independently transcribe cached narration to flag omissions and term errors.

Default: dry run. --transcribe uploads only generated chapter audio to the
authorized ElevenLabs account. Cached transcripts are reused; uncertain POSTs
are never automatically retried. ASR is a diagnostic, not human listening.
"""
from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from difflib import SequenceMatcher
import hashlib
import json
import re

import requests

from design_voice_auditions import save
from elevenlabs_check import API_ORIGIN, LAB, load_api_key
from production_profile import load_profile
from pathlib import Path

ROOT = LAB / "audio/generated/episode01/F5-v1"


def tokens(text: str) -> list[str]:
    text = re.sub(r"\bc\s*(?:plus\s*plus|\+\+)", "cpp", text.lower())
    text = re.sub(r"\bu\s+c\s+i\b", "uci", text)
    return re.findall(r"[a-z0-9]+", text)


def audit(chapter: dict, key: str) -> dict:
    source = json.loads((ROOT / chapter["id"] / "request.json").read_text(encoding="utf-8"))
    path = ROOT / chapter["id"] / "transcription.json"
    fingerprint = hashlib.sha256((source["sha256"] + ":scribe_v2:en").encode()).hexdigest()
    if path.exists():
        record = json.loads(path.read_text(encoding="utf-8"))
        if record.get("fingerprint") != fingerprint:
            raise ValueError("Transcription cache differs from current audio")
        if record.get("state") != "complete":
            raise RuntimeError("An uncertain transcription request requires inspection before retry")
    else:
        record = {"state": "request_started", "fingerprint": fingerprint,
                  "requested_utc": datetime.now(timezone.utc).isoformat()}
        save(path, record)
        try:
            with (LAB/source["audio_file"]).open("rb") as media:
                result = requests.post(API_ORIGIN + "/v1/speech-to-text",
                    headers={"xi-api-key": key},
                    files={"file": ("chapter.mp3", media, "audio/mpeg")},
                    data={"model_id": "scribe_v2", "language_code": "en",
                          "tag_audio_events": "false", "timestamps_granularity": "word", "diarize": "false"}, timeout=180)
            if result.status_code != 200:
                record.update(state="http_error_no_auto_retry", http_status=result.status_code,
                    provider_error_sanitized=result.text[:3000].replace(key,"[REDACTED]"))
            else:
                record.update(state="complete", transcript=result.json(),
                              completed_utc=datetime.now(timezone.utc).isoformat())
        except Exception as error:
            record.update(state="uncertain_no_auto_retry", error_type=type(error).__name__)
        save(path, record)
    if record.get("state") != "complete":
        return {"chapter": chapter["id"], "state": record["state"], "http_status": record.get("http_status")}
    expected = tokens(source["payload"]["text"])
    heard = tokens(record["transcript"]["text"])
    matcher = SequenceMatcher(None, expected, heard, autojunk=False)
    differences = [{"kind": tag, "expected": " ".join(expected[a:b]), "transcribed": " ".join(heard[c:d])}
        for tag,a,b,c,d in matcher.get_opcodes() if tag != "equal"]
    return {"chapter": chapter["id"], "state": "complete", "token_similarity": round(matcher.ratio(),4),
        "expected_words": len(expected), "transcribed_words": len(heard), "differences": differences,
        "last_eight_words_match": expected[-8:] == heard[-8:],
        "note": "Independent ASR diagnostic; spelling/numeric formatting differences may be harmless. No human listening is claimed."}


def main() -> int:
    global ROOT
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--transcribe", action="store_true")
    parser.add_argument("--chapter", action="append")
    parser.add_argument("--profile", type=Path)
    args = parser.parse_args()
    profile=load_profile(args.profile)
    ROOT=profile["narration_root"]
    chapters = json.loads(profile["storyboard"].read_text(encoding="utf-8"))["chapters"]
    selected = [c for c in chapters if not args.chapter or c["id"] in args.chapter]
    if not args.transcribe:
        print(json.dumps({"dry_run":True,"chapters":len(selected),"provider":"ElevenLabs Scribe v2"}))
        return 0
    key = load_api_key()
    rows=[]
    with ThreadPoolExecutor(max_workers=2) as pool:
        futures = {pool.submit(audit, chapter, key): chapter for chapter in selected}
        for future in as_completed(futures):
            row = future.result()
            rows.append(row)
            print(json.dumps(row),flush=True)
    rows.sort(key=lambda r:r["chapter"])
    save(LAB/"reports"/(profile["reports_prefix"]+"_transcription_audit.json"), {"chapters": rows,
        "note":"ASR checks help find missing words; they do not prove pronunciation or artistic quality."})
    return 0 if all(row["state"]=="complete" for row in rows) else 1


if __name__ == "__main__":
    raise SystemExit(main())
