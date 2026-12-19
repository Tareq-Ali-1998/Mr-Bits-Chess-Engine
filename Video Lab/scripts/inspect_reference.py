"""Probe and sample three short windows of the supplied reference, never its full timeline."""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import subprocess
import time

import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

LAB = Path(__file__).resolve().parents[1]
WORKSPACE = LAB.parent
SOURCE = WORKSPACE / "Claude Example Video - Sentinel-Core v2.0 - Video Tutorial v1.mp4"
WINDOWS = [("opening", 0.0, 120.0), ("early_middle", 1680.0, 120.0),
           ("late_middle", 3360.0, 120.0)]


def clock(seconds: float) -> str:
    value = int(seconds)
    return f"{value // 3600:02}:{value % 3600 // 60:02}:{value % 60:02}"


def font(size: int):
    for candidate in (Path("C:/Windows/Fonts/segoeui.ttf"), Path("C:/Windows/Fonts/arial.ttf")):
        if candidate.is_file():
            return ImageFont.truetype(str(candidate), size)
    return ImageFont.load_default(size=size)


def contact_sheet(images: list[tuple[Path, str]], destination: Path,
                  columns: int = 3, cell_width: int = 640) -> None:
    cell_height = cell_width * 9 // 16
    title_height = 30
    rows = (len(images) + columns - 1) // columns
    output = Image.new("RGB", (columns * cell_width, rows * (cell_height + title_height)), "#101622")
    draw = ImageDraw.Draw(output)
    for index, (path, label) in enumerate(images):
        x, y = index % columns * cell_width, index // columns * (cell_height + title_height)
        with Image.open(path) as source:
            output.paste(source.resize((cell_width, cell_height), Image.Resampling.LANCZOS), (x, y + title_height))
        draw.text((x + 10, y + 3), label, font=font(19), fill="#f2f5fc")
    output.save(destination)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=SOURCE)
    parser.add_argument("--no-proxies", action="store_true", help="Skip only proxy/audio encoding; still sample frames")
    args = parser.parse_args()
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    source = args.source.resolve()
    if not source.is_file():
        raise FileNotFoundError(source)
    report = {"source_name": source.name, "source_bytes": source.stat().st_size,
              "created_utc": datetime.now(timezone.utc).isoformat(),
              "full_video_watched_or_decoded": False, "commands": [], "windows": [],
              "detail_frames": [], "audio_measurements": {}}

    def run(arguments: list[str], timeout: int = 300):
        command = [ffmpeg, "-nostdin", "-hide_banner", *arguments]
        report["commands"].append(command)
        result = subprocess.run(command, capture_output=True, text=True, timeout=timeout)
        if result.returncode:
            raise RuntimeError(f"Reference extraction failed ({result.returncode}): {result.stderr[-3000:]}")
        return result

    probe = run(["-i", str(source), "-f", "ffmetadata", "-"])
    duration = re.search(r"Duration: (\d+):(\d+):(\d+(?:\.\d+)?)", probe.stderr)
    if not duration:
        raise RuntimeError("Reference duration was unavailable")
    total = int(duration[1]) * 3600 + int(duration[2]) * 60 + float(duration[3])
    report.update(duration_seconds=total, probe_stderr=probe.stderr,
                  ffmetadata=probe.stdout, embedded_chapters="[CHAPTER]" in probe.stdout,
                  frame_sampling="Requested source timestamps; ffmpeg accurate input seeking, nearest decoded frame.")
    video = re.search(r"Video: ([^\n]+)", probe.stderr)
    audio = re.search(r"Audio: ([^\n]+)", probe.stderr)
    report["video_stream"] = video[1] if video else None
    report["audio_stream"] = audio[1] if audio else None

    root = LAB / "reference"
    for name in ("frames", "clips", "audio"):
        (root / name).mkdir(parents=True, exist_ok=True)
    began = time.perf_counter()
    for label, start, duration in WINDOWS:
        duration = min(duration, total - start)
        if duration <= 0:
            continue
        folder = root / "frames" / label
        folder.mkdir(parents=True, exist_ok=True)
        window = {"name": label, "start_seconds": start, "duration_seconds": duration,
                  "start": clock(start), "end": clock(start + duration), "frames": []}
        print(f"Sampling {label}: {window['start']}--{window['end']}", flush=True)
        frames = []
        for offset in range(0, int(duration), 10):
            timestamp = start + offset
            path = folder / f"frame_{int(timestamp):04d}.jpg"
            run(["-loglevel", "error", "-y", "-ss", str(timestamp), "-i", str(source),
                 "-frames:v", "1", "-vf", "scale=960:540", "-q:v", "2", str(path)])
            frames.append((path, clock(timestamp)))
            window["frames"].append({"requested_timestamp": timestamp, "file": str(path.relative_to(LAB))})
        sheet = root / "frames" / f"contact_{label}.jpg"
        contact_sheet(frames, sheet)
        window["contact_sheet"] = str(sheet.relative_to(LAB))

        # A denser 8-second sequence exposes progressive reveals and continuity.
        motion_start = start + (8 if start == 0 else 20)
        motion_frames = []
        motion = folder / "motion"
        motion.mkdir(exist_ok=True)
        for index in range(16):
            timestamp = motion_start + index * 0.5
            path = motion / f"frame_{index:02}.jpg"
            run(["-loglevel", "error", "-y", "-ss", str(timestamp), "-i", str(source),
                 "-frames:v", "1", "-vf", "scale=640:360", "-q:v", "2", str(path)])
            motion_frames.append((path, clock(timestamp) + f".{int(timestamp % 1 * 10)}"))
        filmstrip = root / "frames" / f"motion_{label}.jpg"
        contact_sheet(motion_frames, filmstrip, columns=4, cell_width=400)
        window["motion_sequence"] = {"start_seconds": motion_start, "span_seconds": 8,
                                     "sampling_step_seconds": 0.5, "filmstrip": str(filmstrip.relative_to(LAB))}
        detail_time = start + {"opening": 100, "early_middle": 40, "late_middle": 50}[label]
        detail = folder / f"detail_{int(detail_time):04d}.png"
        run(["-loglevel", "error", "-y", "-ss", str(detail_time), "-i", str(source),
             "-frames:v", "1", str(detail)])
        report["detail_frames"].append({"name": label, "requested_timestamp": detail_time,
                                         "file": str(detail.relative_to(LAB))})
        wav = root / "audio" / f"{label}_{int(start):04d}_120s.wav"
        if not args.no_proxies:
            clip = root / "clips" / f"{label}_{int(start):04d}_120s.mp4"
            run(["-loglevel", "error", "-y", "-ss", str(start), "-i", str(source), "-t", str(duration),
                 "-vf", "scale=960:540,fps=15", "-c:v", "libx264", "-preset", "veryfast", "-crf", "24",
                 "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", str(clip)])
            run(["-loglevel", "error", "-y", "-ss", str(start), "-i", str(source), "-t", str(duration),
                 "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", str(wav)])
            window.update(proxy_clip=str(clip.relative_to(LAB)), audio_extract=str(wav.relative_to(LAB)))
        if wav.is_file():
            measured = run(["-i", str(wav), "-af", "loudnorm=I=-16:LRA=11:TP=-1.5:print_format=json",
                            "-f", "null", "-"])
            values = re.findall(r'\{[^{}]+"input_i"[^{}]+\}', measured.stderr, re.S)
            report["audio_measurements"][wav.name] = {
                "exit_code": measured.returncode,
                "loudnorm_input": json.loads(values[-1]) if values else None,
                "listened": False, "transcribed": False}
        report["windows"].append(window)
        output = LAB / "reports/reference_probe.json"
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    report.update(extraction_seconds=time.perf_counter() - began,
                  sampled_window_seconds=sum(item["duration_seconds"] for item in report["windows"]))
    output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(f"Finished: {len(report['windows'])} sampled windows, {report['sampled_window_seconds']} of {total} seconds.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
