"""Build the local, ordered video playlist from completed series deliveries.

Only this builder's new playlist page is written. Earlier episode players,
movies, captions and accepted cuts remain untouched. Episode 03 must have a
verified delivery before the first playlist can be published.
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
from pathlib import Path
import shutil

from build_episode_player import clock, local_url, read_timeline
from build_episode02_player import write_atomic
from elevenlabs_check import LAB
from production_profile import load_profile


def _inside(relative: str) -> Path:
    result = (LAB / relative).resolve()
    if not result.is_relative_to(LAB):
        raise ValueError("Playlist paths must stay inside Video Lab")
    return result


def _reader_paths(number: int, entry: dict, profile: dict) -> tuple[Path, Path]:
    default_script = "story/EPISODE_01_V3_SCRIPT.html" if number == 1 else f"story/EPISODE_{number:02d}_SCRIPT.html"
    default_audit = "research/ENGINE_FACTS.html" if number == 1 else f"research/EPISODE_{number:02d}_ENGINE_AUDIT.html"
    return (
        _inside(str(entry.get("reader_script", profile.get("reader_script", default_script)))),
        _inside(str(entry.get("reader_audit", profile.get("reader_audit", default_audit)))),
    )


def _completed_episodes(registry: Path) -> list[dict]:
    if not registry.resolve().is_relative_to(LAB):
        raise ValueError("The series registry must stay inside Video Lab")
    entries = json.loads(registry.read_text(encoding="utf-8"))["episodes"]
    numbers = [int(entry["number"]) for entry in entries]
    if len(set(numbers)) != len(numbers) or any(number <= 0 for number in numbers):
        raise ValueError("The series registry needs unique positive episode numbers")
    episodes = []
    for entry in sorted(entries, key=lambda row: int(row["number"])):
        number = int(entry["number"])
        profile = load_profile(_inside(str(entry["profile"])))
        report_file = LAB / "reports" / (profile["reports_prefix"] + "_delivery.json")
        if not report_file.is_file():
            continue
        report = json.loads(report_file.read_text(encoding="utf-8"))
        if report.get("state") != "complete":
            continue
        checks = report.get("checks", {})
        if not checks.get("full_video_decode") or not checks.get("full_audio_decode") or not checks.get("complete_audio_duration"):
            raise ValueError(f"Episode {number} has no complete decoding verification")
        media = profile["output_root"] / (profile["output_stem"] + ".mp4")
        if not media.is_file() or media.stat().st_size != report["bytes"]:
            raise ValueError(f"Episode {number}'s completed media is missing or changed")
        timeline = read_timeline(profile["output_root"] / "timeline.json")
        raw_timeline = json.loads((profile["output_root"] / "timeline.json").read_text(encoding="utf-8"))
        if len(timeline["chapters"]) != report["chapters"] or len(raw_timeline["captions"]) != report["caption_blocks"]:
            raise ValueError(f"Episode {number}'s chapter/caption contract changed")
        vtt = media.with_suffix(".vtt")
        subtitle_text = vtt.read_text(encoding="utf-8-sig")
        if not subtitle_text.startswith("WEBVTT") or subtitle_text.count(" --> ") != report["caption_blocks"]:
            raise ValueError(f"Episode {number} has incomplete WebVTT captions")
        standalone = _inside(str(entry["watch_page"]))
        script, audit = _reader_paths(number, entry, profile)
        poster = profile["output_root"] / "final-checks/poster.png"
        episodes.append({
            "number": number, "title": str(entry["title"]), "summary": str(entry.get("summary", "")),
            "duration": timeline["duration_seconds"], "durationLabel": clock(timeline["duration_seconds"]),
            "media": local_url(media), "poster": local_url(poster) if poster.is_file() else "",
            "standalone": local_url(standalone), "script": local_url(script), "audit": local_url(audit),
            "captions": subtitle_text, "captionCount": report["caption_blocks"], "chapters": timeline["chapters"],
            "voice": str(raw_timeline.get("voice_choice", report.get("voice_choice", "Bella"))),
        })
    if not any(episode["number"] == 3 for episode in episodes):
        raise ValueError("The first playlist is published only after Episode 03 is complete")
    return episodes


def _document(episodes: list[dict]) -> str:
    first = episodes[0]
    queue = []
    for index, episode in enumerate(episodes):
        poster = f'<img src="{html.escape(episode["poster"], quote=True)}" alt="" loading="lazy">' if episode["poster"] else '<span class="no-poster">MR. BITS</span>'
        current = "true" if index == 0 else "false"
        queue.append(f'''<button class="episode-choice" type="button" data-index="{index}" aria-current="{current}" aria-label="Episode {episode['number']:02d}: {html.escape(episode['title'], quote=True)}, {episode['durationLabel']}">
<span class="queue-poster">{poster}<span class="queue-number">{episode['number']:02d}</span></span><span class="queue-copy"><span class="queue-title">{html.escape(episode['title'])}</span><span class="queue-time">{episode['durationLabel']} / {len(episode['chapters'])} chapters</span></span><span class="queue-current" aria-hidden="true">NOW</span></button>''')
    payload = json.dumps(episodes, ensure_ascii=True).replace("<", "\\u003c")
    return '''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>Mr. Bits / Ordered Engineering Playlist</title>
<style>
:root{color-scheme:dark;--ink:#eef5ff;--muted:#9eb4cf;--cyan:#53ddff;--teal:#70ead8;--line:#719ac52e;--panel:#0b172b}*{box-sizing:border-box}html{background:#060c1a}body{margin:0;color:var(--ink);font-family:"Segoe UI",Arial,sans-serif;background:radial-gradient(ellipse at 5% 25%,#0e3d5b78,transparent 58%),radial-gradient(ellipse at 88% 5%,#49307872,transparent 56%),#060c1a;min-height:100vh}main{max-width:1640px;margin:auto;padding:32px 38px 42px}a{color:#76dfff;text-decoration:none}a:hover{color:#d0f6ff}button,input{font:inherit}button{cursor:pointer}button:focus-visible,a:focus-visible,input:focus-visible{outline:2px solid #76dfff;outline-offset:4px}.brand{display:flex;justify-content:space-between;gap:20px;align-items:center;color:#b4c9e0;font:11px Consolas,monospace;letter-spacing:1.6px}.brand strong{color:#53ddff}.brand nav{display:flex;flex-wrap:wrap;gap:20px;font-size:10px}.heading{display:flex;align-items:flex-end;justify-content:space-between;gap:30px;margin:44px 0 28px}.eyebrow{font:10px Consolas,monospace;letter-spacing:2px;color:#6edfff;margin:0 0 12px}h1{font-size:clamp(34px,4.1vw,62px);font-weight:750;letter-spacing:-.045em;line-height:1.02;margin:0}.heading .deck{max-width:440px;color:var(--muted);font-size:13px;line-height:1.8;margin:0 0 2px}.play-grid{display:grid;grid-template-columns:minmax(0,1fr) 350px;gap:22px;align-items:start}.screen,.queue-panel,.chapter-panel{border:1px solid var(--line);background:linear-gradient(130deg,#10233ba6,#17162ca8);border-radius:15px;overflow:hidden;box-shadow:0 14px 45px #0003}.screen{border-color:#53ddff45;background:#070e20}video{display:block;width:100%;aspect-ratio:16/9;background:#070e20}.playback{padding:14px 17px;background:#0b172b;border-top:1px solid var(--line)}.playback-line{display:flex;align-items:center;justify-content:space-between;gap:15px;font-size:11px;color:#a0b7d3}.playback-line strong{color:#eef5ff;font-weight:600}.time{font:10px Consolas,monospace;white-space:nowrap}progress{display:block;width:100%;height:3px;border:0;border-radius:5px;margin-top:12px;background:#1b2d46;overflow:hidden;accent-color:var(--cyan)}progress::-webkit-progress-bar{background:#1b2d46}progress::-webkit-progress-value{background:linear-gradient(90deg,#53ddff,#a180ff)}.media-error{margin:0;padding:16px 19px;font-size:13px;line-height:1.6;color:#ffe3b2;background:#3b2a20}.media-error[hidden]{display:none}.transport{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:15px;padding:16px 0}.transport-actions{display:flex;flex-wrap:wrap;gap:9px}.transport button{border:1px solid #78a5d240;border-radius:7px;background:#102239;color:#d1eaff;padding:9px 12px;font-size:11px}.transport button:hover:not(:disabled){border-color:#53ddff88;background:#14314d}.transport button:disabled{cursor:default;opacity:.35}.auto-next{display:flex;align-items:center;gap:8px;font-size:11px;color:#a9bed7}.auto-next input{accent-color:#53ddff;width:15px;height:15px;margin:0}.now-details{padding:10px 0 18px}.now-meta{display:flex;gap:10px 18px;flex-wrap:wrap;align-items:center;font:10px Consolas,monospace;color:#9ab4cf;letter-spacing:1px}.now-meta #episode-number{color:#6ee0ff}h2{font-size:30px;line-height:1.18;letter-spacing:-.025em;margin:13px 0 12px}#episode-summary{max-width:900px;color:#a5bad3;font-size:13px;line-height:1.8;margin:0}.resource-links{display:flex;gap:9px 22px;flex-wrap:wrap;margin-top:16px;font-size:11px}.queue-heading,.chapter-heading{display:flex;align-items:center;justify-content:space-between;padding:16px 17px 13px;border-bottom:1px solid var(--line)}.queue-heading h2,.chapter-heading h2{font-size:12px;letter-spacing:0;margin:0}.queue-heading span,.chapter-heading span{font:9px Consolas,monospace;color:#a5bdd7}.queue{display:flex;flex-direction:column;gap:7px;padding:8px}.episode-choice{position:relative;width:100%;border:1px solid transparent;border-radius:9px;color:#b6cbe2;background:transparent;padding:9px;display:grid;grid-template-columns:100px minmax(0,1fr);gap:12px;text-align:left;align-items:center}.episode-choice:hover{background:#4c91dd16}.episode-choice[aria-current=true]{background:linear-gradient(110deg,#26d6ff1f,#9071ff20);border-color:#68d8ff46;color:#f0f8ff}.queue-poster{position:relative;border-radius:6px;overflow:hidden;display:block;aspect-ratio:16/9;background:#0a172b}.queue-poster img{display:block;width:100%;height:100%;object-fit:cover}.queue-number{position:absolute;left:5px;top:5px;padding:2px 4px;border-radius:3px;background:#071424db;font:8px Consolas,monospace;color:#93e8ff}.queue-copy{display:block;min-width:0}.queue-title{display:block;font-size:12px;font-weight:600;line-height:1.45}.queue-time{display:block;font:9px/1.5 Consolas,monospace;color:#90a9c8;margin-top:6px}.queue-current{display:none;position:absolute;bottom:5px;right:11px;font:7px Consolas,monospace;color:#65e0ff;letter-spacing:1px}.episode-choice[aria-current=true] .queue-current{display:block}.queue-note{margin:0;padding:10px 17px 17px;color:#8fa7c5;font-size:11px;line-height:1.7}.chapter-panel{margin-top:18px;box-shadow:none}.chapters{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;padding:9px}.chapter{display:grid;grid-template-columns:23px minmax(0,1fr) 44px;gap:7px;align-items:center;text-align:left;padding:10px;border:1px solid transparent;border-radius:7px;background:transparent;color:#a8bed7;font-size:11px;line-height:1.5}.chapter:hover{background:#4b88e718}.chapter[aria-current=true]{border-color:#68d8ff40;background:linear-gradient(110deg,#26d6ff1b,#9071ff18);color:#eef8ff}.chapter-number{font:9px Consolas,monospace;color:#66ddff}.chapter-time{font:9px Consolas,monospace;color:#95afcd;text-align:right}.under-note{color:#92a9c5;font-size:11px;line-height:1.8;margin:17px 0}footer{display:flex;justify-content:space-between;gap:18px;margin-top:22px;padding-top:18px;border-top:1px solid var(--line);color:#91a7c5;font-size:10px;line-height:1.7}.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}@media(max-width:1060px){.play-grid{grid-template-columns:minmax(0,1fr) 310px}.episode-choice{grid-template-columns:83px minmax(0,1fr)}.heading .deck{max-width:340px}}@media(max-width:850px){main{padding:25px 22px 32px}.play-grid{grid-template-columns:1fr}.heading{align-items:flex-start}.heading .deck{max-width:290px}.queue{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}.episode-choice{grid-template-columns:1fr;align-items:start}.queue-poster{width:100%}.queue-current{bottom:5px}.queue-note{padding-top:5px}.chapter-panel{margin-top:15px}}@media(max-width:580px){main{padding:22px 16px 28px}.brand{font-size:9px;align-items:flex-start}.brand nav{font-size:9px;gap:8px 12px;justify-content:flex-end}.heading{display:block;margin:35px 0 22px}.heading .deck{max-width:100%;margin:17px 0 0;font-size:12px}h1{font-size:40px}.screen{border-radius:11px}.queue{display:flex}.episode-choice{grid-template-columns:95px minmax(0,1fr);align-items:center}.queue-current{bottom:6px}.chapters{grid-template-columns:1fr}.chapter{font-size:12px;padding:11px}.transport{align-items:flex-start}.auto-next{font-size:11px}.now-details h2{font-size:25px}.now-meta{font-size:9px}.resource-links{font-size:11px}.playback-line{align-items:flex-start}.playback{padding:12px}.now{font-size:10px}.time{font-size:9px}footer{display:block}footer span{display:block;margin-top:4px}}
</style></head><body><main><div class="brand"><strong>MR. BITS / ENGINEERING SERIES</strong><nav aria-label="Series navigation"><a href="WATCH_SERIES.html">Series library</a><a href="README.html">Reader guide</a></nav></div>
<header class="heading"><div><p class="eyebrow">THE SERIES / IN ORDER</p><h1>Follow the engine.<br>One episode at a time.</h1></div><p class="deck">Start with the introduction or choose an episode below. One player keeps the series, chapter navigation and English captions together.</p></header>
<div class="play-grid"><section class="player-column" aria-label="Series player"><div class="screen"><video id="playlist-video" controls playsinline preload="metadata" aria-label="Mr. Bits engineering series" aria-describedby="playlist-help"><track id="subtitle-track" kind="subtitles" srclang="en" label="English" default>Your browser cannot play this video. <a id="fallback-link" href="__FIRST_MEDIA__">Open the MP4 directly</a>.</video><div class="playback"><div class="playback-line"><span class="now">NOW <strong id="current-chapter">__FIRST_CHAPTER__</strong></span><span class="time"><span id="elapsed">00:00</span> / <span id="length">__FIRST_DURATION__</span></span></div><progress id="playback-progress" value="0" max="__FIRST_SECONDS__" aria-label="Episode playback progress"></progress></div><p class="media-error" hidden>The local video could not be loaded. <a id="error-link" href="__FIRST_MEDIA__">Open this MP4 directly</a>.</p></div>
<div class="transport"><div class="transport-actions"><button id="episode-prev" type="button" disabled>Previous episode</button><button id="episode-next" type="button">Next episode</button></div><label class="auto-next"><input id="auto-next" type="checkbox">Continue to next episode</label></div>
<section class="now-details" aria-label="Current episode"><div class="now-meta"><span id="episode-number">EPISODE __FIRST_NUMBER__</span><span id="episode-duration">__FIRST_DURATION__</span><span id="voice-label">BELLA / ENGLISH</span><span id="playback-state" aria-live="polite">Paused</span></div><h2 id="episode-title">__FIRST_TITLE__</h2><p id="episode-summary">__FIRST_SUMMARY__</p><nav class="resource-links" aria-label="Selected episode resources"><a id="standalone-link" href="__FIRST_STANDALONE__">Standalone player</a><a id="script-link" href="__FIRST_SCRIPT__">Read the script</a><a id="audit-link" href="__FIRST_AUDIT__">Source audit</a><a id="mp4-link" href="__FIRST_MEDIA__">Open MP4</a></nav></section>
<section class="chapter-panel" aria-labelledby="chapters-title"><div class="chapter-heading"><h2 id="chapters-title">Inside this episode</h2><span id="chapter-count">__FIRST_COUNT__ CHAPTERS</span></div><nav id="chapter-list" class="chapters" aria-label="Current episode chapters"></nav></section><p class="under-note" id="playlist-help">Choosing an episode or chapter keeps playback paused if it was paused, and playing if it was playing. The series starts paused. Continuing automatically is your choice.</p></section>
<aside class="queue-panel" aria-label="Ordered episode queue"><div class="queue-heading"><h2>The playlist</h2><span>__EPISODE_COUNT__ EPISODES / __TOTAL_DURATION__</span></div><nav id="queue" class="queue" aria-label="Choose an episode">__QUEUE__</nav><p class="queue-note">All completed episodes, in sequence. The checkbox stays off until you choose to continue automatically.</p></aside></div><footer><span>Mr. Bits / An engineering series in C++ and chess.</span><span>Earlier cuts remain available from the series library.</span></footer><noscript><p>JavaScript enables the episode queue, chapters and local captions. <a href="WATCH_SERIES.html">Open individual episode players</a>.</p></noscript>
</main><script>
"use strict";
const episodes=__EPISODES__;
const video=document.getElementById('playlist-video');
const track=document.getElementById('subtitle-track');
const queueButtons=[...document.querySelectorAll('.episode-choice')];
const autoNext=document.getElementById('auto-next');
const progress=document.getElementById('playback-progress');
const prevButton=document.getElementById('episode-prev');
const nextButton=document.getElementById('episode-next');
let activeIndex=0,activeChapter=-1,selectionSerial=0,subtitleUrl=null,loadingSelection=false,resumeAfterLoad=false;
const formatTime=value=>{const total=Math.max(0,Math.floor(value||0)),s=String(total%60).padStart(2,'0'),m=String(Math.floor(total/60)%60).padStart(2,'0');return total>=3600?`${Math.floor(total/3600)}:${m}:${s}`:`${m}:${s}`;};
function updatePlayback(){
 const ep=episodes[activeIndex],duration=Number.isFinite(video.duration)&&video.duration>0?video.duration:ep.duration,current=Math.max(0,video.currentTime||0);
 progress.max=duration;progress.value=Math.min(current,duration);progress.setAttribute('aria-valuetext',`${formatTime(current)} of ${formatTime(duration)}`);
 document.getElementById('elapsed').textContent=formatTime(current);document.getElementById('length').textContent=formatTime(duration);
 document.getElementById('playback-state').textContent=video.ended?'Finished':video.paused?'Paused':'Playing';
 let index=0;for(let i=0;i<ep.chapters.length;i++){if(current+.03>=ep.chapters[i].start)index=i;else break;}
 if(index!==activeChapter){activeChapter=index;[...document.querySelectorAll('.chapter')].forEach((button,i)=>button.setAttribute('aria-current',String(i===index)));document.getElementById('current-chapter').textContent=ep.chapters[index].title;}
}
async function tryPlay(){try{await video.play();}catch(error){resumeAfterLoad=false;document.getElementById('playback-state').textContent='Paused / press Play';}updatePlayback();}
function seekTo(seconds){
 const token=selectionSerial,target=Number(seconds),wasPlaying=loadingSelection?resumeAfterLoad:!video.paused&&!video.ended;
 const seek=()=>{if(token!==selectionSerial)return;video.currentTime=Math.min(target,episodes[activeIndex].duration);updatePlayback();if(wasPlaying&&video.paused)tryPlay();};
 if(video.readyState>=1)seek();else video.addEventListener('loadedmetadata',seek,{once:true});
}
function drawChapters(){
 const nav=document.getElementById('chapter-list');nav.replaceChildren();const ep=episodes[activeIndex];document.getElementById('chapter-count').textContent=`${ep.chapters.length} CHAPTERS`;
 ep.chapters.forEach((chapter,index)=>{const button=document.createElement('button');button.type='button';button.className='chapter';button.dataset.start=chapter.start;button.setAttribute('aria-current',String(index===0));button.setAttribute('aria-label',`Chapter ${index+1}: ${chapter.title}, ${formatTime(chapter.start)}`);const number=document.createElement('span');number.className='chapter-number';number.textContent=String(index+1).padStart(2,'0');const title=document.createElement('span');title.className='chapter-title';title.textContent=chapter.title;const time=document.createElement('span');time.className='chapter-time';time.textContent=formatTime(chapter.start);button.append(number,title,time);button.addEventListener('click',()=>seekTo(chapter.start));nav.append(button);});
}
function selectEpisode(index,options={}){
 if(!Number.isInteger(index)||index<0||index>=episodes.length)return Promise.reject(new RangeError('Unknown episode index'));
 const shouldPlay=typeof options.play==='boolean'?options.play:(loadingSelection?resumeAfterLoad:!video.paused&&!video.ended),mode=track.track.mode==='showing'?'showing':'hidden',token=++selectionSerial,ep=episodes[index];
 loadingSelection=true;resumeAfterLoad=shouldPlay;video.pause();activeIndex=index;activeChapter=-1;document.querySelector('.media-error').hidden=true;
 const previousUrl=subtitleUrl;subtitleUrl=URL.createObjectURL(new Blob([ep.captions],{type:'text/vtt;charset=utf-8'}));track.src=subtitleUrl;track.track.mode=mode;if(previousUrl)URL.revokeObjectURL(previousUrl);
 video.poster=ep.poster;video.src=ep.media;video.setAttribute('aria-label',`Episode ${String(ep.number).padStart(2,'0')}: ${ep.title}`);
 document.getElementById('episode-number').textContent=`EPISODE ${String(ep.number).padStart(2,'0')}`;document.getElementById('episode-duration').textContent=ep.durationLabel;document.getElementById('episode-title').textContent=ep.title;document.getElementById('episode-summary').textContent=ep.summary;document.getElementById('voice-label').textContent=`${ep.voice.toUpperCase()} / ENGLISH`;
 for(const[id,key]of[['standalone-link','standalone'],['script-link','script'],['audit-link','audit'],['mp4-link','media'],['fallback-link','media'],['error-link','media']])document.getElementById(id).href=ep[key];
 queueButtons.forEach((button,i)=>button.setAttribute('aria-current',String(i===index)));prevButton.disabled=index===0;nextButton.disabled=index===episodes.length-1;drawChapters();updatePlayback();
 return new Promise(resolve=>{const ready=()=>{if(token!==selectionSerial){resolve(false);return;}loadingSelection=false;video.currentTime=0;updatePlayback();if(resumeAfterLoad)tryPlay();resolve(true);};video.addEventListener('loadedmetadata',ready,{once:true});video.load();});
}
queueButtons.forEach(button=>button.addEventListener('click',()=>selectEpisode(Number(button.dataset.index))));
prevButton.addEventListener('click',()=>{if(activeIndex>0)selectEpisode(activeIndex-1);});nextButton.addEventListener('click',()=>{if(activeIndex+1<episodes.length)selectEpisode(activeIndex+1);});
for(const event of ['loadedmetadata','durationchange','timeupdate','seeked','play','pause'])video.addEventListener(event,updatePlayback);
video.addEventListener('play',()=>{resumeAfterLoad=true;});video.addEventListener('pause',()=>{if(!loadingSelection)resumeAfterLoad=false;});
video.addEventListener('ended',()=>{updatePlayback();if(autoNext.checked&&activeIndex+1<episodes.length)selectEpisode(activeIndex+1,{play:true});});
video.addEventListener('error',()=>{loadingSelection=false;resumeAfterLoad=false;document.querySelector('.media-error').hidden=false;updatePlayback();});
window.addEventListener('pagehide',()=>{if(subtitleUrl)URL.revokeObjectURL(subtitleUrl);},{once:true});
window.MrBitsPlaylist={episodes,selectEpisode,getState:()=>({activeIndex,episodeNumber:episodes[activeIndex].number,paused:video.paused,time:video.currentTime||0,captionCount:track.track.cues?.length||0,chapterCount:episodes[activeIndex].chapters.length,autoNext:autoNext.checked,source:video.currentSrc,loading:loadingSelection})};
function linkedEpisode(){
 const match=/^#episode-([0-9]+)$/i.exec(location.hash);
 return match?episodes.findIndex(ep=>ep.number===Number(match[1])):-1;
}
window.MrBitsPlaylist.ready=selectEpisode(Math.max(0,linkedEpisode()),{play:false});
window.addEventListener('hashchange',()=>{const index=linkedEpisode();if(index>=0&&index!==activeIndex)selectEpisode(index,{play:false});});
</script></body></html>'''.replace("__EPISODES__", payload).replace("__QUEUE__", "\n".join(queue)).replace("__EPISODE_COUNT__", str(len(episodes))).replace("__TOTAL_DURATION__", clock(sum(episode["duration"] for episode in episodes))).replace("__FIRST_MEDIA__", html.escape(first["media"], quote=True)).replace("__FIRST_CHAPTER__", html.escape(first["chapters"][0]["title"])).replace("__FIRST_DURATION__", first["durationLabel"]).replace("__FIRST_SECONDS__", str(first["duration"])).replace("__FIRST_NUMBER__", f"{first['number']:02d}").replace("__FIRST_TITLE__", html.escape(first["title"])).replace("__FIRST_SUMMARY__", html.escape(first["summary"])).replace("__FIRST_STANDALONE__", html.escape(first["standalone"], quote=True)).replace("__FIRST_SCRIPT__", html.escape(first["script"], quote=True)).replace("__FIRST_AUDIT__", html.escape(first["audit"], quote=True))


def build_playlist(registry: Path | None = None) -> Path:
    """Return the published playlist path after checking completed deliveries."""
    episodes = _completed_episodes(registry or LAB / "config/series.json")
    document = _document(episodes)
    destination = LAB / "WATCH_PLAYLIST.html"
    if destination.exists() and destination.read_text(encoding="utf-8") != document:
        previous = destination.read_bytes()
        digest = hashlib.sha256(previous).hexdigest()[:12]
        archive = LAB / ("WATCH_PLAYLIST_ARCHIVE_" + digest + ".html")
        if not archive.exists():
            shutil.copy2(destination, archive)
    write_atomic(destination, document)
    return destination


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--registry", type=Path, default=LAB / "config/series.json")
    args = parser.parse_args()
    destination = build_playlist(args.registry)
    print(json.dumps({"playlist": str(destination), "ordered": True, "initial_autoplay": False, "auto_next_default": False}))


if __name__ == "__main__":
    main()
