r"""Capture the measured episode deterministically; no network or paid services.

Each completed chapter has a content-addressed report. A changed timeline,
visual source, renderer or encoding setting invalidates that cache. Interrupted
chapters are rendered again; valid chapters are reused. The silent assembly is
made only after every chapter passes its cache and decoded-frame checks.

Examples (from the workspace root):
  & ".\Video Lab\.venv\Scripts\python.exe" "Video Lab/scripts/render_episode.py" --frames
  & ".\Video Lab\.venv\Scripts\python.exe" "Video Lab/scripts/render_episode.py" --benchmark-seconds 2
  & ".\Video Lab\.venv\Scripts\python.exe" "Video Lab/scripts/render_episode.py" --render --workers 3
"""
from __future__ import annotations

import argparse
import base64
from concurrent.futures import ThreadPoolExecutor, as_completed
from contextlib import contextmanager
from datetime import datetime, timezone
import hashlib
import json
import math
import os
from pathlib import Path
import subprocess
import threading
import time
import uuid


LAB = Path(__file__).resolve().parents[1]
DEFAULT_ROOT = LAB / "renders/episode01"
os.environ.setdefault("PLAYWRIGHT_BROWSERS_PATH", str(LAB / ".tools/playwright"))


def now_utc() -> str:
    return datetime.now(timezone.utc).isoformat()


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def fingerprint(value: object) -> str:
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()).hexdigest()


def inside_lab(path: Path) -> Path:
    resolved = path.resolve()
    if not resolved.is_relative_to(LAB):
        raise ValueError(f"Output must stay inside Video Lab: {path.name}")
    return resolved


def write_json(path: Path, value: object) -> None:
    path = inside_lab(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + f".{uuid.uuid4().hex}.tmp")
    temporary.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    os.replace(temporary, path)


def read_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def process_alive(pid: int) -> bool:
    if pid <= 0:
        return False
    if os.name == "nt":
        # os.kill(pid, 0) is deliberately avoided on Windows. Query only.
        import ctypes
        from ctypes import wintypes
        kernel = ctypes.WinDLL("kernel32", use_last_error=True)
        kernel.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
        kernel.OpenProcess.restype = wintypes.HANDLE
        kernel.WaitForSingleObject.argtypes = [wintypes.HANDLE, wintypes.DWORD]
        kernel.WaitForSingleObject.restype = wintypes.DWORD
        kernel.CloseHandle.argtypes = [wintypes.HANDLE]
        handle = kernel.OpenProcess(0x00100000, False, pid)  # SYNCHRONIZE, no mutation rights.
        if not handle:
            return ctypes.get_last_error() == 5  # Access denied means conservatively alive.
        try:
            return kernel.WaitForSingleObject(handle, 0) == 258  # WAIT_TIMEOUT.
        finally:
            kernel.CloseHandle(handle)
    try:
        os.kill(pid, 0)
        return True
    except ProcessLookupError:
        return False
    except PermissionError:
        return True


@contextmanager
def chapter_lock(path: Path, identity: str):
    path = inside_lab(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    owner = {"pid": os.getpid(), "created_utc": now_utc(), "fingerprint": identity}
    try:
        descriptor = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
    except FileExistsError:
        previous = read_json(path)
        if process_alive(int(previous.get("pid", 0))):
            raise RuntimeError(f"Another render owns {path.name} (PID {previous.get('pid')}).")
        path.unlink()  # A single verified-dead renderer's own lock, not a directory.
        descriptor = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
    with os.fdopen(descriptor, "w", encoding="utf-8") as handle:
        json.dump(owner, handle)
    try:
        yield
    finally:
        if path.is_file():
            try:
                if read_json(path).get("pid") == os.getpid():
                    path.unlink()
            except (OSError, ValueError):
                pass


class Progress:
    def __init__(self, path: Path, selected: list[str], total_frames: int):
        self.path = path
        self.started = time.perf_counter()
        self.last_print = self.started
        self.total_frames = total_frames
        self.lock = threading.Lock()
        self.stop = threading.Event()
        self.rows = {name: {"state": "queued", "frame": 0, "total": 0} for name in selected}

    def update(self, name: str, frame: int, total: int, state: str = "rendering", force: bool = False) -> None:
        with self.lock:
            self.rows[name] = {"state": state, "frame": frame, "total": total}
            timestamp = time.perf_counter()
            if not force and timestamp - self.last_print < 5:
                return
            self.last_print = timestamp
            finished_frames = sum(row["frame"] for row in self.rows.values())
            elapsed = timestamp - self.started
            active = ", ".join(f"{key}: {row['frame']}/{row['total']}" for key, row in self.rows.items() if row["state"] == "rendering")
            print(f"[{elapsed:.0f}s] {finished_frames:,}/{self.total_frames:,} frames" + (f" | {active}" if active else ""), flush=True)
            write_json(self.path, {"state": "stopping" if self.stop.is_set() else "rendering", "updated_utc": now_utc(),
                "pid": os.getpid(), "elapsed_seconds": round(elapsed, 2), "frames_finished_or_reused": finished_frames,
                "total_selected_frames": self.total_frames, "chapters": self.rows})


def browser_kwargs() -> dict:
    for channel, filename in (("msedge", r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"),
                              ("chrome", r"C:\Program Files\Google\Chrome\Application\chrome.exe")):
        if Path(filename).is_file():
            return {"channel": channel, "headless": True}
    return {"headless": True}


@contextmanager
def scene_page(timeline: dict, settings: dict):
    from playwright.sync_api import sync_playwright
    errors = []
    with sync_playwright() as driver:
        browser = driver.chromium.launch(**browser_kwargs(), timeout=45000)
        try:
            context = browser.new_context(viewport={"width": settings["width"], "height": settings["height"]}, device_scale_factor=1)
            context.add_init_script("window.__CAPTURE_MODE__ = true;")
            page = context.new_page()
            page.set_default_timeout(30000)
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(Path(settings["scene_file"]).as_uri(), wait_until="load", timeout=45000)
            page.evaluate("document.fonts.ready")
            page.wait_for_function("typeof window.renderAt === 'function' && typeof window.setEpisodeData === 'function'")
            page.evaluate("data => window.setEpisodeData(data)", timeline)
            page.evaluate("""dimensions => {
                const stage = document.querySelector('#stage');
                if (!stage) throw new Error('Episode stage #stage is missing');
                for (let parent = stage.parentElement; parent; parent = parent.parentElement) {
                    parent.style.transform = 'none'; parent.style.filter = 'none';
                }
                document.documentElement.style.margin = '0';
                document.body.style.margin = '0'; document.body.style.overflow = 'hidden';
                Object.assign(stage.style, {position:'fixed',left:'0',top:'0',
                    width:dimensions.width+'px',height:dimensions.height+'px',
                    margin:'0',maxWidth:'none',maxHeight:'none',display:'block',zIndex:'2147483647'});
                if (stage.viewBox && (stage.viewBox.baseVal.width !== 1920 || stage.viewBox.baseVal.height !== 1080))
                    throw new Error('Episode stage must use the 1920 by 1080 design space');
            }""", settings)
            session = context.new_cdp_session(page)
            yield page, session, errors, browser.version
        finally:
            browser.close()


def seek(page, timestamp: float) -> dict:
    return page.evaluate("""t => {
        const state = window.renderAt(t);
        document.querySelector('#stage').getBoundingClientRect();
        return state || {};
    }""", timestamp)


def screenshot(session, settings: dict, capture: str | None = None) -> bytes:
    format_name = capture or settings["capture"]
    options = {"format": format_name, "fromSurface": True, "captureBeyondViewport": False,
        "optimizeForSpeed": True, "clip": {"x": 0, "y": 0, "width": settings["width"], "height": settings["height"], "scale": 1}}
    if format_name == "jpeg":
        options["quality"] = settings["jpeg_quality"]
    result = session.send("Page.captureScreenshot", options)
    return base64.b64decode(result["data"], validate=True)


def identity_for(chapter: dict, common: dict) -> str:
    return fingerprint({"chapter": chapter, "common": common})


def cached_chapter(chapter: dict, common: dict, root: Path) -> dict | None:
    report_path = root / "chapters" / f"{chapter['id']}.json"
    output = root / "chapters" / f"{chapter['id']}.mp4"
    try:
        report = read_json(report_path)
        if report.get("state") != "complete" or report.get("fingerprint") != identity_for(chapter, common):
            return None
        if not output.is_file() or report.get("sha256") != sha256_file(output):
            return None
        expected = round(chapter["duration"] * common["settings"]["fps"])
        if report.get("decoded_frame_count") != expected or report.get("frame_count") != expected:
            return None
        return report
    except (OSError, ValueError, TypeError):
        return None


def encoder_arguments(settings: dict) -> list[str]:
    if settings["encoder"] == "h264_nvenc":
        return ["-c:v", "h264_nvenc", "-preset", "p6", "-cq", "18", "-b:v", "0"]
    return ["-c:v", "libx264", "-crf", "17", "-preset", "medium"]


def render_chapter(chapter: dict, timeline: dict, common: dict, root: Path, progress: Progress,
                   benchmark_seconds: float = 0) -> dict:
    if progress.stop.is_set():
        raise InterruptedError(f"{chapter['id']}: not started because the render is stopping")
    settings = common["settings"]
    fps = settings["fps"]
    frames = round((benchmark_seconds or chapter["duration"]) * fps)
    identity = identity_for(chapter, common)
    name = chapter["id"]
    chapter_root = root / ("benchmark" if benchmark_seconds else "chapters")
    chapter_root.mkdir(parents=True, exist_ok=True)
    output = chapter_root / f"{name}.mp4"
    if not benchmark_seconds:
        cached = cached_chapter(chapter, common, root)
        if cached:
            progress.update(name, frames, frames, "reused", force=True)
            return {**cached, "reused": True}
    staging = chapter_root / f"{name}.rendering-{uuid.uuid4().hex}.mp4"
    log_path = chapter_root / f"{name}.ffmpeg.log"
    report_path = chapter_root / f"{name}.json"
    started = time.perf_counter()
    process = None
    current_frame = 0
    try:
        with chapter_lock(chapter_root / f"{name}.lock", identity):
            # The next renderer might have completed it while this process started.
            if not benchmark_seconds:
                cached = cached_chapter(chapter, common, root)
                if cached:
                    progress.update(name, frames, frames, "reused", force=True)
                    return {**cached, "reused": True}
            with scene_page(timeline, settings) as (page, session, errors, browser_version):
                first_state = seek(page, chapter["start"])
                if errors:
                    raise RuntimeError("Scene JavaScript error: " + "; ".join(errors))
                if first_state.get("chapterId") not in (None, name):
                    raise RuntimeError(f"Scene returned {first_state.get('chapterId')} at the start of {name}")
                if first_state.get("productionPlaceholder"):
                    raise RuntimeError(f"Scene {name} is unfinished; refusing to render a production placeholder")
                codec = "mjpeg" if settings["capture"] == "jpeg" else "png"
                command = [settings["ffmpeg"], "-hide_banner", "-loglevel", "error", "-y", "-threads", "2",
                    "-f", "image2pipe", "-vcodec", codec, "-framerate", str(fps), "-i", "-", "-an",
                    *encoder_arguments(settings), "-pix_fmt", "yuv420p", "-video_track_timescale", "90000",
                    "-movflags", "+faststart", str(staging)]
                with log_path.open("wb") as log:
                    process = subprocess.Popen(command, stdin=subprocess.PIPE, stderr=log, stdout=subprocess.DEVNULL)
                    try:
                        for frame in range(frames):
                            if progress.stop.is_set():
                                raise InterruptedError("Render interrupted; completed chapter caches remain reusable")
                            state = seek(page, chapter["start"] + frame / fps)
                            if state.get("productionPlaceholder"):
                                raise RuntimeError(f"Scene {name} contains an unfinished production placeholder")
                            if errors:
                                raise RuntimeError("Scene JavaScript error: " + "; ".join(errors))
                            process.stdin.write(screenshot(session, settings))
                            current_frame = frame + 1
                            progress.update(name, current_frame, frames)
                        process.stdin.close()
                        if process.wait(timeout=90) != 0:
                            raise RuntimeError("FFmpeg encoding failed")
                    finally:
                        if process.poll() is None:
                            process.kill()
                            process.wait()
                source_changed = any(sha256_file(LAB / relative) != digest for relative, digest in common["visual_sources"].items())
                if source_changed and not benchmark_seconds:
                    raise RuntimeError("Visual source changed during capture; rerender this chapter from the final source")
                import imageio_ffmpeg
                decoded_frames, decoded_seconds = imageio_ffmpeg.count_frames_and_secs(str(staging))
                if decoded_frames != frames or abs(decoded_seconds - frames/fps) > 1/fps + .003:
                    raise RuntimeError(f"Decoded output mismatch: {decoded_frames} frames, {decoded_seconds} seconds")
                report = {"state": "complete", "kind": "silent_chapter_benchmark" if benchmark_seconds else "silent_episode_chapter",
                    "chapter_id": name, "fingerprint": identity, "completed_utc": now_utc(), "settings": settings,
                    "file": output.relative_to(LAB).as_posix(), "sha256": sha256_file(staging), "bytes": staging.stat().st_size,
                    "frame_count": frames, "decoded_frame_count": decoded_frames, "decoded_duration_seconds": decoded_seconds,
                    "duration_seconds": frames/fps, "elapsed_seconds": round(time.perf_counter()-started, 3),
                    "capture_frames_per_second": round(frames/(time.perf_counter()-started), 3), "browser_version": browser_version,
                    "first_state": first_state, "last_state": state, "javascript_errors": errors, "audio": "none"}
                report["source_changed_during_capture"] = source_changed
                os.replace(staging, output)
                write_json(report_path, report)
                progress.update(name, frames, frames, "complete", force=True)
                return report
    except Exception as error:
        detail = str(error)
        if log_path.is_file():
            log_tail = log_path.read_text(encoding="utf-8", errors="replace")[-4000:].strip()
            if log_tail:
                detail += "\nFFmpeg: " + log_tail
        failure = {"state": "failed", "chapter_id": name, "fingerprint": identity, "updated_utc": now_utc(),
            "frame_reached": current_frame, "expected_frames": frames, "error_type": type(error).__name__, "error": detail}
        # Never destroy the report for a previous valid chapter if the new render fails.
        write_json(chapter_root / f"{name}.failure.json", failure)
        progress.update(name, current_frame, frames, "failed", force=True)
        raise RuntimeError(f"{name}: {detail}") from error
    finally:
        if process is not None and process.poll() is None:
            process.kill()
            process.wait()
        if staging.is_file():
            staging.unlink()  # Only this invocation's single temporary output.


def export_frames(chapters: list[dict], timeline: dict, common: dict, root: Path) -> dict:
    output_root = root / "keyframes"
    output_root.mkdir(parents=True, exist_ok=True)
    rows = []
    with scene_page(timeline, common["settings"]) as (page, session, errors, browser_version):
        for chapter in chapters:
            for index, fraction in enumerate((.18, .50, .82), 1):
                timestamp = chapter["start"] + chapter["duration"] * fraction
                state = seek(page, timestamp)
                output = output_root / f"{chapter['id']}-{index}.png"
                output.write_bytes(screenshot(session, common["settings"], "png"))
                rows.append({"chapter_id": chapter["id"], "timestamp": timestamp,
                    "file": output.relative_to(LAB).as_posix(), "sha256": sha256_file(output), "state": state})
        if errors:
            raise RuntimeError("Keyframe JavaScript errors: " + "; ".join(errors))
    report = {"state": "complete", "kind": "episode_editorial_keyframes", "created_utc": now_utc(),
        "browser_version": browser_version, "common": common, "frames": rows, "javascript_errors": errors}
    write_json(root / "keyframes.json", report)
    print(f"Exported {len(rows)} deterministic keyframes.", flush=True)
    return report


def concat_if_complete(timeline: dict, common: dict, root: Path) -> dict:
    reports = [cached_chapter(chapter, common, root) for chapter in timeline["chapters"]]
    missing = [chapter["id"] for chapter, report in zip(timeline["chapters"], reports) if not report]
    if missing:
        return {"state": "waiting_for_chapters", "missing_or_stale": missing}
    identity = fingerprint({"common": common, "chapter_sha256": [report["sha256"] for report in reports]})
    output = root / "Mr_Bits_Episode01_silent.mp4"
    report_path = root / "silent_assembly.json"
    if output.is_file() and report_path.is_file():
        previous = read_json(report_path)
        if previous.get("state") == "complete" and previous.get("fingerprint") == identity and previous.get("sha256") == sha256_file(output):
            return {**previous, "reused": True}
    # ffconcat single-quote escaping is separate from shell escaping; no shell is used.
    lines = ["ffconcat version 1.0"]
    for report in reports:
        pathname = (LAB / report["file"]).as_posix().replace("'", "'\\''")
        lines.append("file '" + pathname + "'")
    concat_list = root / "silent_chapters.ffconcat"
    concat_list.write_text("\n".join(lines) + "\n", encoding="utf-8")
    staging = root / f"silent-assembly-{uuid.uuid4().hex}.mp4"
    try:
        run = subprocess.run([common["settings"]["ffmpeg"], "-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0",
            "-i", str(concat_list), "-an", "-c:v", "copy", "-movflags", "+faststart", str(staging)],
            capture_output=True, text=True, timeout=300)
        if run.returncode:
            raise RuntimeError("Silent assembly failed: " + run.stderr[-4000:])
        import imageio_ffmpeg
        decoded_frames, decoded_seconds = imageio_ffmpeg.count_frames_and_secs(str(staging))
        expected = sum(report["frame_count"] for report in reports)
        if decoded_frames != expected or abs(decoded_seconds - expected/common["settings"]["fps"]) > .05:
            raise RuntimeError(f"Assembly frame/duration mismatch: {decoded_frames}, {decoded_seconds}")
        report = {"state": "complete", "kind": "silent_episode_assembly", "completed_utc": now_utc(), "fingerprint": identity,
            "file": output.relative_to(LAB).as_posix(), "sha256": sha256_file(staging), "bytes": staging.stat().st_size,
            "frame_count": expected, "decoded_frame_count": decoded_frames, "duration_seconds": decoded_seconds,
            "chapter_count": len(reports), "chapter_files": [item["file"] for item in reports], "settings": common["settings"],
            "audio": "none; root production pipeline adds narration/captions separately"}
        os.replace(staging, output)
        write_json(report_path, report)
        return report
    finally:
        if staging.is_file():
            staging.unlink()


def load_inputs(args) -> tuple[dict, list[dict], dict, Path]:
    timeline = read_json(args.timeline)
    chapters = timeline.get("chapters")
    if not isinstance(chapters, list) or not chapters:
        raise ValueError("Timeline must contain measured chapters")
    accumulated = 0
    names = set()
    for chapter in chapters:
        name = chapter["id"]
        if not isinstance(name, str) or not name or any(character not in "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-" for character in name) or name in names:
            raise ValueError("Chapter IDs must be unique safe file names")
        names.add(name)
        start, duration = float(chapter["start"]), float(chapter["duration"])
        if not math.isfinite(start) or not math.isfinite(duration) or duration <= 0:
            raise ValueError(f"Invalid timing for {name}")
        frame_count = round(duration * args.fps)
        if frame_count <= 0 or abs(duration*args.fps-frame_count) > .005:
            raise ValueError(f"Quantize {name}'s duration to whole frames at {args.fps} fps before rendering")
        if abs(start*args.fps-accumulated) > .005:
            raise ValueError(f"Timeline must be contiguous and frame-quantized; check {name}")
        accumulated += frame_count
    if abs(float(timeline["duration_seconds"])*args.fps-accumulated) > .005:
        raise ValueError("Timeline total duration does not equal its frame-quantized chapters")
    requested = set(args.chapter or [])
    if requested-names:
        raise ValueError("Unknown chapter IDs: " + ", ".join(sorted(requested-names)))
    selected = [chapter for chapter in chapters if not requested or chapter["id"] in requested]
    if args.benchmark_seconds:
        if len(selected) != 1 and args.chapter:
            raise ValueError("A benchmark accepts only one selected chapter")
        selected = selected[:1]
        if not 0 < args.benchmark_seconds <= selected[0]["duration"]:
            raise ValueError("Benchmark interval must fit inside the selected chapter")
        if round(args.benchmark_seconds*args.fps) < 1:
            raise ValueError("Benchmark interval must contain at least one video frame")
    encoder = args.encoder
    if args.ffmpeg:
        ffmpeg = args.ffmpeg.resolve()
    elif encoder == "h264_nvenc" and (LAB / ".tools/ffmpeg-nvenc.exe").is_file():
        ffmpeg = LAB / ".tools/ffmpeg-nvenc.exe"
    else:
        import imageio_ffmpeg
        ffmpeg = Path(imageio_ffmpeg.get_ffmpeg_exe())
    if not ffmpeg.is_file():
        raise ValueError("FFmpeg binary does not exist")
    scene_file = args.scene.resolve()
    if not scene_file.is_relative_to(LAB):
        raise ValueError("The scene HTML must stay inside Video Lab")
    if not scene_file.is_file():
        raise ValueError(f"The scene HTML is not ready: {scene_file.name}")
    settings = {"fps": args.fps, "width": args.width, "height": args.width*9//16, "encoder": encoder,
        "ffmpeg": str(ffmpeg), "ffmpeg_sha256": sha256_file(ffmpeg), "capture": args.capture, "jpeg_quality": 95,
        "capture_api": "CDP Page.captureScreenshot", "optimize_for_speed": True, "device_scale_factor": 1,
        "scene_file": str(scene_file)}
    # Each visual revision has its own source folder. Other revisions must not
    # invalidate this revision's cache or be swept into its source fingerprint.
    sources = [path for path in sorted(scene_file.parent.rglob("*")) if path.is_file()]
    visual_sources = {path.relative_to(LAB).as_posix(): sha256_file(path) for path in sources}
    common = {"timeline_sha256": fingerprint(timeline), "renderer_sha256": sha256_file(Path(__file__)),
        "visual_sources": visual_sources, "settings": settings}
    root = inside_lab(args.output_root)
    return timeline, selected, common, root


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--timeline", type=Path, default=DEFAULT_ROOT / "timeline.json")
    parser.add_argument("--scene", type=Path, default=LAB / "episode/index.html", help="Scene HTML; only files in this scene's folder are fingerprinted")
    parser.add_argument("--frames", action="store_true", help="Export three PNG keyframes per selected chapter")
    parser.add_argument("--render", action="store_true", help="Render or reuse selected full silent chapters")
    parser.add_argument("--benchmark-seconds", type=float, default=0, help="Capture a short separate benchmark; no chapter cache is replaced")
    parser.add_argument("--chapter", action="append", help="A timeline chapter ID; repeat to select several")
    parser.add_argument("--workers", type=int, default=3)
    parser.add_argument("--fps", type=int, default=30, choices=(15, 24, 30, 60))
    parser.add_argument("--width", type=int, default=1920)
    parser.add_argument("--encoder", choices=("h264_nvenc", "libx264"), default="h264_nvenc")
    parser.add_argument("--capture", choices=("jpeg", "png"), default="jpeg", help="JPEG95 is the production default; PNG allows comparative benchmarks")
    parser.add_argument("--ffmpeg", type=Path)
    parser.add_argument("--output-root", type=Path, default=DEFAULT_ROOT)
    args = parser.parse_args()
    if not 1 <= args.workers <= 8:
        parser.error("Use one to eight isolated capture workers; three is the production default")
    if args.width < 640 or args.width > 3840 or args.width % 16 or (args.width*9//16) % 2:
        parser.error("Width must give an even 16:9 frame and be divisible by 16 in 640..3840")
    if args.benchmark_seconds and args.render:
        parser.error("Benchmark mode is separate from the full render")
    if not args.frames and not args.render and not args.benchmark_seconds:
        args.frames = True
    timeline, selected, common, root = load_inputs(args)
    root.mkdir(parents=True, exist_ok=True)
    final_report = {"created_utc": now_utc(), "pid": os.getpid(), "common": common, "selected_chapters": [c["id"] for c in selected]}
    if args.frames:
        keyframes = export_frames(selected, timeline, common, root)
        final_report["keyframes_exported"] = len(keyframes["frames"])
    if args.render or args.benchmark_seconds:
        total_frames = sum(round((args.benchmark_seconds or c["duration"])*args.fps) for c in selected)
        progress = Progress(root / ("benchmark_status.json" if args.benchmark_seconds else "render_status.json"),
                            [c["id"] for c in selected], total_frames)
        completed = []
        failures = []
        print(f"{'Benchmarking' if args.benchmark_seconds else 'Rendering'} {len(selected)} chapter(s), {total_frames:,} frames, "
              f"{min(args.workers,len(selected))} isolated browser worker(s), {args.encoder}/{args.capture}.", flush=True)
        pool = ThreadPoolExecutor(max_workers=min(args.workers, len(selected)))
        try:
            tasks = {pool.submit(render_chapter, chapter, timeline, common, root, progress, args.benchmark_seconds): chapter for chapter in selected}
            for future in as_completed(tasks):
                try:
                    report = future.result()
                    completed.append(report)
                    print(f"{report['chapter_id']}: {'reused' if report.get('reused') else 'complete'}, "
                          f"{report['frame_count']:,} frames, {report.get('elapsed_seconds',0):.1f}s", flush=True)
                except Exception as error:
                    failures.append({"chapter_id": tasks[future]["id"], "error": str(error)})
                    print(f"FAILED {tasks[future]['id']}: {error}", flush=True)
                    progress.stop.set()
        except KeyboardInterrupt:
            progress.stop.set()
            print("Stopping captures; completed chapter caches remain reusable.", flush=True)
            raise
        finally:
            pool.shutdown(wait=True, cancel_futures=True)
        final_report.update(chapters=completed, failures=failures)
        if failures:
            final_report["state"] = "failed"
        elif args.benchmark_seconds:
            final_report["state"] = "benchmark_complete"
        else:
            final_report["assembly"] = concat_if_complete(timeline, common, root)
            final_report["state"] = "complete" if final_report["assembly"]["state"] == "complete" else "selected_chapters_complete"
        progress_state = {"state": final_report["state"], "updated_utc": now_utc(), "pid": os.getpid(),
            "elapsed_seconds": round(time.perf_counter()-progress.started, 2), "chapters": progress.rows,
            "failures": failures, "assembly": final_report.get("assembly")}
        write_json(progress.path, progress_state)
    else:
        final_report["state"] = "keyframes_complete"
    report_path = root / ("benchmark_manifest.json" if args.benchmark_seconds else "render_manifest.json")
    write_json(report_path, final_report)
    print(json.dumps({"state": final_report["state"], "report": report_path.relative_to(LAB).as_posix(),
        "assembly": final_report.get("assembly", {}).get("file")}, indent=2), flush=True)
    return 1 if final_report.get("failures") else 0


if __name__ == "__main__":
    raise SystemExit(main())
