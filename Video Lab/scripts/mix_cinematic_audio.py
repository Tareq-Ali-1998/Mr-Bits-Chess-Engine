"""Mix complete narration with generated v2 music and action-aligned effects.

No API requests. Narration is never trimmed or time-stretched. Only SFX leading
silence is trimmed. effect_offset means seconds within a beat; effect_progress
means a fraction of that beat's duration and is used when no explicit offset
is present. Only explicit sound_effect cues play; text reveals stay quiet.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import subprocess
import uuid

import imageio_ffmpeg
import numpy as np

from elevenlabs_check import LAB

RATE = 48000
CENTER_GAIN = math.sqrt(.5)
DEFAULT_OUT = LAB / "renders/episode01-v2"
ALIASES = {"whoosh": "transition", "move": "commit", "undo": "restore", "prune": "cutoff", "bits": "encode"}
LEVELS = {"commit": -15., "transition": -22., "encode": -20., "restore": -18., "cutoff": -19.}


def sha(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024*1024), b""):
            digest.update(block)
    return digest.hexdigest()


def save(path: Path, data: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + f".{uuid.uuid4().hex}.tmp")
    temporary.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    temporary.replace(path)


def rms(samples) -> float:
    return math.sqrt(float(np.mean(np.square(samples, dtype=np.float64)))) if samples.size else 0.


def run(command: list[str], timeout: int = 600) -> subprocess.CompletedProcess:
    result = subprocess.run(command, capture_output=True, timeout=timeout)
    if result.returncode:
        raise RuntimeError(result.stderr.decode("utf-8", errors="replace")[-4000:])
    return result


def decode(path: Path, ffmpeg: str, channels: int) -> np.ndarray:
    output = run([ffmpeg, "-v", "error", "-i", str(path), "-f", "f32le", "-ac", str(channels), "-ar", str(RATE), "-"])
    samples = np.frombuffer(output.stdout, dtype="<f4")
    if len(samples) == 0 or len(samples) % channels or not np.all(np.isfinite(samples)):
        raise ValueError(f"Invalid decoded samples in {path.name}")
    return samples.reshape(-1, channels) if channels > 1 else samples


def write_wave(path: Path, samples: np.ndarray, ffmpeg: str) -> None:
    channels = samples.shape[1] if samples.ndim == 2 else 1
    process = subprocess.Popen([ffmpeg, "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", str(channels),
        "-i", "pipe:0", "-c:a", "pcm_s24le", str(path)], stdin=subprocess.PIPE, stderr=subprocess.PIPE, stdout=subprocess.DEVNULL)
    try:
        for start in range(0, len(samples), RATE*5):
            process.stdin.write(samples[start:start+RATE*5].astype("<f4", copy=False).tobytes())
        process.stdin.close()
        errors = process.stderr.read().decode("utf-8", errors="replace")
        if process.wait(timeout=90):
            raise RuntimeError(errors[-4000:])
    finally:
        if process.poll() is None:
            process.kill(); process.wait()


def sound_plan(timeline: dict) -> list[dict]:
    cues = []
    for chapter in timeline["chapters"]:
        for beat_index, beat in enumerate(chapter["visual_beats"]):
            effects = beat.get("sound_effect")
            if not effects:
                continue
            if not isinstance(effects, list):
                effects = [effects]
            for effect in effects:
                item = {"asset": effect} if isinstance(effect, str) else dict(effect)
                asset = ALIASES.get(item.get("asset", item.get("id")), item.get("asset", item.get("id")))
                if asset not in LEVELS:
                    raise ValueError(f"Unknown sound effect {asset!r} in {chapter['id']}")
                explicit = item.get("effect_offset", item.get("offset_seconds", beat.get("effect_offset")))
                progress = item.get("effect_progress", beat.get("effect_progress"))
                if explicit is not None:
                    offset = float(explicit)
                elif progress is not None:
                    fraction = float(progress)
                    if not math.isfinite(fraction) or not 0 <= fraction <= 1:
                        raise ValueError("effect_progress must be in 0..1")
                    offset = fraction * float(beat["duration"])
                else:
                    offset = 0.
                if not math.isfinite(offset) or not 0 <= offset <= float(beat["duration"])+.001:
                    raise ValueError(f"Sound offset must stay within its beat: {chapter['id']}/{beat_index}")
                timestamp = float(chapter["start"]) + float(beat["offset"]) + offset
                gain = float(item.get("gain_db", 0.))
                pan = float(item.get("pan", 0.))
                if not math.isfinite(gain) or not -40 <= gain <= 12 or not math.isfinite(pan) or not -1 <= pan <= 1:
                    raise ValueError("Effect gain/pan is outside the supported range")
                if not 0 <= timestamp < float(timeline["duration_seconds"]):
                    raise ValueError("Sound cue falls outside the episode")
                cues.append({"chapter_id": chapter["id"], "beat_index": beat_index, "asset": asset,
                    "time_seconds": timestamp, "within_beat_seconds": offset,
                    "timing_basis": "effect_offset" if explicit is not None else "effect_progress" if progress is not None else "beat_start",
                    "gain_adjustment_db": gain, "pan": pan})
    cues.sort(key=lambda item: item["time_seconds"])
    return cues


def load_assets(path: Path) -> dict:
    manifest = json.loads(path.read_text(encoding="utf-8"))
    if manifest.get("state") != "complete":
        raise ValueError("Generated cinematic assets are not all complete; inspect the request ledgers")
    assets = {asset["id"]: asset for asset in manifest["assets"]}
    if not {"music", *LEVELS}.issubset(assets):
        raise ValueError("Music and all five requested effects must be present")
    for asset in assets.values():
        source = (LAB / asset["file"]).resolve()
        if not source.is_relative_to(LAB) or asset.get("state") != "complete" or sha(source) != asset["sha256"]:
            raise ValueError(f"Asset checksum/state mismatch: {asset['id']}")
    return assets


def trim_effect(samples: np.ndarray) -> tuple[np.ndarray, dict]:
    # One-millisecond RMS windows, requiring three consecutive audible windows.
    window = RATE//1000
    whole = len(samples)//window
    if whole < 4:
        raise ValueError("Sound effect is too short")
    powers = np.mean(samples[:whole*window].reshape(whole, window, 2).astype(np.float64)**2, axis=(1, 2))
    envelope = np.sqrt(powers)
    threshold = max(1e-4, float(np.max(envelope)) * 10**(-35/20))
    audible = envelope >= threshold
    sustained = np.flatnonzero(audible[:-2] & audible[1:-1] & audible[2:])
    if not len(sustained):
        raise ValueError("No stable audible onset found in generated sound effect")
    onset = int(sustained[0])*window
    trim = max(0, onset-round(.005*RATE))
    result = samples[trim:].copy()
    onset_after_trim = (onset-trim)/RATE
    if onset_after_trim > .05:
        raise ValueError("Aligned sound onset is more than 50 ms late")
    return result, {"original_samples": len(samples), "original_onset_seconds": onset/RATE,
        "leading_samples_trimmed": trim, "onset_after_trim_seconds": onset_after_trim,
        "onset_detection": "1 ms RMS; three consecutive windows above relative/absolute threshold",
        "note": "Objective onset estimate, not a human listening assessment of a transient's perceived impact."}


def loop_music(source: np.ndarray, length: int) -> tuple[np.ndarray, list[float]]:
    if len(source) < 10*RATE:
        raise ValueError("Generated music must contain at least ten seconds")
    fade = min(4*RATE, len(source)//5)
    step = len(source)-fade
    output = np.zeros((length, 2), dtype=np.float32)
    starts = []
    for index, start in enumerate(range(0, length, step)):
        end = min(length, start+len(source))
        part = source[:end-start].copy()
        if index:
            count = min(fade, len(part))
            part[:count] *= np.sin(np.linspace(0, math.pi/2, count, dtype=np.float32))[:, None]
        if start+len(source) < length:
            count = min(fade, len(part))
            part[-count:] *= np.cos(np.linspace(0, math.pi/2, count, dtype=np.float32))[:, None]
        output[start:end] += part
        starts.append(start/RATE)
    fade_in = min(2*RATE, length)
    fade_out = min(4*RATE, length)
    output[:fade_in] *= np.linspace(0, 1, fade_in, dtype=np.float32)[:, None]
    output[-fade_out:] *= np.linspace(1, 0, fade_out, dtype=np.float32)[:, None]
    return output, starts


def loudness_json(result: subprocess.CompletedProcess) -> dict:
    matches = re.findall(r"\{[^{}]+\}", result.stderr.decode("utf-8", errors="replace"))
    if not matches:
        raise ValueError("FFmpeg did not return loudness measurements")
    return json.loads(matches[-1])


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--timeline", type=Path, default=DEFAULT_OUT / "timeline.json")
    parser.add_argument("--output-root", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--assets-manifest", "--assetsmanifest", dest="assets_manifest", type=Path,
        default=LAB / "audio/generated/cinematic-v2/manifest.json")
    parser.add_argument("--plan-only", action="store_true", help="Write timed explicit effect cues without decoding/mixing assets")
    args = parser.parse_args()
    output = args.output_root.resolve()
    if not output.is_relative_to(LAB):
        raise ValueError("Audio outputs must stay inside Video Lab")
    output.mkdir(parents=True, exist_ok=True)
    timeline = json.loads(args.timeline.read_text(encoding="utf-8"))
    cues = sound_plan(timeline)
    save(output / "sound_cues.json", {"state": "planned", "events": cues, "no_automatic_text_pop_sounds": True})
    if args.plan_only:
        print(json.dumps({"state": "planned", "effects": len(cues), "file": str(output / "sound_cues.json")}, indent=2))
        return
    assets = load_assets(args.assets_manifest)
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    frames = round(float(timeline["duration_seconds"])*RATE)
    voice = np.zeros(frames, dtype=np.float32)
    duck = np.ones(frames, dtype=np.float32)
    intervals, chapter_stats = [], []
    for chapter in timeline["chapters"]:
        source = (LAB / chapter["narration_audio"]).resolve()
        if not source.is_relative_to(LAB):
            raise ValueError("Narration source must stay inside Video Lab")
        if chapter.get("narration_sha256") and sha(source) != chapter["narration_sha256"]:
            raise ValueError(f"Narration checksum mismatch: {chapter['id']}")
        samples = decode(source, ffmpeg, 1)
        start = round(float(chapter["narration_start"])*RATE)
        end = start+len(samples)
        if start < 0 or end > frames or any(start < previous_end and end > previous_start for previous_start, previous_end in intervals):
            raise ValueError(f"Narration exceeds the timeline or overlaps another clip: {chapter['id']}")
        tail = float(chapter["start"])+float(chapter["duration"])-end/RATE
        if tail < .35-1/RATE:
            raise ValueError(f"Full narration needs at least 0.35 seconds of chapter tail: {chapter['id']}")
        voice[start:end] = samples
        intervals.append((start, end))
        fade = round(.5*RATE)
        a, b = max(0, start-fade), min(frames, end+fade)
        envelope = np.full(b-a, .62, dtype=np.float32)
        if start > a:
            envelope[:start-a] = np.linspace(1, .62, start-a, dtype=np.float32)
        if b > end:
            envelope[-(b-end):] = np.linspace(.62, 1, b-end, dtype=np.float32)
        duck[a:b] = np.minimum(duck[a:b], envelope)
        chapter_stats.append({"chapter_id": chapter["id"], "start_sample": start, "source_samples": len(samples),
            "full_source_retained": True, "tail_seconds": tail, "rms": rms(samples), "peak": float(np.max(np.abs(samples)))})
        print(f"Full narration retained: {chapter['id']}", flush=True)
    speech_energy = sum(float(np.sum(voice[a:b].astype(np.float64)**2)) for a,b in intervals)
    voice_rms = math.sqrt(speech_energy / sum(b-a for a,b in intervals))
    voice_peak = float(np.max(np.abs(voice)))
    if voice_rms < 1e-6:
        raise ValueError("Narration is effectively silent")
    generated_music = decode(LAB / assets["music"]["file"], ffmpeg, 2)
    background, loop_starts = loop_music(generated_music, frames)
    background_rms = rms(background)
    if background_rms < 1e-8:
        raise ValueError("Generated music is effectively silent")
    # A little more presence in brief visual gaps; narration ducking and the
    # per-chapter ceiling below still keep the bed at least eight times softer.
    background *= (voice_rms*CENTER_GAIN/6)/background_rms
    background *= duck[:, None]
    ratios = [rms(background[a:b]) / max(stats["rms"]*CENTER_GAIN, 1e-10) for (a,b),stats in zip(intervals,chapter_stats)]
    correction = min(1., (.125*.95)/max(ratios))
    background *= correction
    music_ratios = []
    for (a,b),stats in zip(intervals,chapter_stats):
        ratio = rms(background[a:b]) / (stats["rms"]*CENTER_GAIN)
        if ratio > .125+1e-6:
            raise ValueError("Music exceeds one eighth of narration RMS")
        music_ratios.append({"chapter_id":stats["chapter_id"],"music_to_voice_rms_ratio":ratio,
            "music_below_voice_db":-20*math.log10(max(ratio,1e-12))})
    effect_audio, effect_info = {}, {}
    for asset_id in LEVELS:
        effect_audio[asset_id], effect_info[asset_id] = trim_effect(decode(LAB / assets[asset_id]["file"], ffmpeg, 2))
    mixed_cues = []
    for cue in cues:
        asset_id = cue["asset"]
        samples = effect_audio[asset_id]
        peak = float(np.max(np.abs(samples)))
        if peak < 1e-8:
            raise ValueError(f"Silent generated effect: {asset_id}")
        gain_db = LEVELS[asset_id]+cue["gain_adjustment_db"]
        gain = voice_peak*CENTER_GAIN*10**(gain_db/20)/peak
        start = round(cue["time_seconds"]*RATE)
        length = min(len(samples), frames-start)
        effect = samples[:length].copy()*gain
        pan = cue["pan"]
        effect[:,0] *= math.sqrt(1-pan)
        effect[:,1] *= math.sqrt(1+pan)
        if length < len(samples):
            fade = min(round(.02*RATE), length)
            effect[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)[:,None]
        background[start:start+length] += effect
        mixed_cues.append({**cue, "start_sample":start,"rendered_samples":length,
            "source_leading_samples_trimmed":effect_info[asset_id]["leading_samples_trimmed"],
            "estimated_audible_onset_seconds":start/RATE+effect_info[asset_id]["onset_after_trim_seconds"],
            "onset_alignment_error_seconds":effect_info[asset_id]["onset_after_trim_seconds"],
            "peak_db_below_voice_peak":-gain_db,"tail_shortened_at_video_end":length<len(samples)})
    save(output / "sound_cues.json", {"state":"mixed", "events":mixed_cues, "effect_source_onsets":effect_info,
        "no_automatic_text_pop_sounds":True,"narration_trimmed":False})
    print(f"Generated score prepared with {len(loop_starts)} crossfaded segments; {len(cues)} explicit action sounds.", flush=True)
    background += voice[:,None]*CENTER_GAIN
    raw = output / "cinematic_mix_pre_normalization.wav"
    write_wave(raw, background, ffmpeg)
    voice_stem = output / "episode01_narration_only.wav"
    write_wave(voice_stem, voice, ffmpeg)
    print("Measuring first-pass loudness...", flush=True)
    measured = loudness_json(run([ffmpeg,"-hide_banner","-i",str(raw),"-af",
        "loudnorm=I=-16:LRA=7:TP=-1.5:print_format=json","-f","null","-"]))
    filter_text = ("loudnorm=I=-16:LRA=7:TP=-1.5:linear=true:print_format=json"
        f":measured_I={measured['input_i']}:measured_LRA={measured['input_lra']}"
        f":measured_TP={measured['input_tp']}:measured_thresh={measured['input_thresh']}:offset={measured['target_offset']}")
    master = output / "episode01_audio_master.wav"
    print("Writing stereo 48 kHz / 24-bit normalized master...", flush=True)
    normalized = loudness_json(run([ffmpeg,"-hide_banner","-y","-i",str(raw),"-af",filter_text,
        "-ar",str(RATE),"-ac","2","-c:a","pcm_s24le",str(master)]))
    report = {"state":"complete","duration_seconds":frames/RATE,"sample_rate":RATE,"channels":2,"sample_format":"pcm_s24le",
        "voice_choice":timeline.get("voice_choice"),"narration_clips":chapter_stats,"narration_trimmed":False,
        "narration_time_stretched":False,"narration_overlap":False,"minimum_narration_tail_seconds":min(c['tail_seconds'] for c in chapter_stats),
        "generated_music_file":assets["music"]["file"],"music_loop_starts_seconds":loop_starts,
        "music_crossfade_seconds":min(4,len(generated_music)/RATE/5),"music_to_voice_measurements":music_ratios,
        "effects":mixed_cues,"effect_onset_estimate_within_50ms":all(e['onset_alignment_error_seconds']<=.05 for e in mixed_cues),
        "loudness_pass1":measured,"loudness_pass2":normalized,"master_file":master.relative_to(LAB).as_posix(),
        "master_sha256":sha(master),"assets_manifest_sha256":sha(args.assets_manifest),
        "note":"Generated score/effects are mixed from cached original files. Technical timing/loudness checks do not replace a human artistic listening review."}
    save(output / "cinematic_audio_mix.json", report)
    print(json.dumps({"state":"complete","master":report['master_file'],"seconds":report['duration_seconds'],
        "effects":len(cues),"output_lufs":normalized.get('output_i'),"output_true_peak":normalized.get('output_tp')},indent=2))


if __name__ == "__main__":
    main()
