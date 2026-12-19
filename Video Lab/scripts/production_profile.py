"""Local production paths/settings; preserve each cut and its paid audio cache."""
from __future__ import annotations

import json
from pathlib import Path

from elevenlabs_check import LAB

DEFAULT = {
    "id": "episode01", "storyboard": "story/episode01.storyboard.json",
    "cues": "story/narration_cues.json", "voice": "config/channel_voice.json",
    "narration_root": "audio/generated/episode01/F5-v1", "output_root": "renders/episode01",
    "scene": "episode/index.html", "output_stem": "Mr_Bits_One_Board_Many_Futures_F5_1080p",
    "model": "eleven_multilingual_v2", "voice_settings": {"stability": .65,
        "similarity_boost": .85, "style": .15, "use_speaker_boost": True, "speed": .9},
    "pad_to_target": True, "lead_seconds": 1.2, "end_card_hold_seconds": 5,
    "reports_prefix": "episode01",
}


def load_profile(path: Path | None = None) -> dict:
    result = dict(DEFAULT)
    if path:
        result.update(json.loads(path.read_text(encoding="utf-8")))
    for key in ("storyboard", "cues", "voice", "narration_root", "output_root", "scene"):
        resolved = (LAB / result[key]).resolve()
        if not resolved.is_relative_to(LAB):
            raise ValueError(f"Production {key} must stay inside Video Lab")
        result[key] = resolved
    if result.get("motion_cues"):
        resolved = (LAB / result["motion_cues"]).resolve()
        if not resolved.is_relative_to(LAB):
            raise ValueError("Motion cue overrides must stay inside Video Lab")
        result["motion_cues"] = resolved
    stem = result["output_stem"]
    if not stem or any(c not in "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-" for c in stem):
        raise ValueError("Output stem must be a plain safe filename")
    return result
