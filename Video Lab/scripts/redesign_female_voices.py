"""Replace the five rejected female auditions; preserve the five male choices.

No request is made without --generate. Revision folders keep the rejected audio
intact, and the player receives a new combined manifest only when all five new
designs are complete. This uses the existing durable, no-blind-retry ledger.
"""
from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import json

from design_voice_auditions import PASSAGE, generate, save
from elevenlabs_check import LAB, load_api_key


PROFILES = [
    ("F1", "Warm Female Guide", "Warm, clear feminine voice; gentle storytelling.",
     "Female, 30-35. A warm, clearly feminine speaking voice with a light, smooth medium-high register, gentle melodic expression and friendly confidence."),
    ("F2", "Bright Female Explainer", "Bright feminine voice; curious and articulate.",
     "Female, 25-30. A bright, clearly feminine speaking voice with a naturally higher register, crisp articulation, a subtle smile and lively intellectual curiosity."),
    ("F3", "Clear Female Narrator", "Clear feminine voice; composed documentary delivery.",
     "Female, 30-40. A clear, distinctly feminine speaking voice with bell-like clarity, a smooth medium-high register, thoughtful emphasis and composed documentary storytelling."),
    ("F4", "Confident Female Teacher", "Full feminine voice; calm, patient teaching.",
     "Female, 35-45. A confident, distinctly feminine speaking voice with full yet light resonance, a natural medium-high register, patient teaching cadence and gentle warmth."),
    ("F5", "Expressive Female Storyteller", "Expressive feminine voice; natural and conversational.",
     "Female, 25-35. An expressive, distinctly feminine speaking voice with an airy-light smooth upper-middle register, natural conversational rhythm and inviting storytelling energy."),
]
DESIGNS = [
    {"id": code, "name": name, "gender": "female", "accent": "American",
     "direction": direction,
     "prompt": "Native American English, neutral General American pronunciation with rhotic R sounds. "
        + details + " Studio-quality recording. Persona: approachable educational narrator. "
        "Emotion: curious, reassuring. Natural spoken narration, comfortable pacing, "
        "complete sentence endings and clear technical diction."}
    for code, name, direction, details in PROFILES
]
REVISION = "usv2"
DESTINATION = LAB / "audio/generated/american-voices-v2/manifest.json"


def publish_if_complete() -> bool:
    original = json.loads((LAB / "audio/generated/american-voices-v1/manifest.json").read_text(encoding="utf-8"))
    men = [record for record in original["designs"] if record["design"]["id"].startswith("M")]
    if {record["design"]["id"] for record in men} != {f"M{i}" for i in range(1, 6)}:
        raise ValueError("The five existing male choices must be preserved")
    women = []
    for design in DESIGNS:
        ledger = LAB / "audio/generated/voice-design" / design["id"] / REVISION / "request.json"
        if not ledger.is_file():
            return False
        record = json.loads(ledger.read_text(encoding="utf-8"))
        if record.get("state") != "complete":
            return False
        for index, preview in enumerate(record["previews"]):
            preview["choice"] = design["id"] if index == 0 else f"{design['id']}-variant{index + 1}"
        women.append(record)
    manifest = {
        "created_utc": datetime.now(timezone.utc).isoformat(), "text": PASSAGE,
        "revision_label": "American auditions · revision 2 · five new female designs",
        "state": "complete", "male_directions": 5, "female_directions": 5,
        "accent_requirement": "American English for all ten directions",
        "change": "Replaced all five female-design previews after the creator reported male-sounding results; preserved M1–M5 audio.",
        "voice_character_review": "Awaiting creator audition. File integrity and pitch diagnostics do not establish perceived voice gender or accent quality.",
        "designs": men + women,
    }
    save(DESTINATION, manifest)
    print("Complete replacement manifest published with M1–M5 and F1–F5.")
    return True


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--generate", action="store_true", help="Make authorized, billable voice-design requests")
    parser.add_argument("--design", choices=[design["id"] for design in DESIGNS], action="append")
    args = parser.parse_args()
    selected = [design for design in DESIGNS if not args.design or design["id"] in args.design]
    if not args.generate:
        print(json.dumps({"dry_run": True, "revision": REVISION,
            "designs": [{key: value for key, value in design.items()} for design in selected]}, indent=2))
        return 0
    key = load_api_key()
    successful = True
    with ThreadPoolExecutor(max_workers=2) as pool:
        pending = {pool.submit(generate, design, key, REVISION): design for design in selected}
        for future in as_completed(pending):
            design = pending[future]
            record = future.result()
            successful = successful and record.get("state") == "complete"
            print(json.dumps({"design": design["id"], "state": record.get("state"),
                "previews_cached": len(record.get("previews", [])),
                "http_status": record.get("http_status")}), flush=True)
    if successful:
        if not publish_if_complete():
            print("Completed selected designs; player manifest waits for all five replacement designs.")
        return 0
    print("A request did not complete. Inspect its ledger; do not retry an uncertain paid request.")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
