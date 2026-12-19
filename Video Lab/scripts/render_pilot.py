"""Render deterministic pilot frames or a silent review MP4; no paid services."""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import time

LAB = Path(__file__).resolve().parents[1]
os.environ.setdefault("PLAYWRIGHT_BROWSERS_PATH", str(LAB / ".tools/playwright"))


def browser_kwargs():
    # Existing signed browsers are preferred; always use a fresh headless context.
    for channel, filename in (("msedge", r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"),
                              ("chrome", r"C:\Program Files\Google\Chrome\Application\chrome.exe")):
        if Path(filename).is_file():
            return {"channel": channel, "headless": True}
    return {"headless": True}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--frames", action="store_true", help="Export editorial keyframes")
    parser.add_argument("--render", action="store_true", help="Encode a silent MP4")
    parser.add_argument("--duration", type=float, default=12, help="Render duration; pilot maximum 60 seconds")
    parser.add_argument("--start", type=float, default=0)
    parser.add_argument("--fps", type=int, default=30)
    parser.add_argument("--width", type=int, default=1920)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--report", type=Path)
    parser.add_argument("--ffmpeg", type=Path, help="Use a particular local FFmpeg binary")
    parser.add_argument("--encoder", choices=("libx264", "h264_nvenc"), default="libx264")
    args = parser.parse_args()
    if not args.frames and not args.render:
        args.frames = True
    if args.fps not in (15, 24, 30, 60) or args.width < 640 or args.width > 3840 or args.width % 16:
        parser.error("Use fps 15/24/30/60 and a width divisible by 16 in 640..3840")
    if not 0 <= args.start < 60 or not 0 < args.duration <= 60 - args.start:
        parser.error("The requested interval must fit within 0..60 seconds")
    from playwright.sync_api import sync_playwright
    import imageio_ffmpeg

    started = time.perf_counter()
    report = {"kind": "silent_visual_pilot", "full_episode_complete": False,
              "created_utc": datetime.now(timezone.utc).isoformat(), "native_audio_generated": False,
              "viewport": [args.width, args.width * 9 // 16], "frames": [], "checks": {}}
    report["source_sha256"] = {str(path.relative_to(LAB)): hashlib.sha256(path.read_bytes()).hexdigest()
        for path in (Path(__file__), LAB / "preview/index.html", LAB / "preview/pilot.css", LAB / "preview/pilot.js")}
    output_root = LAB / "renders/pilot"
    output_root.mkdir(parents=True, exist_ok=True)
    height = args.width * 9 // 16
    errors = []
    with sync_playwright() as driver:
        browser = driver.chromium.launch(**browser_kwargs())
        context = browser.new_context(viewport={"width": args.width, "height": height + 100}, device_scale_factor=1)
        page = context.new_page()
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto((LAB / "preview/index.html").as_uri())
        page.evaluate("document.fonts.ready")
        page.wait_for_function("typeof window.renderAt === 'function'")
        stage = page.locator("#stage")
        state0 = page.evaluate("window.renderAt(23)")
        child = page.evaluate("window.renderAt(42)")
        restored = page.evaluate("window.renderAt(50)")
        report["checks"] = {
            "encoded_e2e4": state0["encodedMove"] == 2342,
            "binary_encoding": state0["bitString"] == "0000100100100110",
            "child_state_changed": child["boardSignature"] != state0["boardSignature"],
            "parent_restored": restored["boardSignature"] == state0["boardSignature"],
            "pawn_returned_e2": restored["movingPawnRow"] == 6,
            "deterministic_seek": page.evaluate("JSON.stringify(renderAt(28)) === JSON.stringify(renderAt(28))"),
            "in_transit_not_reported_restored": not page.evaluate("renderAt(46).parentRestored"),
        }
        if args.frames:
            for timestamp in (3, 14, 19, 28, 33, 38, 42, 47, 50, 56):
                page.evaluate("t => window.renderAt(t)", timestamp)
                path = output_root / f"frame-{timestamp:05.1f}.png"
                stage.screenshot(path=str(path), animations="disabled")
                report["frames"].append({"seconds": timestamp, "file": path.relative_to(LAB).as_posix(),
                    "sha256": hashlib.sha256(path.read_bytes()).hexdigest()})
        if args.render:
            output = (args.output or output_root / f"Mr_Bits_Ivory_Circuit_{args.duration:g}s_{args.fps}fps.mp4").resolve()
            if not output.is_relative_to(LAB):
                raise ValueError("Output must stay inside Video Lab")
            output.parent.mkdir(parents=True, exist_ok=True)
            ffmpeg = str(args.ffmpeg.resolve()) if args.ffmpeg else imageio_ffmpeg.get_ffmpeg_exe()
            encoding = ["-c:v", "h264_nvenc", "-preset", "p6", "-cq", "18", "-b:v", "0"] if args.encoder == "h264_nvenc" else ["-c:v", "libx264", "-crf", "17", "-preset", "medium"]
            command = [ffmpeg, "-hide_banner", "-loglevel", "error", "-y",
                       "-f", "image2pipe", "-vcodec", "png", "-framerate", str(args.fps), "-i", "-",
                       "-an", *encoding, "-pix_fmt", "yuv420p",
                       "-movflags", "+faststart", str(output)]
            frames = round(args.duration * args.fps)
            process = subprocess.Popen(command, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
            try:
                for frame in range(frames):
                    timestamp = args.start + frame / args.fps
                    page.evaluate("t => window.renderAt(t)", timestamp)
                    process.stdin.write(stage.screenshot(type="png", animations="disabled"))
                    if frame and frame % (args.fps * 10) == 0:
                        print(f"Rendered {frame}/{frames} frames", flush=True)
                process.stdin.close()
                stderr = process.stderr.read().decode("utf-8", errors="replace")
                if process.wait() != 0:
                    raise RuntimeError(stderr[-3000:])
            finally:
                if process.poll() is None:
                    process.kill(); process.wait()
            report["video"] = {"file": output.relative_to(LAB).as_posix(), "fps": args.fps,
                "duration_seconds": args.duration, "frame_count": frames, "bytes": output.stat().st_size,
                "sha256": hashlib.sha256(output.read_bytes()).hexdigest(), "audio": "none; visual study"}
            decoded_frames, decoded_seconds = imageio_ffmpeg.count_frames_and_secs(str(output))
            report["video"].update(encoder=args.encoder, decoded_frame_count=decoded_frames,
                                    decoded_duration_seconds=decoded_seconds)
            report["checks"]["encoded_frame_count"] = decoded_frames == frames
            report["checks"]["encoded_duration"] = abs(decoded_seconds - args.duration) <= 1 / args.fps + .001
        report["javascript_errors"] = errors
        browser.close()
    report["seconds"] = time.perf_counter() - started
    report["passed"] = not errors and all(report["checks"].values())
    report_path = (args.report or LAB / "reports/pilot_verification.json").resolve()
    if not report_path.is_relative_to(LAB):
        raise ValueError("Report output must stay inside Video Lab")
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"passed": report["passed"], "frames_exported": len(report["frames"]),
        "video": report.get("video"), "seconds": report["seconds"]}, indent=2))
    return 0 if report["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
