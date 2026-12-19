"""Build the offline episode watch page from the finished local render.

No network or synthesis requests. The final MP4 must already exist, and chapter
times come from the measured production timeline rather than the draft script.
"""
from __future__ import annotations

import argparse
import html
import json
import math
from pathlib import Path
import tempfile
from urllib.parse import quote

LAB = Path(__file__).resolve().parents[1]
EPISODE = LAB / "renders/episode01"
DEFAULT_VIDEO = EPISODE / "Mr_Bits_One_Board_Many_Futures_F5_1080p.mp4"
DEFAULT_TIMELINE = EPISODE / "timeline.json"
DEFAULT_POSTER = EPISODE / "final-checks/frame-250.png"


def finite_number(value: object, label: str, *, allow_zero: bool = False) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{label} must be a finite number")
    number = float(value)
    if not math.isfinite(number) or number < 0 or (number == 0 and not allow_zero):
        raise ValueError(f"{label} must be {'nonnegative' if allow_zero else 'positive'} and finite")
    return number


def read_timeline(path: Path) -> dict:
    data = json.loads(path.read_text(encoding="utf-8"))
    duration = finite_number(data.get("duration_seconds"), "Episode duration")
    chapters = data.get("chapters")
    if not isinstance(chapters, list) or not chapters:
        raise ValueError("The measured timeline needs at least one chapter")
    normalized = []
    previous_start = -1.0
    identifiers = set()
    for index, chapter in enumerate(chapters, 1):
        identifier = str(chapter.get("id", "")).strip()
        title = str(chapter.get("title", "")).strip()
        if not identifier or identifier in identifiers or not title:
            raise ValueError(f"Chapter {index} needs a unique id and a title")
        start = finite_number(chapter.get("start"), f"Chapter {index} start", allow_zero=True)
        length = finite_number(chapter.get("duration"), f"Chapter {index} duration")
        if start <= previous_start or start + length > duration + 0.1:
            raise ValueError(f"Chapter {index} is unordered or extends beyond the episode")
        identifiers.add(identifier)
        previous_start = start
        normalized.append({"id": identifier, "title": title, "start": start, "duration": length})
    if normalized[0]["start"] > 0.1:
        raise ValueError("The first chapter must begin at the start of the episode")
    return {"duration_seconds": duration, "chapters": normalized}


def local_url(path: Path) -> str:
    resolved = path.resolve()
    if not resolved.is_relative_to(LAB) or not resolved.is_file() or resolved.stat().st_size == 0:
        raise ValueError(f"The local media or document is missing, empty, or outside Video Lab: {path.name}")
    return quote(resolved.relative_to(LAB).as_posix(), safe="/")


def clock(seconds: float) -> str:
    total = max(0, math.floor(seconds))
    hours, remainder = divmod(total, 3600)
    minutes, seconds_part = divmod(remainder, 60)
    return f"{hours}:{minutes:02d}:{seconds_part:02d}" if hours else f"{minutes:02d}:{seconds_part:02d}"


def build_document(timeline: dict, video: Path, captions: Path | None = None,
                   poster: Path | None = None) -> str:
    # Resolve all inputs before replacing a previously readable watch page.
    video_url = local_url(video)
    poster_attribute = f' poster="{html.escape(local_url(poster), quote=True)}"' if poster else ""
    if video.suffix.lower() != ".mp4":
        raise ValueError("The finished episode must be an MP4 file")
    duration = timeline["duration_seconds"]
    chapters = timeline["chapters"]
    track = ""
    subtitle_text = None
    caption_link = ""
    if captions is not None:
        if captions.suffix.lower() != ".vtt":
            raise ValueError("The browser subtitle track must be WebVTT (.vtt)")
        caption_url = html.escape(local_url(captions), quote=True)
        subtitle_text = captions.read_text(encoding="utf-8-sig")
        if not subtitle_text.startswith("WEBVTT"):
            raise ValueError("The subtitle file does not have a WebVTT header")
        track = f'<track kind="subtitles" srclang="en" label="English" src="{caption_url}" default>'
    srt = video.with_suffix(".srt")
    if srt.is_file():
        caption_link = f'<a href="{html.escape(local_url(srt), quote=True)}" download>Download captions <span aria-hidden="true">↗</span></a>'
    buttons = []
    for index, chapter in enumerate(chapters, 1):
        title = html.escape(chapter["title"], quote=True)
        time = clock(chapter["start"])
        current = ' aria-current="true"' if index == 1 else ' aria-current="false"'
        buttons.append(f'''<button class="chapter" type="button" data-start="{chapter['start']:.6f}"{current}
            aria-label="Chapter {index}: {title}, {time}"><span class="chapter-number">{index:02d}</span>
            <span class="chapter-title">{title}</span><span class="chapter-time">{time}</span></button>''')
    links = []
    for relative, label in (("story/EPISODE_01_SCRIPT.html", "Read the illustrated script"),
                            ("research/ENGINE_FACTS.html", "Explore the engineering notes")):
        document = LAB / relative
        if document.is_file():
            links.append(f'<a href="{html.escape(local_url(document), quote=True)}">{label} <span aria-hidden="true">↗</span></a>')
    if caption_link:
        links.append(caption_link)
    metadata = json.dumps({"duration": duration, "chapters": chapters}, ensure_ascii=True).replace("<", "\\u003c")
    body = '''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>Mr. Bits · One Board, Many Futures</title>
<style>
:root{--ink:#14202b;--muted:#60717d;--paper:#f5f1e8;--blue:#2b59ff;--teal:#0b8f83;--line:#14202b20}
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.6 'Segoe UI',Arial,sans-serif}
body:before{content:'';position:fixed;inset:0;pointer-events:none;background-image:radial-gradient(#14202b0b .7px,transparent .7px);background-size:10px 10px}
a{color:inherit;text-decoration:none}a:hover{text-decoration:underline;text-underline-offset:4px}
button:focus-visible,a:focus-visible,video:focus-visible{outline:3px solid var(--blue);outline-offset:4px}
main{position:relative;max-width:1512px;margin:0 auto;padding:32px 38px 35px}
.brand{display:flex;align-items:center;justify-content:space-between;gap:15px;font-size:11px;letter-spacing:.13em;font-weight:650}
.brand-left{display:flex;gap:12px;align-items:center}.mark{display:grid;grid-template-columns:repeat(4,4px);gap:3px}.mark b{width:4px;height:4px;background:var(--blue)}.mark b:nth-child(3n){background:#b77918}
.brand-right{color:var(--teal);font:10px/1.6 Consolas,monospace;letter-spacing:.07em}
header{display:flex;align-items:flex-end;justify-content:space-between;gap:36px;margin:43px 0 29px}
.eyebrow{margin:0 0 13px;color:var(--teal);font:10px/1.7 Consolas,monospace;letter-spacing:.18em}
h1{font-size:clamp(38px,4.2vw,64px);line-height:1.04;font-weight:550;letter-spacing:-.055em;margin:0}
.dek{max-width:340px;margin:0 0 3px;color:var(--muted);font-size:14px;line-height:1.8}
.badges{display:flex;gap:7px;flex-wrap:wrap;margin-top:16px}.badge{padding:4px 8px;border:1px solid #14202b18;border-radius:5px;font:10px/1.5 Consolas,monospace;color:var(--muted)}.badge.voice{background:#e8f3ed;color:#08776c;border-color:#0b8f8325}
.watch-layout{display:grid;grid-template-columns:minmax(0,1fr) 325px;align-items:start;gap:22px}
.screen{overflow:hidden;background:#101b25;border-radius:15px;box-shadow:0 15px 48px #14202b17;border:1px solid #14202b24}
video{display:block;width:100%;aspect-ratio:16/9;background:#101b25;object-fit:contain}
.playback{padding:15px 18px 14px;background:#fffdfa;border-top:0}
.playback-line{display:flex;gap:12px;justify-content:space-between;align-items:baseline;margin-bottom:9px}
.now{font-size:11px;line-height:1.7;color:var(--muted);min-width:0}.now strong{color:var(--ink);font-weight:600}.time{white-space:nowrap;color:var(--muted);font:10px/1.6 Consolas,monospace}
progress{display:block;width:100%;height:4px;appearance:none;border:0;border-radius:4px;overflow:hidden;background:#e4e6e5;accent-color:var(--teal)}progress::-webkit-progress-bar{background:#e4e6e5}progress::-webkit-progress-value{background:var(--teal)}progress::-moz-progress-bar{background:var(--teal)}
.chapter-panel{background:#ede9df;border:1px solid #14202b12;border-radius:15px;overflow:hidden}
.chapter-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:17px 17px 13px}
.chapter-heading h2{margin:0;font:600 12px/1.5 'Segoe UI',Arial,sans-serif}.chapter-heading span{font:10px/1.5 Consolas,monospace;color:var(--muted)}
.chapters{display:flex;flex-direction:column;gap:3px;padding:0 7px 8px;max-height:620px;overflow:auto;scrollbar-width:thin}
.chapter{display:grid;grid-template-columns:25px minmax(0,1fr) 39px;align-items:center;gap:8px;width:100%;text-align:left;border:1px solid transparent;border-radius:8px;background:transparent;padding:10px 9px;color:var(--muted);font:11px/1.5 'Segoe UI',Arial,sans-serif;cursor:pointer;transition:background .15s,border-color .15s}
.chapter:hover{background:#fffdfa80}.chapter[aria-current=true]{background:#fffdfa;color:var(--ink);border-color:#0b8f8324;box-shadow:0 2px 6px #14202b04}
.chapter-number{font:10px/1.5 Consolas,monospace;color:var(--teal)}.chapter-title{overflow-wrap:anywhere}.chapter-time{font:9px/1.5 Consolas,monospace;text-align:right;white-space:nowrap;color:var(--muted)}
.under{display:flex;align-items:flex-start;justify-content:space-between;gap:30px;margin-top:19px;color:var(--muted);font-size:11px;line-height:1.8}
.under p{margin:0;max-width:560px}.read-links{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px 20px;max-width:600px}.read-links a{color:var(--teal);white-space:nowrap}.read-links a span{margin-left:3px}
.media-error{padding:14px 18px;margin:0;border-top:1px solid #14202b15;background:#fff2df;color:#6b461c;font-size:12px;line-height:1.8}.media-error a{font-weight:600;text-decoration:underline}
footer{display:flex;justify-content:space-between;gap:20px;margin-top:30px;padding-top:17px;border-top:1px solid var(--line);font-size:10px;color:var(--muted)}
@media(min-width:1350px){.chapters{max-height:690px}}
@media(max-width:1120px){.watch-layout{grid-template-columns:minmax(0,1fr) 285px;gap:16px}.chapter{gap:5px;padding:9px 7px}.chapter-time{font-size:8px}main{padding:29px 27px 32px}.dek{max-width:285px}}
@media(max-width:850px){.watch-layout{grid-template-columns:1fr}.chapters{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));max-height:none;gap:5px}.chapter{font-size:12px;padding:10px}.chapter-time{font-size:9px}.under{flex-direction:column;gap:12px}.read-links{justify-content:flex-start}.dek{max-width:300px}header{gap:23px;margin-top:34px}.chapter-panel{margin-top:0}}
@media(max-width:580px){main{padding:23px 17px 27px}.brand-right{font-size:8px;max-width:105px;text-align:right}.brand{font-size:9px}.mark{grid-template-columns:repeat(4,3px);gap:2px}.mark b{width:3px;height:3px}header{display:block;margin:32px 0 23px}.dek{margin:17px 0 0;max-width:100%;font-size:13px}.badges{margin-top:14px}.screen{border-radius:11px}.playback{padding:12px 13px}.playback-line{align-items:flex-start;gap:10px}.now{font-size:10px}.time{font-size:9px}.chapters{grid-template-columns:1fr}.chapter{grid-template-columns:26px minmax(0,1fr) 44px}.chapter-title{font-size:12px}.read-links a{white-space:normal}footer{margin-top:24px;flex-direction:column;gap:3px}}
@media(prefers-reduced-motion:reduce){.chapter{transition:none}}
</style></head><body><main>
<div class="brand"><div class="brand-left"><div class="mark" aria-hidden="true">__MARK__</div><span>MR. BITS / INSIDE THE SEARCH</span></div><span class="brand-right">AN ENGINEERING FILM</span></div>
<header><div><p class="eyebrow">EPISODE 01 · __DURATION__</p><h1>One board.<br>Many futures.</h1><div class="badges"><span class="badge">C++ CHESS ENGINE</span><span class="badge voice">F5 · SELECTED CHANNEL VOICE</span><span class="badge">ENGLISH</span></div></div><p class="dek">How a quiet chess position becomes a search — through bits, prepared geometry and work that can be undone.</p></header>
<div class="watch-layout"><section class="screen" aria-label="Episode video">
<video controls playsinline preload="metadata"__POSTER__ aria-label="Mr. Bits: One Board, Many Futures" aria-describedby="video-help"><source src="__VIDEO__" type="video/mp4">__TRACK__Your browser cannot play this video. <a href="__VIDEO__">Open the MP4</a>.</video>
<div class="playback"><div class="playback-line"><span class="now">NOW <strong id="current-chapter">__FIRST_CHAPTER__</strong></span><span class="time"><span id="elapsed">00:00</span> / <span id="length">__DURATION__</span></span></div><progress id="playback-progress" value="0" max="__SECONDS__" aria-label="Episode playback progress"></progress></div>
<p class="media-error" hidden>The browser could not load the local video. <a href="__VIDEO__">Open the MP4 directly</a>, keeping this page alongside its Video Lab folders.</p>
</section><aside class="chapter-panel" aria-labelledby="chapters-title"><div class="chapter-heading"><h2 id="chapters-title">Inside this episode</h2><span>__CHAPTER_COUNT__ CHAPTERS</span></div><nav class="chapters" aria-label="Episode chapters">__CHAPTERS__</nav></aside></div>
<div class="under"><p id="video-help">Choose a chapter to jump into the film. Playback stays under your control; the page never starts audio automatically.</p><div class="read-links">__LINKS__</div></div>
<footer><span>Mr. Bits · One Board, Many Futures</span><span>One search unit first. The wider system comes next.</span></footer>
<noscript><p>JavaScript enables chapter jumps. The video controls still work without it.</p></noscript>
</main><script>
const episode=__TIMELINE__;
const video=document.querySelector('video');
const subtitleText=__SUBTITLE_TEXT__;
// A local Blob avoids file-origin restrictions on an adjacent .vtt request.
if(subtitleText){
  const subtitleUrl=URL.createObjectURL(new Blob([subtitleText],{type:'text/vtt;charset=utf-8'}));
  video.querySelector('track').src=subtitleUrl;
  window.addEventListener('pagehide',()=>URL.revokeObjectURL(subtitleUrl),{once:true});
}
const chapterButtons=[...document.querySelectorAll('.chapter')];
const progress=document.getElementById('playback-progress');
const clock=(value)=>{const total=Math.max(0,Math.floor(value||0));const s=String(total%60).padStart(2,'0');const m=String(Math.floor(total/60)%60).padStart(2,'0');return total>=3600?`${Math.floor(total/3600)}:${m}:${s}`:`${m}:${s}`;};
let activeChapter=-1;
function updatePlayback(){
  const duration=Number.isFinite(video.duration)&&video.duration>0?video.duration:episode.duration;
  const current=Math.max(0,video.currentTime||0);
  progress.max=duration;progress.value=Math.min(current,duration);
  progress.setAttribute('aria-valuetext',`${clock(current)} of ${clock(duration)}`);
  document.getElementById('elapsed').textContent=clock(current);
  document.getElementById('length').textContent=clock(duration);
  let index=0;
  for(let i=0;i<episode.chapters.length;i++){if(current+.03>=episode.chapters[i].start)index=i;else break;}
  if(index!==activeChapter){
    activeChapter=index;
    for(let i=0;i<chapterButtons.length;i++)chapterButtons[i].setAttribute('aria-current',String(i===index));
    document.getElementById('current-chapter').textContent=episode.chapters[index].title;
  }
}
for(const button of chapterButtons){
  button.addEventListener('click',()=>{
    const seek=()=>{video.currentTime=Number(button.dataset.start);updatePlayback();};
    if(video.readyState>=1)seek();else{video.addEventListener('loadedmetadata',seek,{once:true});video.load();}
  });
}
for(const event of ['loadedmetadata','durationchange','timeupdate','seeked','ended'])video.addEventListener(event,updatePlayback);
video.addEventListener('error',()=>{document.querySelector('.media-error').hidden=false;});
video.querySelector('source').addEventListener('error',()=>{document.querySelector('.media-error').hidden=false;});
updatePlayback();
</script></body></html>'''
    replacements = {
        "__MARK__": "<b></b>" * 16,
        "__DURATION__": clock(duration),
        "__SECONDS__": str(duration),
        "__VIDEO__": html.escape(video_url, quote=True),
        "__POSTER__": poster_attribute,
        "__TRACK__": track,
        "__FIRST_CHAPTER__": html.escape(chapters[0]["title"]),
        "__CHAPTER_COUNT__": str(len(chapters)),
        "__CHAPTERS__": "".join(buttons),
        "__LINKS__": "".join(links),
        "__TIMELINE__": metadata,
        "__SUBTITLE_TEXT__": json.dumps(subtitle_text, ensure_ascii=True).replace("<", "\\u003c"),
    }
    for marker, value in replacements.items():
        body = body.replace(marker, value)
    return body


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--timeline", type=Path, default=DEFAULT_TIMELINE, help="Measured episode timeline JSON")
    parser.add_argument("--video", type=Path, default=DEFAULT_VIDEO, help="Finished local MP4")
    parser.add_argument("--captions", type=Path, help="Optional WebVTT; defaults to the MP4's .vtt sibling when present")
    parser.add_argument("--poster", type=Path, help="Optional local poster; defaults to the inspected 250-second frame when available")
    args = parser.parse_args(argv)
    video = args.video.resolve()
    captions = args.captions.resolve() if args.captions else video.with_suffix(".vtt")
    if not args.captions and not captions.is_file():
        captions = None
    poster = args.poster.resolve() if args.poster else DEFAULT_POSTER if DEFAULT_POSTER.is_file() else None
    document = build_document(read_timeline(args.timeline), video, captions, poster)
    destination = LAB / "WATCH_EPISODE.html"
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=LAB,
                                     prefix="watch-episode-", suffix=".tmp", delete=False) as handle:
        handle.write(document)
        staging = Path(handle.name)
    try:
        staging.replace(destination)
    finally:
        staging.unlink(missing_ok=True)
    print(destination)


if __name__ == "__main__":
    main()
