"""Publish a verified series episode without replacing earlier episode players.

Profiles provide the episode text and paths; config/series.json supplies the
library. Pending episodes appear only after their completed delivery exists.
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
from pathlib import Path
import re
import shutil

from build_episode_player import build_document
from build_episode_v2_player import DARK_STYLE
from build_episode02_player import delivered, series_document, write_atomic
from build_series_playlist import build_playlist
from elevenlabs_check import LAB
from production_profile import load_profile


def local_path(relative: str) -> Path:
    result = (LAB / relative).resolve()
    if not result.is_relative_to(LAB):
        raise ValueError("Publication paths must stay inside Video Lab")
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--profile", type=Path, required=True)
    args = parser.parse_args()
    profile = load_profile(args.profile)
    number = int(profile["episode_number"])
    report, timeline, video = delivered(profile)
    page_name = str(profile["watch_page"])
    if not re.fullmatch(r"WATCH_EPISODE_[0-9]+\.html", page_name):
        raise ValueError("The episode player needs a dedicated numbered filename")
    entries = json.loads((LAB / "config/series.json").read_text(encoding="utf-8"))["episodes"]
    earlier = {local_path(e["watch_page"]): None for e in entries if int(e["number"]) < number}
    earlier = {p: hashlib.sha256(p.read_bytes()).hexdigest() for p in earlier}
    poster = profile["output_root"] / "final-checks/poster.png"
    script = local_path(profile["reader_script"])
    audit = local_path(profile["reader_audit"])
    if not script.is_file() or not audit.is_file():
        raise ValueError("Reader HTML exports must exist before publication")
    title = str(profile["episode_title"])
    headline = "<br>".join(html.escape(line) for line in str(profile["player_headline"]).splitlines())
    document = build_document(timeline, video, video.with_suffix(".vtt"), poster if poster.is_file() else None)
    changes = {
        '<meta name="color-scheme" content="light">': '<meta name="color-scheme" content="dark">',
        "One board.<br>Many futures.": headline,
        "One Board, Many Futures": html.escape(title),
        "F5 · SELECTED CHANNEL VOICE": "BELLA · NARRATION",
        "EPISODE 01 · ": f"EPISODE {number:02d} · ",
        "How a quiet chess position becomes a search — through bits, prepared geometry and work that can be undone.": html.escape(str(profile["player_description"])),
        "story/EPISODE_01_SCRIPT.html": script.relative_to(LAB).as_posix(),
        "research/ENGINE_FACTS.html": audit.relative_to(LAB).as_posix(),
        "One search unit first. The wider system comes next.": html.escape(profile.get("player_footer", "Fixed routes. Changing state. Rules that still matter.")),
    }
    for old, new in changes.items():
        if old not in document:
            raise ValueError("The base player changed; inspect the series adaptation")
        document = document.replace(old, new)
    links = ['<a href="WATCH_SERIES.html">All episodes</a>', '<a href="WATCH_PLAYLIST.html">Playlist player</a>']
    for entry in entries:
        if int(entry["number"]) > number:
            continue
        current = ' aria-current="page"' if int(entry["number"]) == number else ""
        links.append(f'<a href="{html.escape(entry["watch_page"], quote=True)}"{current}>{int(entry["number"]):02d} / {html.escape(entry.get("nav_title", entry["title"]))}</a>')
    nav = '<nav class="series-links" aria-label="Engineering series">' + "".join(links) + "</nav>"
    style = DARK_STYLE + '<style>.series-links{display:flex;flex-wrap:wrap;align-items:center;gap:12px 22px;margin-top:24px;padding-top:18px;border-top:1px solid var(--line);font-size:12px}.series-links a{color:#70dfff}.series-links a[aria-current]{color:#eef5ff;border-bottom:1px solid #53ddff}</style>'
    document = document.replace("</head>", style + "</head>").replace("<footer>", nav + "<footer>")
    page = local_path(page_name)
    cut = re.search(r"(?:^|-)v([0-9]+)$", str(profile["id"]))
    snapshot = page.with_name(page.stem + f"_V{cut.group(1) if cut else '1'}.html")
    if page.exists() and page.read_text(encoding="utf-8") != document:
        digest = hashlib.sha256(page.read_bytes()).hexdigest()[:12]
        archive = page.with_name(page.stem + "_ARCHIVE_" + digest + ".html")
        if not archive.exists():
            shutil.copy2(page, archive)
    write_atomic(page, document)
    if not snapshot.exists():
        shutil.copy2(page, snapshot)
    hub = LAB / "WATCH_SERIES.html"
    if hub.exists():
        old_document = hub.read_text(encoding="utf-8")
        old_count = old_document.count('<article class="episode">')
        history = LAB / f"WATCH_SERIES_{old_count:02d}.html"
        if old_count < number and not history.exists():
            shutil.copy2(hub, history)
    playlist = build_playlist()
    write_atomic(hub, series_document(profile))
    for path, digest in earlier.items():
        if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise ValueError("An earlier episode player changed during publication")
    print(json.dumps({"watch_page": str(page), "series": str(hub), "playlist": str(playlist), "episode": number,
                      "seconds": timeline["duration_seconds"], "chapters": len(timeline["chapters"]), "earlier_players_unchanged": True}))


if __name__ == "__main__":
    main()
