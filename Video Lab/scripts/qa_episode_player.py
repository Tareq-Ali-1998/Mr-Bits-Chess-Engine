"""Verify a published local episode player in an isolated, muted Edge session.

The production profile, completed delivery report, timeline and WebVTT determine
the expected media, chapter count, voice and cue count. No API requests or Windows
settings changes are made. Run only after the requested cut has been published.
"""
from __future__ import annotations

import argparse
import base64
import json
import math
import os
from pathlib import Path
import re
import time
import urllib.request
from urllib.parse import urlsplit
import uuid

from playwright.sync_api import sync_playwright

from production_profile import LAB, load_profile


def require(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def find_browser(explicit: Path | None) -> Path:
    candidates = [explicit] if explicit else [
        Path(os.environ.get("PROGRAMFILES(X86)", "C:/Program Files (x86)")) / "Microsoft/Edge/Application/msedge.exe",
        Path(os.environ.get("PROGRAMFILES", "C:/Program Files")) / "Microsoft/Edge/Application/msedge.exe",
    ]
    for candidate in candidates:
        if candidate and candidate.is_file():
            return candidate.resolve()
    raise FileNotFoundError("Microsoft Edge was not found; supply --browser with its local executable path")


class EdgeSession:
    """Own only a new headless browser process and its unique local profile."""

    def __init__(self, browser: Path):
        self.browser = browser
        self.profile = LAB / ".tools" / ("episode-player-qa-" + uuid.uuid4().hex[:10])
        self.driver = None
        self.context = None
        self.cdp = None

    def __enter__(self):
        self.profile.mkdir(parents=True)
        try:
            self.driver = sync_playwright().start()
            self.context = self.driver.chromium.launch_persistent_context(
                str(self.profile), executable_path=str(self.browser), headless=True,
                args=["--disable-background-networking", "--disable-component-update", "--disable-sync"])
            page = self.context.pages[0] if self.context.pages else self.context.new_page()
            self.cdp = self.context.new_cdp_session(page)
            self.call("Page.enable")
            return self
        except BaseException:
            self.close()
            raise

    def call(self, method: str, params: dict | None = None) -> dict:
        return self.cdp.send(method, params or {})

    def js(self, expression: str):
        result = self.call("Runtime.evaluate", {
            "expression": expression, "returnByValue": True, "awaitPromise": True,
        })
        if "exceptionDetails" in result:
            raise RuntimeError(result["exceptionDetails"])
        return result.get("result", {}).get("value")

    def viewport(self, width: int, height: int, *, mobile: bool = False) -> None:
        self.call("Emulation.setDeviceMetricsOverride", {
            "width": width, "height": height, "deviceScaleFactor": 1, "mobile": mobile,
        })

    def wait_player(self, expected_cues: int) -> None:
        deadline = time.monotonic() + 20
        while time.monotonic() < deadline:
            ready = self.js("""(()=>{const v=document.querySelector('video');
                return document.readyState==='complete' && v && v.readyState>=2 &&
                    v.textTracks[0]?.cues?.length===EXPECTED;})()""".replace("EXPECTED", str(expected_cues)))
            if ready:
                return
            time.sleep(.15)
        raise TimeoutError("The video and expected subtitle cues did not become ready")

    def screenshot(self, path: Path, *, full_page: bool = False) -> None:
        result = self.call("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": full_page})
        path.write_bytes(base64.b64decode(result["data"]))

    def close(self) -> None:
        if self.context:
            self.context.close()
            self.context = None
        if self.driver:
            self.driver.stop()
            self.driver = None

    def __exit__(self, *_):
        self.close()


def published_expectations(profile: dict, page: Path) -> dict:
    root = profile["output_root"]
    video = root / (profile["output_stem"] + ".mp4")
    vtt = video.with_suffix(".vtt")
    report = LAB / "reports" / (profile["reports_prefix"] + "_delivery.json")
    delivery = json.loads(report.read_text(encoding="utf-8"))
    require(delivery.get("state") == "complete", "The requested cut has no completed delivery report")
    require(page.is_file(), "The requested watch page has not been published")
    require(video.is_file() and video.stat().st_size == delivery["bytes"], "The completed MP4 is missing or its size changed")
    timeline = json.loads((root / "timeline.json").read_text(encoding="utf-8"))
    cue_count = sum(bool(re.match(r"^\s*(?:\d{2,}:)?\d{2}:\d{2}\.\d{3}\s+-->", line)) for line in vtt.read_text(encoding="utf-8-sig").splitlines())
    require(cue_count == delivery["caption_blocks"], "WebVTT cue count does not match delivery")
    require(len(timeline["chapters"]) == delivery["chapters"], "Timeline chapter count does not match delivery")
    return {
        "video": video, "duration": timeline["duration_seconds"],
        "width": delivery["width"], "height": delivery["height"],
        "voice": timeline.get("voice_choice", delivery.get("voice_choice", "")),
        "chapters": timeline["chapters"], "captions": cue_count,
        "navigation_selector": profile.get("player_navigation_selector", ".versions a"),
        "required_links": profile.get("player_required_links", ["WATCH_EPISODE_V1.html", "WATCH_EPISODE_V2.html", "WATCH_EPISODE_V3.html"]),
    }


def run_qa(browser: Path, page: Path, expected: dict, prefix: str) -> dict:
    report_root = LAB / "reports"
    report_root.mkdir(exist_ok=True)
    desktop = report_root / (prefix + "_watch_desktop.png")
    mobile = report_root / (prefix + "_watch_mobile.png")
    with EdgeSession(browser) as edge:
        edge.viewport(1500, 1120)
        edge.call("Page.navigate", {"url": page.as_uri()})
        edge.wait_player(expected["captions"])
        initial = edge.js("""(()=>{const v=document.querySelector('video');return {
          duration:v.duration,width:v.videoWidth,height:v.videoHeight,paused:v.paused,
          autoplay:v.autoplay,hasAutoplayAttribute:v.hasAttribute('autoplay'),
          captions:v.textTracks[0].cues.length,captionMode:v.textTracks[0].mode,
          chapterCount:document.querySelectorAll('.chapter').length,
          colorScheme:getComputedStyle(document.documentElement).colorScheme,
          voice:document.querySelector('.badge.voice')?.textContent,
          source:v.currentSrc,poster:v.poster,
          overflow:document.documentElement.scrollWidth>innerWidth,
          mediaError:!document.querySelector('.media-error').hidden};})()""")
        require(math.isfinite(initial["duration"]) and abs(initial["duration"] - expected["duration"]) < .1, "Wrong video duration")
        require(initial["width"] == expected["width"] and initial["height"] == expected["height"], "Wrong video dimensions")
        require(initial["source"] == expected["video"].as_uri(), "The page points to a different cut's video")
        require(initial["paused"] and not initial["autoplay"] and not initial["hasAutoplayAttribute"], "The page starts playback automatically")
        require(initial["captions"] == expected["captions"] and initial["chapterCount"] == len(expected["chapters"]), "Wrong captions or chapter count")
        require(initial["colorScheme"] == "dark", "The current player has the wrong theme")
        require(str(expected["voice"]).casefold() in str(initial["voice"]).casefold(), "The current player has the wrong voice label")
        require(not initial["overflow"] and not initial["mediaError"], "Desktop overflow or media error")
        edge.screenshot(desktop)

        versions = edge.js("""[...document.querySelectorAll(SELECTOR)].map(a=>({
            href:a.href,label:a.textContent,current:a.getAttribute('aria-current')}))""".replace("SELECTOR", json.dumps(expected["navigation_selector"])))
        require(len(versions) >= len(expected["required_links"]), "Episode navigation is missing")
        names = set()
        for version in versions:
            parsed = urlsplit(version["href"])
            require(parsed.scheme == "file", "A preserved version link is not local")
            target = Path(urllib.request.url2pathname(parsed.path)).resolve()
            require(target.is_relative_to(LAB) and target.is_file() and target.stat().st_size > 0, "A preserved version page is missing")
            names.add(target.name)
        require(set(expected["required_links"]) <= names, "A required episode or preserved version link is missing")

        seeks = []
        for index, chapter in enumerate(expected["chapters"]):
            check = edge.js("""(async()=>{const i=INDEX,buttons=[...document.querySelectorAll('.chapter')],
              button=buttons[i],v=document.querySelector('video');button.click();
              for(let n=0;n<100;n++){await new Promise(r=>setTimeout(r,30));if(!v.seeking&&v.readyState>=2)break;}
              return {chapter:i+1,expected:Number(button.dataset.start),actual:v.currentTime,
                paused:v.paused,active:buttons.findIndex(b=>b.getAttribute('aria-current')==='true')};})()""".replace("INDEX", str(index)))
            require(abs(check["expected"] - chapter["start"]) < .1, "Chapter button does not match measured timeline")
            require(abs(check["actual"] - chapter["start"]) < .1 and check["paused"] and check["active"] == index, "A chapter jump failed or started paused playback")
            seeks.append(check)
        playing = edge.js("""(async()=>{const v=document.querySelector('video'),b=[...document.querySelectorAll('.chapter')];
            v.muted=true;b[Math.min(1,b.length-1)].click();await v.play();
            await new Promise(r=>setTimeout(r,150));b[Math.min(5,b.length-1)].click();
            await new Promise(r=>setTimeout(r,250));const result=!v.paused;v.pause();return result;})()""")
        require(playing, "A chapter jump stopped playing playback")

        edge.viewport(390, 844, mobile=True)
        edge.call("Page.reload")
        edge.wait_player(expected["captions"])
        small = edge.js("""(()=>{const v=document.querySelector('video');return {
            overflow:document.documentElement.scrollWidth>innerWidth,
            visibleButtons:[...document.querySelectorAll('.chapter')].filter(b=>b.getBoundingClientRect().width>0).length,
            videoWidth:v.getBoundingClientRect().width,viewport:innerWidth,paused:v.paused,
            captions:v.textTracks[0].cues.length};})()""")
        require(not small["overflow"] and small["visibleButtons"] == len(expected["chapters"]) and small["paused"], "Mobile layout or autoplay check failed")
        edge.screenshot(mobile, full_page=True)
        return {
            "state": "pass", "browser": "isolated Microsoft Edge with normal local-file restrictions",
            "watch_page": str(page.relative_to(LAB)), "initial": initial,
            "preserved_versions": versions, "all_chapter_seeks": seeks,
            "playing_state_preserved_after_jump": playing, "mobile": small,
            "screenshots": [str(desktop.relative_to(LAB)), str(mobile.relative_to(LAB))],
            "review_note": "Muted playback and UI checks; no full human listening/viewing claim.",
        }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--profile", type=Path, default=LAB / "config/episode_v3.json")
    parser.add_argument("--page", type=Path, default=LAB / "WATCH_EPISODE.html")
    parser.add_argument("--browser", type=Path, help="Local Edge executable, if not installed in its standard Windows location")
    args = parser.parse_args()
    profile = load_profile(args.profile)
    prefix = str(profile["reports_prefix"])
    require(bool(re.fullmatch(r"[A-Za-z0-9_-]+", prefix)), "Unsafe report prefix")
    page = args.page.resolve()
    require(page.is_relative_to(LAB), "Watch page must remain inside Video Lab")
    expected = published_expectations(profile, page)
    result = run_qa(find_browser(args.browser), page, expected, prefix)
    destination = LAB / "reports" / (prefix + "_watch_ui_qa.json")
    destination.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"state": result["state"], "duration": result["initial"]["duration"],
        "chapters": len(result["all_chapter_seeks"]), "captions": result["initial"]["captions"],
        "report": str(destination)}, indent=2))


if __name__ == "__main__":
    main()
