"""Check cached previews and report approximate pitch without assigning gender.

No API requests. Pitch is a signal diagnostic, not a listening review, gender
classifier, accent test, or a reason to relabel an audition automatically.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import subprocess

import imageio_ffmpeg
import numpy as np

LAB = Path(__file__).resolve().parents[1]


def inspect(record: dict, all_variations: bool = False) -> list[dict]:
    findings = []
    for index, preview in enumerate(record["previews"]):
        if index and not all_variations:
            break
        path = (LAB / preview["file"]).resolve()
        if not path.is_relative_to(LAB):
            raise ValueError("Preview must stay inside Video Lab")
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        if digest != preview["sha256"]:
            raise ValueError(f"Checksum mismatch: {path.name}")
        result = subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-i", str(path),
            "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True, timeout=30)
        if result.stderr.strip():
            raise ValueError(f"Decoder reported an error for {path.name}")
        samples = np.frombuffer(result.stdout, dtype="<f4")
        if len(samples) < 1024:
            raise ValueError("Preview is too short to inspect")
        frames = np.lib.stride_tricks.sliding_window_view(samples, 1024)[::320].copy().astype(np.float64)
        energy = np.sqrt(np.mean(frames ** 2, axis=1))
        frames = frames[energy > max(.008, .15 * np.quantile(energy, .95))]
        frames -= frames.mean(axis=1, keepdims=True)
        correlation = np.fft.irfft(np.abs(np.fft.rfft(frames, n=2048, axis=1)) ** 2, n=2048, axis=1)[:, :401]
        powers = np.concatenate([np.zeros((len(frames), 1)), np.cumsum(frames ** 2, axis=1)], axis=1)
        lags = np.arange(1, 401)
        difference = np.maximum(0, powers[:, 1024-lags] + powers[:, 1024, None] - powers[:, lags] - 2*correlation[:, 1:])
        normalized = difference * lags / np.maximum(np.cumsum(difference, axis=1), 1e-12)
        frequencies = []
        for row in normalized:
            minima = np.flatnonzero((row[31:398] < row[30:397]) & (row[31:398] <= row[32:399]) & (row[31:398] < .15)) + 31
            if len(minima):
                frequencies.append(16000 / (int(minima[0]) + 1))
        findings.append({"choice": record["design"]["id"], "variation": index + 1,
            "file": preview["file"], "decode": "pass", "checksum": "pass",
            "decoded_seconds": round(len(samples)/16000, 3), "analyzed_periodic_frames": len(frequencies),
            "approx_median_f0_hz": round(float(np.median(frequencies)), 1) if frequencies else None,
            "approx_q25_f0_hz": round(float(np.quantile(frequencies, .25)), 1) if frequencies else None,
            "approx_q75_f0_hz": round(float(np.quantile(frequencies, .75)), 1) if frequencies else None})
    return findings


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="A combined manifest or one cached request ledger")
    parser.add_argument("--all-variations", action="store_true")
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    source = json.loads(args.source.read_text(encoding="utf-8"))
    records = source.get("designs", [source])
    rows = [row for record in records for row in inspect(record, args.all_variations)]
    report = {"note": "Signal diagnostic only. Pitch does not establish perceived gender or accent. This script cannot listen to a voice.", "previews_checked": len(rows), "rows": rows}
    content = json.dumps(report, indent=2) + "\n"
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(content, encoding="utf-8")
    print(content)


if __name__ == "__main__":
    main()
