"""Publish the dark revised-cut watch page after its actual MP4 is complete."""
from __future__ import annotations

import argparse
import html
import json
from pathlib import Path
import shutil
import tempfile

from build_episode_player import build_document, read_timeline
from elevenlabs_check import LAB
from production_profile import load_profile

DARK_STYLE = """
<style id="mrbits-dark-cut">
:root{color-scheme:dark;--ink:#eef5ff;--muted:#a1b4cf;--paper:#070e20;--blue:#36dfff;--teal:#70ead8;--line:#819bc52b}
body{background:radial-gradient(ellipse at 12% 32%,#0b355a90,transparent 58%),radial-gradient(ellipse at 85% 14%,#49307875,transparent 56%),#060c1a}
body:before{background-image:linear-gradient(#68a8ff07 1px,transparent 1px),linear-gradient(90deg,#68a8ff07 1px,transparent 1px);background-size:70px 70px;mask-image:linear-gradient(transparent,#0005)}
.brand{color:#eaf5ff}.brand-right{color:#58dfff}.mark b{box-shadow:0 0 9px #35dfff66}.mark b:nth-child(3n){background:#ab87ff}
h1{font-weight:750;letter-spacing:-.055em;font-size:clamp(42px,4.6vw,72px);text-shadow:0 0 65px #53b9ff19}
.eyebrow{color:#61e5ff}.badge{background:#10233c88;border-color:#76a2cb35;color:#adc2df}.badge.voice{background:#41d5ff15;color:#7ce6ff;border-color:#41d5ff40}
.screen{background:#070e20;border-color:#4bcfff50;box-shadow:0 16px 70px #0006,0 0 36px #229cff12}
video{background:#070e20}.playback{background:#0b172b;border-top:1px solid #65b5ff24}
progress,progress::-webkit-progress-bar{background:#1b2e49}.chapter-panel{background:linear-gradient(135deg,#10233bba,#13142ccc);border-color:#80afff28;box-shadow:0 15px 40px #0003}
.chapter:hover{background:#4b88e71a}.chapter[aria-current=true]{background:linear-gradient(110deg,#26d6ff21,#9071ff1c);border-color:#68d8ff40;color:#effaff;box-shadow:0 0 18px #3cd5ff0b}
.chapter-number,.read-links a{color:#72ddff}.chapter-time{color:#9db6d5}
.media-error{background:#422f1e;color:#ffe1a8;border-color:#bc87434d}
footer{color:#91a7c7}a:hover{color:#b4edff}
</style>
"""


def main() -> None:
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--profile",type=Path,default=LAB/"config/episode_v2.json")
    parser.add_argument("--poster",type=Path)
    args=parser.parse_args()
    profile=load_profile(args.profile)
    root=profile["output_root"]
    video=root/(profile["output_stem"]+".mp4")
    captions=video.with_suffix(".vtt")
    poster=args.poster or root/"final-checks/poster.png"
    timeline=read_timeline(root/"timeline.json")
    original=json.loads((root/"timeline.json").read_text(encoding="utf-8"))
    document=build_document(timeline,video,captions,poster if poster.is_file() else None)
    document=document.replace('<meta name="color-scheme" content="light">','<meta name="color-scheme" content="dark">')
    document=document.replace("One board.<br>Many futures.","One capture.<br>Many futures.")
    document=document.replace("One Board, Many Futures","One Capture, Many Futures")
    document=document.replace("F5 · SELECTED CHANNEL VOICE","BELLA · NARRATION")
    document=document.replace("EPISODE 01 · ","REVISED CUT · ")
    document=document.replace("How a quiet chess position becomes a search — through bits, prepared geometry and work that can be undone.",
        "Follow one capture into a living search: compact moves, changing state, replies, cutoffs and the exact way back.")
    document=document.replace("story/EPISODE_01_SCRIPT.html","story/EPISODE_01_V2_SCRIPT.html")
    document=document.replace("</head>",DARK_STYLE+"</head>")
    if "F5" in document or 'color-scheme" content="light' in document:
        raise ValueError("The revised watch page retained old voice/theme metadata")
    destination=LAB/"WATCH_EPISODE.html"
    backup=LAB/"WATCH_EPISODE_V1.html"
    if destination.is_file() and not backup.exists():
        shutil.copy2(destination,backup)
    with tempfile.NamedTemporaryFile(mode="w",encoding="utf-8",dir=LAB,prefix="watch-v2-",suffix=".tmp",delete=False) as handle:
        handle.write(document)
        staging=Path(handle.name)
    try:
        staging.replace(destination)
    finally:
        staging.unlink(missing_ok=True)
    print(json.dumps({"watch_page":str(destination),"title":original["title"],"seconds":timeline["duration_seconds"],
        "voice":original["voice_choice"],"chapters":len(timeline["chapters"]),"theme":"dark revised cut"}))


if __name__=="__main__":
    main()
