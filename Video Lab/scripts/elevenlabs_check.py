"""Read-only ElevenLabs connection/voice check. Never prints or saves the key."""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import urllib.error
import urllib.request

LAB = Path(__file__).resolve().parents[1]
WORKSPACE = LAB.parent
API_ORIGIN = "https://api.elevenlabs.io"


def load_api_key(path: Path | None = None) -> str:
    value = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    if value:
        return value
    path = path or WORKSPACE / "Elevenlabs Credentials.txt"
    candidates = set(re.findall(r"sk_[A-Za-z0-9_-]{20,}", path.read_text(encoding="utf-8-sig")))
    if len(candidates) != 1:
        raise ValueError("Expected exactly one ElevenLabs API key; set ELEVENLABS_API_KEY if needed.")
    return candidates.pop()


def get_json(path: str, api_key: str) -> tuple[int, object]:
    if not path.startswith("/") or path.startswith("//"):
        raise ValueError("Only relative ElevenLabs API paths are permitted")
    request = urllib.request.Request(API_ORIGIN + path,
        headers={"xi-api-key": api_key, "Accept": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return response.status, json.load(response)
    except urllib.error.HTTPError as error:
        # Do not log request headers, account details or a raw error body.
        return error.code, {}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--credentials", type=Path)
    args = parser.parse_args()
    report = {"checked_utc": datetime.now(timezone.utc).isoformat(),
        "api_origin": API_ORIGIN, "synthesis_requests": 0,
        "transcription_requests": 0, "credentials_saved_or_printed": False}
    try:
        key = load_api_key(args.credentials)
        status, subscription = get_json("/v1/user/subscription", key)
        report["subscription_http_status"] = status
        if status == 200 and isinstance(subscription, dict):
            report["subscription"] = {name: subscription.get(name) for name in (
                "tier", "status", "character_count", "character_limit",
                "can_use_instant_voice_cloning", "can_use_professional_voice_cloning")}
        status, inventory = get_json("/v2/voices?page_size=100", key)
        report["voices_http_status"] = status
        voices = inventory.get("voices", []) if isinstance(inventory, dict) else []
        sanitized = [{name: row.get(name) for name in (
            "voice_id", "name", "category", "labels", "preview_url", "description")}
            for row in voices if isinstance(row, dict)]
        report["available_voice_count_this_page"] = len(sanitized)
        status, models = get_json("/v1/models", key)
        report["models_http_status"] = status
        report["tts_models"] = [{name: row.get(name) for name in (
            "model_id", "name", "can_do_text_to_speech", "languages")}
            for row in models if isinstance(row, dict) and row.get("can_do_text_to_speech")] if isinstance(models, list) else []
        report["connection_ok"] = report["voices_http_status"] == 200
        private = LAB / "reports/private"
        private.mkdir(parents=True, exist_ok=True)
        (private / "voice_inventory.json").write_text(json.dumps(sanitized, indent=2) + "\n", encoding="utf-8")
    except Exception as error:
        # Exception messages can carry request data; retain the type only.
        report.update(connection_ok=False, error_type=type(error).__name__)
    private = LAB / "reports/private"
    private.mkdir(parents=True, exist_ok=True)
    (private / "elevenlabs_status.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    summary = {k: v for k, v in report.items() if k != "tts_models"}
    summary["tts_model_ids"] = [row["model_id"] for row in report.get("tts_models", [])]
    print(json.dumps(summary, indent=2))
    return 0 if report.get("connection_ok") else 1


if __name__ == "__main__":
    raise SystemExit(main())
