"""Save the creator's exact F5 revision-2 preview as the reusable channel voice.

Default: dry run. --save makes one authorized voice-creation request. A durable
ledger prevents silent duplication after a timeout or interrupted process.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import urllib.error
import urllib.request

from design_voice_auditions import save
from elevenlabs_check import API_ORIGIN, LAB, load_api_key

CONFIG = LAB / "config/channel_voice.json"
LEDGER = LAB / "audio/generated/channel-voice/F5-usv2-save.json"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--save", action="store_true")
    args = parser.parse_args()
    manifest = json.loads((LAB / "audio/generated/american-voices-v2/manifest.json").read_text(encoding="utf-8"))
    record = next(row for row in manifest["designs"] if row["design"]["id"] == "F5")
    preview = record["previews"][0]
    if "/F5/usv2/" not in preview["file"]:
        raise ValueError("The selected voice must be the exact F5 revision-2 preview")
    audio = LAB / preview["file"]
    if hashlib.sha256(audio.read_bytes()).hexdigest() != preview["sha256"]:
        raise ValueError("The chosen audition file does not match its stored checksum")
    payload = {"voice_name": "Mr. Bits - F5 American Storyteller",
        "voice_description": record["request_payload"]["voice_description"],
        "generated_voice_id": preview["generated_voice_id"],
        "labels": {"accent": "american", "gender": "female", "use_case": "narration",
                   "project": "mrbits", "audition": "F5-usv2"}}
    fingerprint = hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()
    config = {"choice": "F5", "audition_revision": "usv2", "provider": "ElevenLabs",
        "name": payload["voice_name"], "selection_source": "Creator explicitly chose F5 in chat on 2026-12-01",
        "audition_file": preview["file"], "audition_sha256": preview["sha256"],
        "voice_design_model": "eleven_ttv_v3", "language": "en", "accent_direction": "General American",
        "fingerprint": fingerprint}
    if not args.save:
        print(json.dumps({"dry_run": True, "choice": "F5", "audition_revision": "usv2",
                          "name": payload["voice_name"], "preview_checksum": "pass"}, indent=2))
        return 0
    if LEDGER.is_file():
        ledger = json.loads(LEDGER.read_text(encoding="utf-8"))
        if ledger.get("fingerprint") != fingerprint:
            raise RuntimeError("Existing voice-save ledger differs; do not overwrite it")
        if ledger.get("state") == "complete" and ledger.get("voice_id"):
            config.update(voice_id=ledger["voice_id"], state="saved", saved_utc=ledger["completed_utc"])
            save(CONFIG, config)
            print("F5 channel voice already saved; reused cached voice ID. No API request made.")
            return 0
        raise RuntimeError("An earlier save is incomplete/uncertain; inspect and reconcile before retrying")
    key = load_api_key()
    ledger = {"state": "request_started", "fingerprint": fingerprint,
              "requested_utc": datetime.now(timezone.utc).isoformat(), "payload": payload}
    save(LEDGER, ledger)
    request = urllib.request.Request(API_ORIGIN + "/v1/text-to-voice", data=json.dumps(payload).encode(),
        headers={"xi-api-key": key, "Content-Type": "application/json", "Accept": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            result = json.load(response)
        if not result.get("voice_id"):
            raise ValueError("The provider returned no saved voice ID")
        ledger.update(state="complete", voice_id=result["voice_id"],
                      completed_utc=datetime.now(timezone.utc).isoformat())
        save(LEDGER, ledger)
        config.update(voice_id=result["voice_id"], state="saved", saved_utc=ledger["completed_utc"])
        save(CONFIG, config)
        print("Saved exact F5 revision-2 preview as the reusable Mr. Bits channel voice.")
        return 0
    except urllib.error.HTTPError as error:
        ledger.update(state="http_error_no_auto_retry", http_status=error.code,
            provider_error_sanitized=error.read(5000).decode("utf-8", errors="replace").replace(key, "[REDACTED]"))
    except Exception as error:
        ledger.update(state="uncertain_no_auto_retry", error_type=type(error).__name__)
    save(LEDGER, ledger)
    print(json.dumps({"state": ledger["state"], "http_status": ledger.get("http_status"),
                      "error_type": ledger.get("error_type")}))
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
