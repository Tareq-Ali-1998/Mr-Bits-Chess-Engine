"""Ten custom American-English voice directions: five male and five female.

Default is a dry run. Generation is explicit, cached, limited to two concurrent
requests, and uses the existing no-blind-retry request ledger.
"""
from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import json

from design_voice_auditions import PASSAGE, generate, save
from elevenlabs_check import LAB, load_api_key

COMMON = (
    "Native General American English, with clear American vowels and naturally rhotic R sounds. "
    "An original voice for a thoughtful chess-engine and visual-engineering YouTube channel. "
    "Natural conversational narration, precise technical diction, comfortable pacing around "
    "140 words per minute, complete sentence endings and expressive but restrained pauses. "
    "Clean close-microphone studio sound suitable for long-form listening. "
)
PROFILES = [
    ("M1", "Warm Storyteller", "male", "Warm baritone; reassuring, curious and composed.",
     "An adult man in his late thirties. A resonant warm baritone with rounded lower notes, gentle authority and a friendly, reflective storytelling presence."),
    ("M2", "Curious Builder", "male", "Clear tenor; friendly energy and crisp explanations.",
     "An adult man in his late twenties. A clear bright tenor with articulate consonants, light youthful energy and an inviting sense of intellectual discovery."),
    ("M3", "Quiet Documentarian", "male", "Deep mature voice; measured, intimate documentary delivery.",
     "An adult man around fifty. A deep smooth bass-baritone, relaxed and quietly compelling, with measured documentary cadence and natural warmth."),
    ("M4", "Analytical Companion", "male", "Textured mid-low voice; grounded and conversational.",
     "An adult man in his mid thirties. A distinctive lightly textured mid-low register, easy conversational phrasing, subtle dry wit and a thoughtful analytical character."),
    ("M5", "Friendly Mentor", "male", "Natural mid-range voice; patient, confident teaching.",
     "An adult man in his early forties. A smooth medium-pitched voice with an open, patient and engaging teaching manner, melodic variation and an effortless approachable confidence."),
    ("F1", "Warm Guide", "female", "Rich alto; warm, precise and inviting.",
     "An adult woman in her mid thirties. A rich warm lower-alto voice with rounded tone, precise articulation and a welcoming, quietly confident educational presence."),
    ("F2", "Curious Explainer", "female", "Bright mezzo; clear, lively and naturally engaging.",
     "An adult woman in her late twenties. A clear bright mezzo-soprano with a subtle smile, lively intellectual curiosity and fluid, engaging explanatory delivery."),
    ("F3", "Thoughtful Narrator", "female", "Textured mid-range; composed documentary storytelling.",
     "An adult woman around forty. A distinctive lightly textured medium register with controlled resonance, composed documentary storytelling and natural conversational emphasis."),
    ("F4", "Calm Analyst", "female", "Smooth contralto; measured confidence and clarity.",
     "An adult woman in her late forties. A smooth low contralto, calm and assured, with measured elegant phrasing, thoughtful pauses and exceptionally clear technical explanation."),
    ("F5", "Natural Storyteller", "female", "Rounded mid-range; friendly, fluent and expressive.",
     "An adult woman in her early thirties. A rounded natural mid-range voice with an intimate friendly quality, flexible expressive cadence and an effortless conversational storytelling style."),
]
DESIGNS = [{"id": code, "name": name, "gender": gender, "accent": "American",
    "direction": direction, "prompt": COMMON + details}
    for code, name, gender, direction, details in PROFILES]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--generate", action="store_true")
    parser.add_argument("--revision", default="usv1")
    parser.add_argument("--design", choices=[x["id"] for x in DESIGNS], action="append")
    args = parser.parse_args()
    if not args.revision.isalnum():
        parser.error("revision must contain letters and digits only")
    selected = [x for x in DESIGNS if not args.design or x["id"] in args.design]
    if not args.generate:
        print(json.dumps({"dry_run": True, "designs": [{k: d[k] for k in (
            "id", "name", "gender", "accent")} for d in selected]}, indent=2))
        return 0
    key = load_api_key()
    records = {}
    with ThreadPoolExecutor(max_workers=2) as pool:
        futures = {pool.submit(generate, d, key, args.revision): d for d in selected}
        for future in as_completed(futures):
            design = futures[future]
            record = future.result()
            for index, preview in enumerate(record["previews"]):
                preview["choice"] = design["id"] if index == 0 else f"{design['id']}-variant{index + 1}"
            records[design["id"]] = record
            print(json.dumps({"design": design["id"], "state": record["state"],
                "previews_cached": len(record["previews"]), "http_status": record.get("http_status")}), flush=True)
    ordered = [records[d["id"]] for d in selected]
    completed = all(r["state"] == "complete" for r in ordered)
    manifest = {"created_utc": datetime.now(timezone.utc).isoformat(), "text": PASSAGE,
        "accent_requirement": "American English for all ten new directions",
        "male_directions": sum(r["design"]["gender"] == "male" for r in ordered),
        "female_directions": sum(r["design"]["gender"] == "female" for r in ordered),
        "state": "complete" if completed else "incomplete_no_auto_retry",
        "designs": ordered}
    save(LAB / "audio/generated/american-voices-v1/manifest.json", manifest)
    return 0 if completed else 1


if __name__ == "__main__":
    raise SystemExit(main())
