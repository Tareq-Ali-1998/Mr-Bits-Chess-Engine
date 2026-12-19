"""Publish Episode 02 and a local series library after verified delivery.

The accepted introduction and every previous watch page remain untouched.
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
from pathlib import Path
import tempfile

from build_episode_player import build_document, clock, local_url, read_timeline
from build_episode_v2_player import DARK_STYLE
from elevenlabs_check import LAB
from production_profile import load_profile

TITLE = "The Search That Comes Back"


def write_atomic(path: Path, document: str) -> None:
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=LAB, prefix="episode02-", suffix=".tmp", delete=False) as handle:
        handle.write(document)
        staging = Path(handle.name)
    try:
        staging.replace(path)
    finally:
        staging.unlink(missing_ok=True)


def delivered(profile: dict) -> tuple[dict, dict, Path]:
    report = json.loads((LAB / "reports" / (profile["reports_prefix"] + "_delivery.json")).read_text(encoding="utf-8"))
    media = profile["output_root"] / (profile["output_stem"] + ".mp4")
    if report.get("state") != "complete" or not media.is_file() or media.stat().st_size != report["bytes"]:
        raise ValueError("A verified, complete episode is required before publication")
    return report, read_timeline(profile["output_root"] / "timeline.json"), media


def series_document(profile: dict) -> str:
    episodes = [
        (load_profile(LAB / "config/episode_v3.json"), "01", "What Makes a Move Good?", "WATCH_EPISODE.html",
         "The introduction: a chess decision becomes compact data, reversible work and cooperating searches."),
        (profile, "02", TITLE, "WATCH_EPISODE_02.html",
         "Follow one selected line through the original C++: saved fields, recursive calls, exact restoration and the next sibling."),
    ]
    registry = LAB / "config/series.json"
    if registry.is_file():
        episodes = []
        for entry in json.loads(registry.read_text(encoding="utf-8"))["episodes"]:
            profile_path = (LAB / entry["profile"]).resolve()
            if not profile_path.is_relative_to(LAB):
                raise ValueError("A series profile must stay inside Video Lab")
            production = load_profile(profile_path)
            report_path = LAB / "reports" / (production["reports_prefix"] + "_delivery.json")
            page = str(entry["watch_page"])
            if Path(page).name != page or not page.endswith(".html"):
                raise ValueError("A series watch page must be a local HTML filename")
            if entry.get("pending_until_delivered") and (not report_path.is_file() or not (LAB / page).is_file()):
                continue
            episodes.append((production, f"{int(entry['number']):02d}", str(entry["title"]), page, str(entry["summary"])))
    cards = []
    for production, number, title, page, summary in episodes:
        report, timeline, video = delivered(production)
        poster = production["output_root"] / "final-checks/poster.png"
        image = f'<img src="{html.escape(local_url(poster), quote=True)}" alt="{html.escape(title, quote=True)}" loading="lazy">' if poster.is_file() else ""
        cards.append(f'''<article class="episode"><a class="poster" href="{page}">{image}<span>PLAY EPISODE {number}</span></a>
<div class="copy"><p class="eyebrow">EPISODE {number} / {clock(timeline['duration_seconds'])}</p><h2><a href="{page}">{html.escape(title)}</a></h2>
<p>{html.escape(summary)}</p><div class="facts"><span>1080p / 30 fps</span><span>Bella / English</span><span>{len(timeline['chapters'])} chapters</span></div>
<div class="actions"><a href="{page}">Watch with chapters <b aria-hidden="true">&#8594;</b></a><a href="{html.escape(local_url(video), quote=True)}">Open MP4</a></div></div></article>''')
    document = '''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>Mr. Bits / Engineering Series</title>
<style>
:root{color-scheme:dark;font-family:"Segoe UI",Arial,sans-serif;color:#eef5ff;background:#060c1a}*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 5% 20%,#123c5c80,transparent 60%),radial-gradient(ellipse at 90% 0%,#49307870,transparent 55%)}main{max-width:1320px;margin:auto;padding:42px 40px 65px}a{color:inherit;text-decoration:none}a:focus-visible{outline:2px solid #53ddff;outline-offset:6px}.brand,.eyebrow,.facts,.archive{font-family:Consolas,monospace}.brand{display:flex;justify-content:space-between;gap:20px;font-size:12px;letter-spacing:2px;color:#8fa9c9}.brand strong{color:#53ddff}.intro{padding:80px 0 45px}.eyebrow{font-size:11px;letter-spacing:2px;color:#53ddff}h1{font-size:clamp(40px,6vw,78px);line-height:1.03;letter-spacing:-3px;margin:18px 0 25px;max-width:850px}.intro>p:last-child{color:#a9bdd6;line-height:1.8;max-width:700px;font-size:17px}.library{display:grid;gap:26px}.episode{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);overflow:hidden;border:1px solid #6e9ccc35;border-radius:18px;background:linear-gradient(130deg,#10233b9c,#17152c99);box-shadow:0 20px 55px #0002}.poster{position:relative;background:#080f22;display:flex;align-items:center;min-width:0}.poster img{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover}.poster span{position:absolute;bottom:18px;left:20px;padding:8px 12px;border:1px solid #76dfff66;background:#071424dc;border-radius:6px;font:10px Consolas,monospace;letter-spacing:1px}.copy{padding:30px 34px}h2{font-size:32px;line-height:1.15;letter-spacing:-1px;margin:14px 0 18px}.copy>p:not(.eyebrow){color:#a8bdd6;font-size:14px;line-height:1.8;margin:0 0 20px}.facts{display:flex;flex-wrap:wrap;gap:8px 16px;color:#93aac8;font-size:10px}.actions{display:flex;flex-wrap:wrap;gap:18px;margin-top:24px;font-size:13px;color:#70dfff}.actions a:first-child{font-weight:650}.archive{margin-top:40px;padding-top:22px;border-top:1px solid #6e9ccc25;display:flex;flex-wrap:wrap;gap:13px 22px;font-size:11px;color:#9bb0ca}.archive a{color:#68dfff}footer{margin-top:24px;font-size:12px;color:#92a9c8;line-height:1.8}@media(max-width:820px){main{padding:28px 20px 45px}.intro{padding:55px 0 25px}.episode{grid-template-columns:1fr}.copy{padding:24px}h2{font-size:28px}.brand{font-size:10px}.brand span{max-width:135px;text-align:right}h1{letter-spacing:-1.5px}}
</style></head><body><main><div class="brand"><strong>MR. BITS / ENGINEERING SERIES</strong><span>CHESS, MADE VISIBLE</span></div>
<header class="intro"><p class="eyebrow">FROM ONE DECISION TO THE DETAILS</p><h1>Follow the search.<br>Understand the engineering.</h1><p>A growing series about the Mr. Bits chess engine. Start with the introduction, then follow the actual data and C++ through one mechanism at a time.</p></header>
<section class="library" aria-label="Completed episodes">''' + "\n".join(cards) + '''</section>
<nav class="archive" aria-label="Preserved introduction cuts"><span>INTRODUCTION / ALL CUTS PRESERVED</span><a href="WATCH_EPISODE_V1.html">V1 / ivory direction</a><a href="WATCH_EPISODE_V2.html">V2 / dark motion</a><a href="WATCH_EPISODE_V3.html">V3 / expanded teaching</a></nav>
<footer>Each episode includes chapter navigation and English captions. These pages work locally; playback starts when you choose.</footer></main></body></html>'''
    if (LAB / "WATCH_PLAYLIST.html").is_file():
        button = '<p class="playlist-entry"><a href="WATCH_PLAYLIST.html" style="display:inline-flex;align-items:center;gap:12px;padding:14px 21px;border:1px solid #53ddff70;border-radius:9px;background:#10384e;color:#b6f4ff;font-weight:650">Open the playlist player <span aria-hidden="true">&#8594;</span></a></p>'
        document = document.replace('</header>', button + '</header>', 1)
    return document


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--profile", type=Path, default=LAB / "config/episode02_v1.json")
    args = parser.parse_args()
    profile = load_profile(args.profile)
    report, timeline, video = delivered(profile)
    intro = LAB / "WATCH_EPISODE.html"
    intro_sha = hashlib.sha256(intro.read_bytes()).hexdigest()
    poster = profile["output_root"] / "final-checks/poster.png"
    document = build_document(timeline, video, video.with_suffix(".vtt"), poster if poster.is_file() else None)
    changes = {
        '<meta name="color-scheme" content="light">': '<meta name="color-scheme" content="dark">',
        "One board.<br>Many futures.": "The search<br>that comes back.",
        "One Board, Many Futures": TITLE,
        "F5 · SELECTED CHANNEL VOICE": "BELLA · NARRATION",
        "EPISODE 01 · ": "EPISODE 02 · ",
        "How a quiet chess position becomes a search — through bits, prepared geometry and work that can be undone.":
            "Inside the original C++: one working board, waiting call frames, exact restoration, and the next candidate's clean start.",
        "story/EPISODE_01_SCRIPT.html": "story/EPISODE_02_SCRIPT.html",
        "research/ENGINE_FACTS.html": "research/EPISODE_02_ENGINE_AUDIT.html",
        "One search unit first. The wider system comes next.": "A returned score. A recovered parent. The next sibling.",
    }
    for old, new in changes.items():
        if old not in document:
            raise ValueError("Base player changed; inspect Episode 02 adaptation")
        document = document.replace(old, new)
    nav = '<nav class="series-links" aria-label="Engineering series"><a href="WATCH_SERIES.html">All episodes</a><a href="WATCH_EPISODE.html">01 / Introduction</a><a href="WATCH_EPISODE_02.html" aria-current="page">02 / The Search That Comes Back</a></nav>'
    style = DARK_STYLE + '<style>.series-links{display:flex;align-items:center;flex-wrap:wrap;gap:12px 24px;margin-top:24px;padding-top:18px;border-top:1px solid var(--line);font-size:12px}.series-links a{color:#70dfff}.series-links a[aria-current]{color:#eef5ff;border-bottom:1px solid #53ddff}</style>'
    document = document.replace("</head>", style + "</head>").replace("<footer>", nav + "<footer>")
    if "F5" in document:
        raise ValueError("Episode 02 player retained old voice metadata")
    write_atomic(LAB / "WATCH_SERIES.html", series_document(profile))
    write_atomic(LAB / "WATCH_EPISODE_02.html", document)
    snapshot = LAB / "WATCH_EPISODE_02_V1.html"
    if not snapshot.exists():
        write_atomic(snapshot, document)
    if hashlib.sha256(intro.read_bytes()).hexdigest() != intro_sha:
        raise ValueError("The accepted introduction page changed during publication")
    print(json.dumps({"watch_page": str(LAB / "WATCH_EPISODE_02.html"), "series": str(LAB / "WATCH_SERIES.html"),
                      "seconds": timeline["duration_seconds"], "chapters": len(timeline["chapters"]), "intro_preserved": True}))


if __name__ == "__main__":
    main()
