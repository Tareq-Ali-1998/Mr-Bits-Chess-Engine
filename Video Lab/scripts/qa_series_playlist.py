"""Check the published ordered playlist and local series library.

Uses a new isolated, muted Edge session. Run only after the verified
episodes and WATCH_PLAYLIST.html have been published. The opt-in transition
checks dispatch a synthetic ended event; they do not claim a full end-to-end
human viewing or listening review.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
import math
from pathlib import Path
import re
import time
import urllib.request
from urllib.parse import urlsplit

from production_profile import LAB, load_profile
from qa_episode_player import EdgeSession, find_browser, published_expectations, require


def file_target(url: str) -> Path:
    parsed = urlsplit(url)
    require(parsed.scheme == "file", "A published asset or navigation target is not a local file")
    target = Path(urllib.request.url2pathname(parsed.path)).resolve()
    require(target.is_relative_to(LAB) and target.is_file() and target.stat().st_size > 0,
            f"A published local file is missing or outside Video Lab: {target}")
    return target


def caption_texts(path: Path) -> list[str]:
    lines = path.read_text(encoding="utf-8-sig").splitlines()
    result = []
    for index, line in enumerate(lines):
        if "-->" not in line:
            continue
        text = []
        for following in lines[index + 1:]:
            if not following.strip():
                break
            text.append(following)
        result.append(re.sub(r"\s+", " ", " ".join(text)).strip())
    return result


def geometry(edge: EdgeSession, width: int) -> dict:
    state = edge.js("""(()=>{const rect=selector=>{const r=document.querySelector(selector)?.getBoundingClientRect();return r?{x:r.x,right:r.right,width:r.width}:null;};return {
      innerWidth,clientWidth:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,
      visualViewportWidth:visualViewport?.width,smallQuery:matchMedia('(max-width:580px)').matches,
      narrowQuery:matchMedia('(max-width:850px)').matches,main:rect('main'),video:rect('video'),queue:rect('.queue-panel')};})()""")
    require(state["innerWidth"] == width, "The browser is not using the requested CSS viewport")
    require(width - 25 <= state["clientWidth"] <= width and width - 25 <= state["visualViewportWidth"] <= width,
            "Layout and visual viewport widths do not match device emulation")
    require(state["scrollWidth"] <= width and state["smallQuery"] == (width <= 580)
            and state["narrowQuery"] == (width <= 850), "Responsive CSS or horizontal overflow check failed")
    for name in ("main", "video", "queue"):
        item = state[name]
        if item:
            require(item["x"] >= -.1 and item["right"] <= width + .1 and item["width"] > 0,
                    f"The visible {name} is clipped outside the CSS viewport")
    return state


def screenshot(edge: EdgeSession, path: Path, width: int, *, full_page: bool = False) -> dict:
    # Playwright's full_page screenshot can temporarily restore its remembered
    # desktop viewport after direct CDP mobile emulation. Stay in CDP end-to-end.
    edge.js("(async()=>{document.querySelectorAll('img').forEach(i=>i.loading='eager');await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));})()")
    time.sleep(.8)
    before = geometry(edge, width)
    metrics = edge.call("Page.getLayoutMetrics")
    content = metrics.get("cssContentSize", metrics["contentSize"])
    viewport = metrics.get("cssLayoutViewport", metrics["layoutViewport"])
    height = content["height"] if full_page else viewport["clientHeight"]
    capture = edge.call("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": full_page,
      "clip": {"x": 0, "y": 0, "width": width, "height": height, "scale": 1}})
    path.write_bytes(base64.b64decode(capture["data"]))
    after = geometry(edge, width)
    require(before == after, "Capturing the screenshot changed the measured responsive layout")
    return {"file": str(path.relative_to(LAB)), "before": before, "after": after, "captureHeight": height}


def expectations() -> list[dict]:
    entries = json.loads((LAB / "config/series.json").read_text(encoding="utf-8"))["episodes"]
    numbers = [int(entry["number"]) for entry in entries]
    require(numbers == list(range(1, len(entries) + 1)), "The series registry is out of order")
    result = []
    for entry in entries:
        profile = load_profile(LAB / entry["profile"])
        page = LAB / entry["watch_page"]
        report_path = LAB / "reports" / (profile["reports_prefix"] + "_delivery.json")
        if entry.get("pending_until_delivered") and (not page.exists() or not report_path.exists()):
            continue
        expected = published_expectations(profile, page)
        delivery = json.loads(report_path.read_text(encoding="utf-8"))
        media_hash = hashlib.sha256()
        with expected["video"].open("rb") as handle:
            for chunk in iter(lambda: handle.read(8 * 1024 * 1024), b""):
                media_hash.update(chunk)
        require(media_hash.hexdigest() == delivery["sha256"], "A completed episode MP4 differs from its existing delivery SHA-256")
        number = int(entry["number"])
        script_fallback = "story/EPISODE_01_V3_SCRIPT.html" if number == 1 else f"story/EPISODE_{number:02d}_SCRIPT.html"
        audit_fallback = "research/ENGINE_FACTS.html" if number == 1 else f"research/EPISODE_{number:02d}_ENGINE_AUDIT.html"
        expected.update({"number": number, "is_last": False, "prefix": profile["reports_prefix"], "title": entry["title"], "page": page.resolve(),
                         "poster": (profile["output_root"] / "final-checks/poster.png").resolve(),
                         "caption_texts": caption_texts(expected["video"].with_suffix(".vtt")),
                         "script": (LAB / entry.get("reader_script", profile.get("reader_script", script_fallback))).resolve(),
                         "audit": (LAB / entry.get("reader_audit", profile.get("reader_audit", audit_fallback))).resolve(),
                         "sha256": media_hash.hexdigest(), "delivery_sha256_match": True})
        require(expected["poster"].is_file(), "A completed episode poster is missing")
        require(len(expected["caption_texts"]) == expected["captions"], "Caption content count differs from delivery")
        result.append(expected)
    require(bool(result), "Publish an episode before checking the playlist")
    result[-1]["is_last"] = True
    return result


def playlist_state(edge: EdgeSession) -> dict:
    return edge.js("""(()=>{const v=document.querySelector('#playlist-video');return {
      app:MrBitsPlaylist.getState(),videoCount:document.querySelectorAll('video').length,
      source:v.currentSrc,poster:v.poster,duration:v.duration,width:v.videoWidth,height:v.videoHeight,
      paused:v.paused,autoplay:v.autoplay,hasAutoplay:v.hasAttribute('autoplay'),
      autoNext:document.querySelector('#auto-next').checked,captionMode:v.textTracks[0]?.mode,
      captions:[...(v.textTracks[0]?.cues||[])].map(c=>c.text.replace(/\\s+/g,' ').trim()),
      chapterCount:document.querySelectorAll('#chapter-list .chapter').length,
      chapters:[...document.querySelectorAll('#chapter-list .chapter')].map(b=>({start:Number(b.dataset.start),label:b.textContent})),
      title:document.querySelector('#episode-title').textContent,
      number:document.querySelector('#episode-number').textContent,
      episodeDuration:document.querySelector('#episode-duration').textContent,
      active:[...document.querySelectorAll('.episode-choice')].findIndex(b=>b.getAttribute('aria-current')&&!['false',''].includes(b.getAttribute('aria-current'))),
      previousDisabled:document.querySelector('#episode-prev').disabled,
      nextDisabled:document.querySelector('#episode-next').disabled,
      overflow:document.documentElement.scrollWidth>innerWidth,
      links:['standalone-link','script-link','audit-link','mp4-link'].map(id=>({id,href:document.getElementById(id).href})),
      mediaError:v.error?{code:v.error.code,message:v.error.message}:null};})()""")


def wait_episode(edge: EdgeSession, index: int, expected: dict) -> dict:
    deadline = time.monotonic() + 25
    while time.monotonic() < deadline:
        ready = edge.js("""(()=>{const v=document.querySelector('#playlist-video');return !!window.MrBitsPlaylist&&
          MrBitsPlaylist.getState().activeIndex===INDEX&&v.readyState>=2&&!v.seeking&&
          Number.isFinite(v.duration)&&v.textTracks[0]?.cues?.length===CUES;})()"""
                        .replace("INDEX", str(index)).replace("CUES", str(expected["captions"])))
        if ready:
            state = playlist_state(edge)
            if state["source"] == expected["video"].as_uri():
                return state
        time.sleep(.1)
    raise TimeoutError(f"Episode {index + 1} did not finish loading its verified media and captions")


def check_episode(state: dict, index: int, expected: dict, *, paused: bool | None) -> None:
    require(state["videoCount"] == 1, "The playlist must use exactly one video element")
    require(state["active"] == index and state["app"]["activeIndex"] == index, "The selected queue item is wrong")
    require(state["source"] == expected["video"].as_uri(), "The playlist selected the wrong completed cut")
    require(file_target(state["poster"]) == expected["poster"], "The selected episode has the wrong poster")
    require(math.isfinite(state["duration"]) and abs(state["duration"] - expected["duration"]) < .1, "The selected episode duration is wrong")
    require(state["width"] == expected["width"] and state["height"] == expected["height"], "Selected media dimensions are wrong")
    require(state["title"].strip() == expected["title"], "The selected title is wrong")
    require(state["chapterCount"] == len(expected["chapters"]), "The selected chapter count is wrong")
    require(state["captions"] == expected["caption_texts"], "The selected English caption text differs from the published WebVTT")
    require(state["captionMode"] in ("hidden", "showing"), "English captions did not load into a usable text track")
    require(not state["autoplay"] and not state["hasAutoplay"], "A video autoplay attribute was introduced")
    require(not state["overflow"] and not state["mediaError"], "Playlist overflow or media failure")
    if paused is not None:
        require(state["paused"] == paused, "Episode selection did not preserve playback intent")
    require(state["previousDisabled"] == (index == 0), "Previous button boundary is wrong")
    require(state["nextDisabled"] == expected["is_last"], "Next button boundary is wrong")
    required = {"standalone-link": expected["page"], "script-link": expected["script"],
                "audit-link": expected["audit"], "mp4-link": expected["video"]}
    for link in state["links"]:
        require(file_target(link["href"]) == required[link["id"]], f"Wrong selected-episode link: {link['id']}")
    require(all(abs(actual["start"] - wanted["start"]) < .1 for actual, wanted in zip(state["chapters"], expected["chapters"])),
            "A playlist chapter start does not match the measured episode timeline")


def action(edge: EdgeSession, expression: str, index: int, expected: dict, *, paused: bool) -> dict:
    edge.js(expression)
    state = wait_episode(edge, index, expected)
    check_episode(state, index, expected, paused=paused)
    return {key: state[key] for key in ("app", "source", "duration", "paused", "chapterCount", "active", "autoNext")}


def run_qa(browser: Path, episodes: list[dict], prefix: str) -> dict:
    last = len(episodes) - 1
    select_last = "document.querySelectorAll('.episode-choice')[%d].click()" % last
    report_root = LAB / "reports"
    playlist = LAB / "WATCH_PLAYLIST.html"
    hub = LAB / "WATCH_SERIES.html"
    require(playlist.is_file() and hub.is_file(), "Publish the completed playlist and series hub before running QA")
    errors, remote_requests, chapter_seeks, screenshots, captures, transitions = [], [], [], [], [], []
    with EdgeSession(browser) as edge:
        page = edge.context.pages[0]
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("request", lambda request: remote_requests.append(request.url) if urlsplit(request.url).scheme in ("http", "https") else None)
        edge.viewport(1500, 1120)
        edge.call("Page.navigate", {"url": playlist.as_uri()})
        initial = wait_episode(edge, 0, episodes[0])
        check_episode(initial, 0, episodes[0], paused=True)
        require(not initial["autoNext"], "Auto-next must be explicitly opt-in and unchecked initially")
        require(edge.js("document.querySelectorAll('.episode-choice').length") == len(episodes), "The queue differs from the series registry")
        queue = edge.js("[...document.querySelectorAll('.episode-choice')].map(b=>({index:Number(b.dataset.index),text:b.textContent}))")
        require([item["index"] for item in queue] == list(range(len(episodes))), "The playlist queue is not in episode order")
        image_urls = edge.js("[...document.querySelectorAll('img')].map(i=>i.src)")
        queue_images = {file_target(url) for url in image_urls}
        require({episode["poster"] for episode in episodes} <= queue_images, "A queue poster is missing")
        for name in ("desktop",):
            image = report_root / f"{prefix}_playlist_{name}.png"
            captures.append(screenshot(edge, image, 1500))
            screenshots.append(str(image.relative_to(LAB)))

        selections = []
        for index, expected in enumerate(episodes):
            selections.append(action(edge, f"document.querySelectorAll('.episode-choice')[{index}].click()", index, expected, paused=True))
            for chapter_index, chapter in enumerate(expected["chapters"]):
                seek = edge.js("""(async()=>{const b=document.querySelectorAll('#chapter-list .chapter')[INDEX],v=document.querySelector('#playlist-video');
                  b.click();for(let n=0;n<150;n++){await new Promise(r=>setTimeout(r,20));if(!v.seeking&&v.readyState>=2)break;}
                  return{actual:v.currentTime,paused:v.paused,active:[...document.querySelectorAll('#chapter-list .chapter')].findIndex(b=>b.getAttribute('aria-current')&&!['false',''].includes(b.getAttribute('aria-current')))};})()"""
                               .replace("INDEX", str(chapter_index)))
                require(abs(seek["actual"] - chapter["start"]) < .1 and seek["paused"], "A paused chapter selection failed or started playback")
                require(seek["active"] == chapter_index, "Current-chapter highlighting did not follow the seek")
                chapter_seeks.append({"episode": index + 1, "chapter": chapter_index + 1, "expected": chapter["start"], **seek})
        paused_previous = action(edge, "document.querySelector('#episode-prev').click()", last - 1, episodes[last - 1], paused=True)
        paused_next = action(edge, "document.querySelector('#episode-next').click()", last, episodes[last], paused=True)

        action(edge, "document.querySelectorAll('.episode-choice')[0].click()", 0, episodes[0], paused=True)
        edge.js("(async()=>{const v=document.querySelector('#playlist-video');v.muted=true;await v.play();return !v.paused;})()")
        playing_queue = action(edge, "document.querySelectorAll('.episode-choice')[1].click()", 1, episodes[1], paused=False)
        playing_next = action(edge, "document.querySelector('#episode-next').click()", 2, episodes[2], paused=False)
        playing_previous = action(edge, "document.querySelector('#episode-prev').click()", 1, episodes[1], paused=False)
        playing_chapter = edge.js("""(async()=>{const v=document.querySelector('#playlist-video'),b=document.querySelectorAll('#chapter-list .chapter')[1];b.click();
          await new Promise(r=>setTimeout(r,250));return{paused:v.paused,time:v.currentTime,expected:Number(b.dataset.start)};})()""")
        require(not playing_chapter["paused"] and playing_chapter["time"] >= playing_chapter["expected"], "A chapter jump stopped active playback")
        edge.js("document.querySelector('#playlist-video').pause()")
        action(edge, "document.querySelectorAll('.episode-choice')[0].click()", 0, episodes[0], paused=True)
        edge.js("document.querySelector('#auto-next').checked=false;document.querySelector('#playlist-video').dispatchEvent(new Event('ended'))")
        time.sleep(.3)
        no_auto = playlist_state(edge)
        require(no_auto["active"] == 0 and no_auto["paused"], "Unchecked auto-next changed the selected episode")
        transitions.append({"trigger": "synthetic ended event / unchecked", "activeIndex": no_auto["active"], "paused": no_auto["paused"]})
        edge.js("document.querySelector('#auto-next').checked=true;document.querySelector('#playlist-video').dispatchEvent(new Event('ended'))")
        auto = wait_episode(edge, 1, episodes[1])
        check_episode(auto, 1, episodes[1], paused=False)
        transitions.append({"trigger": "synthetic ended event / opted in", "activeIndex": auto["active"], "paused": auto["paused"]})
        edge.js("document.querySelector('#playlist-video').pause()")
        action(edge, select_last, last, episodes[last], paused=True)
        edge.js("document.querySelector('#playlist-video').dispatchEvent(new Event('ended'))")
        time.sleep(.25)
        final_end = playlist_state(edge)
        require(final_end["active"] == last and final_end["paused"], "The final episode unexpectedly wrapped or resumed")
        transitions.append({"trigger": "synthetic ended event / last episode", "activeIndex": final_end["active"], "paused": final_end["paused"]})
        # Exercise the newly published boundary with a real media-ended event.
        # Seek near the end of the previous MP4, play its tail and wait for the
        # next episode's own video, chapters and caption track to finish loading.
        action(edge, "document.querySelector('#episode-prev').click()", last - 1, episodes[last - 1], paused=True)
        edge.js("""(async()=>{const v=document.querySelector('#playlist-video');
          document.querySelector('#auto-next').checked=true; window.tailEnded=null;
          v.addEventListener('ended',e=>window.tailEnded=e.isTrusted,{once:true});
          v.currentTime=v.duration-.6;v.muted=true;await v.play();})()""")
        arrival = wait_episode(edge, last, episodes[last])
        check_episode(arrival, last, episodes[last], paused=False)
        require(edge.js("window.tailEnded") is True, "Playback did not reach a natural episode ending")
        transitions.append({"trigger": "native ended event / previous MP4 tail", "activeIndex": last,
                            "paused": arrival["paused"]})
        edge.js("document.querySelector('#playlist-video').pause()")
        latest_image = report_root / f"{prefix}_playlist_episode{episodes[last]['number']:02d}.png"
        captures.append(screenshot(edge, latest_image, 1500))
        screenshots.append(str(latest_image.relative_to(LAB)))

        edge.viewport(390, 844, mobile=True)
        edge.call("Page.reload")
        mobile_initial = wait_episode(edge, 0, episodes[0])
        check_episode(mobile_initial, 0, episodes[0], paused=True)
        require(not mobile_initial["autoNext"], "A fresh mobile page did not default to unchecked auto-next")
        action(edge, select_last, last, episodes[last], paused=True)
        mobile = edge.js("""(()=>({overflow:document.documentElement.scrollWidth>innerWidth,
          videoWidth:document.querySelector('#playlist-video').getBoundingClientRect().width,viewport:innerWidth,
          queueCount:document.querySelectorAll('.episode-choice').length,
          visibleChapters:[...document.querySelectorAll('#chapter-list .chapter')].filter(b=>b.getBoundingClientRect().width>0).length}))()""")
        require(not mobile["overflow"] and mobile["videoWidth"] <= mobile["viewport"] and mobile["queueCount"] == len(episodes)
                and mobile["visibleChapters"] == len(episodes[last]["chapters"]), "Mobile playlist overflow or missing controls")
        mobile_image = report_root / f"{prefix}_playlist_mobile.png"
        captures.append(screenshot(edge, mobile_image, 390, full_page=True))
        screenshots.append(str(mobile_image.relative_to(LAB)))

        hubs = []
        for width, height, is_mobile, name in ((1500, 1120, False, "desktop"), (390, 844, True, "mobile")):
            edge.viewport(width, height, mobile=is_mobile)
            edge.call("Page.navigate", {"url": hub.as_uri()})
            deadline = time.monotonic() + 10
            while time.monotonic() < deadline and edge.js("document.readyState") != "complete":
                time.sleep(.1)
            info = edge.js("""(()=>({overflow:document.documentElement.scrollWidth>innerWidth,
              cards:[...document.querySelectorAll('article.episode')].map(c=>({title:c.querySelector('h2').textContent,
                page:c.querySelector('h2 a').href,poster:c.querySelector('img')?.src,
                media:[...c.querySelectorAll('a')].filter(a=>a.href.endsWith('.mp4')).map(a=>a.href)})),
              playlist:[...document.querySelectorAll('a')].filter(a=>a.href.endsWith('WATCH_PLAYLIST.html')).map(a=>a.href),
              links:[...document.querySelectorAll('a[href]')].map(a=>a.href),images:[...document.querySelectorAll('img')].map(i=>i.src)}))()""")
            require(len(info["cards"]) == len(episodes) and not info["overflow"], "The series hub has missing cards or overflow")
            require(info["playlist"] and file_target(info["playlist"][0]) == playlist, "The series hub has no working playlist entry")
            for item, expected in zip(info["cards"], episodes):
                require(item["title"].strip() == expected["title"] and file_target(item["page"]) == expected["page"], "Series card order or episode page is wrong")
                require(file_target(item["poster"]) == expected["poster"], "A series card has the wrong poster")
                require(len(item["media"]) == 1 and file_target(item["media"][0]) == expected["video"], "A series card MP4 target is wrong")
            for url in info["links"] + info["images"]:
                file_target(url)
            destination = report_root / f"{prefix}_series_hub_{name}.png"
            captures.append(screenshot(edge, destination, width, full_page=True))
            screenshots.append(str(destination.relative_to(LAB)))
            hubs.append({"viewport": name, **info})
        direct_entry = episodes[last]["number"]
        edge.call("Page.navigate", {"url": playlist.as_uri() + f"#episode-{direct_entry:02d}"})
        linked = wait_episode(edge, last, episodes[last])
        check_episode(linked, last, episodes[last], paused=True)
        require(not linked["autoNext"], "Opening a linked episode enabled continuous play")
    require(not errors, "The playlist or hub raised a JavaScript error")
    require(not remote_requests, "The local playlist or hub requested a remote resource")
    return {"state": "pass", "browser": "isolated muted Microsoft Edge / normal local-file restrictions",
            "episodes": [{"number": item["number"], "title": item["title"], "duration": item["duration"],
                          "chapters": len(item["chapters"]), "captions": item["captions"],
                          "media": item["video"].relative_to(LAB).as_posix(),
                          "sha256": item["sha256"], "delivery_sha256_match": item["delivery_sha256_match"]} for item in episodes],
            "initial_paused": initial["paused"], "initial_auto_next": initial["autoNext"],
            "one_video_element": initial["videoCount"] == 1, "ordered_queue": queue,
            "direct_episode_link": {"episode": direct_entry, "paused": linked["paused"]},
            "episode_selections": selections, "all_paused_chapter_seeks": chapter_seeks,
            "paused_previous": paused_previous, "paused_next": paused_next,
            "playing_queue": playing_queue, "playing_previous": playing_previous, "playing_next": playing_next,
            "playing_chapter": playing_chapter, "ended_checks": transitions,
            "mobile": mobile, "series_hub": hubs, "page_errors": errors, "remote_requests": remote_requests,
            "screenshots": screenshots, "capture_layout_proofs": captures,
            "limits": "Muted browser checks include synthetic ended events and natural playback of the previous episode's tail into the latest episode."}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", type=Path)
    parser.add_argument("--prefix")
    args = parser.parse_args()
    episodes = expectations()
    if args.prefix is None:
        args.prefix = episodes[-1]["prefix"]
    require(bool(re.fullmatch(r"[A-Za-z0-9_-]+", args.prefix)), "Unsafe QA output prefix")
    output = LAB / "reports" / (args.prefix + "_playlist_qa.json")
    try:
        result = run_qa(find_browser(args.browser), episodes, args.prefix)
    except Exception as error:
        output.write_text(json.dumps({"state": "fail", "error": str(error)}, indent=2) + "\n", encoding="utf-8")
        raise
    output.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"state": result["state"], "episodes": len(result["episodes"]),
                      "paused_chapter_seeks": len(result["all_paused_chapter_seeks"]),
                      "screenshots": len(result["screenshots"]), "report": str(output)}, indent=2))


if __name__ == "__main__":
    main()
