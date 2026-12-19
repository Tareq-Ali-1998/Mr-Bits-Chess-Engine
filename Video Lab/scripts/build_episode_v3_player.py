"""Publish V3 only after delivery verification; preserve both earlier watch pages."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import shutil
import tempfile

from build_episode_player import build_document, read_timeline
from build_episode_v2_player import DARK_STYLE
from elevenlabs_check import LAB
from production_profile import load_profile


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--profile", type=Path, default=LAB / "config/episode_v3.json")
    parser.add_argument("--poster", type=Path)
    args = parser.parse_args()
    profile = load_profile(args.profile)
    root = profile["output_root"]
    video = root / (profile["output_stem"] + ".mp4")
    captions = video.with_suffix(".vtt")
    poster = args.poster or root / "final-checks/poster.png"
    delivery = json.loads((LAB / "reports" / (profile["reports_prefix"] + "_delivery.json")).read_text(encoding="utf-8"))
    if not video.is_file() or not delivery:
        raise ValueError("A completed V3 delivery is required before publication")
    timeline = read_timeline(root / "timeline.json")
    document = build_document(timeline, video, captions, poster if poster.is_file() else None)
    replacements = {
        '<meta name="color-scheme" content="light">': '<meta name="color-scheme" content="dark">',
        "One board.<br>Many futures.": "What makes<br>a move good?",
        "One Board, Many Futures": "What Makes a Move Good?",
        "F5 · SELECTED CHANNEL VOICE": "BELLA · NARRATION",
        "EPISODE 01 · ": "TEACHING CUT V3 · ",
        "How a quiet chess position becomes a search — through bits, prepared geometry and work that can be undone.":
            "A queen, a forced mate, and the machinery behind a decision: follow the chess, the bits, the search and its cooperating workers.",
        "story/EPISODE_01_SCRIPT.html": "story/EPISODE_01_V3_SCRIPT.html",
        "One search unit first. The wider system comes next.": "Chess first. Then state, search and cooperating processes.",
    }
    for old, new in replacements.items():
        if old not in document:
            raise ValueError("Base player changed; inspect the V3 adaptation before publication")
        document = document.replace(old, new)
    versions = '<nav class="versions" aria-label="Preserved video versions"><span>ALL CUTS PRESERVED</span><a href="WATCH_EPISODE_V1.html">V1 · original</a><a href="WATCH_EPISODE_V2.html">V2 · dark motion</a><a href="WATCH_EPISODE_V3.html" aria-current="page">V3 · clearer teaching</a></nav>'
    style = DARK_STYLE + '<style>.versions{display:flex;flex-wrap:wrap;align-items:center;gap:12px 20px;margin-top:24px;padding-top:18px;border-top:1px solid var(--line);font-size:12px}.versions span{font:10px Consolas,monospace;color:var(--muted)}.versions a{color:var(--blue)}.versions a[aria-current]{color:#eaf5ff;border-bottom:1px solid #53ddff}</style>'
    document = document.replace("</head>", style + "</head>").replace("<footer>", versions + "<footer>")
    if "F5" in document or 'color-scheme" content="light' in document:
        raise ValueError("V3 player retained stale voice/theme metadata")
    destination = LAB / "WATCH_EPISODE.html"
    backup = LAB / "WATCH_EPISODE_V2.html"
    if destination.is_file() and not backup.exists():
        shutil.copy2(destination, backup)
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=LAB, prefix="watch-v3-", suffix=".tmp", delete=False) as handle:
        handle.write(document)
        staging = Path(handle.name)
    try:
        staging.replace(destination)
        shutil.copy2(destination, LAB / "WATCH_EPISODE_V3.html")
    finally:
        staging.unlink(missing_ok=True)
    print(json.dumps({"watch_page": str(destination), "seconds": timeline["duration_seconds"],
                      "chapters": len(timeline["chapters"]), "preserved": ["V1", "V2", "V3"]}))


if __name__ == "__main__":
    main()
