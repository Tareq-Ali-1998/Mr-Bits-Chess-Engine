"""Build frame-exact editorial timing and captions from complete cached audio.

No API requests. Narration stays at its generated speed and is never trimmed.
Visual cue starts use actual character timestamps, not word-count estimates.
"""
from __future__ import annotations

from copy import deepcopy
import argparse
import json
import math
from pathlib import Path
import re

from design_voice_auditions import save
from elevenlabs_check import LAB
from production_profile import load_profile

FPS = 30
OUT = LAB / "renders/episode01"
NARRATION = LAB / "audio/generated/episode01/F5-v1"


def timestamp(seconds: float, separator: str = ",") -> str:
    ms = round(seconds * 1000)
    return f"{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02}{separator}{ms%1000:03}"


def caption_blocks(text: str, alignment: dict, origin: float) -> list[dict]:
    starts = alignment["character_start_times_seconds"]
    ends = alignment["character_end_times_seconds"]
    words = list(re.finditer(r"\S+", text))
    groups, current = [], []
    for word in words:
        candidate = " ".join(w.group() for w in current + [word])
        if current and (len(candidate) > 68 or ends[word.end()-1] - starts[current[0].start()] > 4.8):
            groups.append(current)
            current = []
        current.append(word)
        if re.search(r"[.!?]$", word.group()) and len(" ".join(w.group() for w in current)) >= 25:
            groups.append(current)
            current = []
    if current:
        groups.append(current)
    result = []
    for group in groups:
        line = " ".join(w.group() for w in group)
        if len(line) > 42:
            split = min((m.start() for m in re.finditer(" ", line)), key=lambda n: abs(n-len(line)/2))
            line = line[:split] + "\n" + line[split+1:]
        result.append({"start": origin + starts[group[0].start()],
                       "end": origin + ends[group[-1].end()-1], "text": line})
    return result


def align_motion_to_speech(chapter: dict, text: str, alignment: dict) -> None:
    """Place authored animation landmarks at the words Bella actually says."""
    for beat in chapter["visual_beats"]:
        instructions = beat.pop("speech_landmarks", [])
        if not instructions:
            continue
        marks = []
        start = beat["offset"]
        for instruction in instructions:
            phrase = instruction["phrase"]
            times = []
            for match in re.finditer(re.escape(phrase), text):
                word_end = alignment["character_end_times_seconds"][match.end() - 1]
                fraction = (chapter["narration_lead_seconds"] + word_end - start) / beat["duration"]
                if 0 < fraction < 1:
                    times.append(fraction)
            if len(times) != 1:
                raise ValueError(f"{chapter['id']}: expected one in-beat speech anchor for {phrase!r}")
            actual, design = times[0], instruction["design"]
            if not 0 < design < 1 or (marks and (marks[-1]["actual"] >= actual or marks[-1]["design"] >= design)):
                raise ValueError(f"{chapter['id']}: out-of-order animation landmark for {phrase!r}")
            marks.append({"actual": actual, "design": design})
            if instruction.get("sync_effect"):
                if not beat.get("sound_effect"):
                    raise ValueError(f"{chapter['id']}: effect requested without a sound")
                beat["effect_progress"] = actual
        beat["motion_landmarks"] = marks


def main() -> None:
    global OUT, NARRATION
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--profile", type=Path)
    args = parser.parse_args()
    profile = load_profile(args.profile)
    OUT, NARRATION = profile["output_root"], profile["narration_root"]
    source = json.loads(profile["storyboard"].read_text(encoding="utf-8"))
    cues = {c["id"]: c for c in json.loads(profile["cues"].read_text(encoding="utf-8"))["chapters"]}
    voice = json.loads(profile["voice"].read_text(encoding="utf-8"))
    motion_cues = json.loads(profile["motion_cues"].read_text(encoding="utf-8"))["chapters"] if profile.get("motion_cues") else {}
    chapters, captions = [], []
    for chapter in source["chapters"]:
        record = json.loads((NARRATION / chapter["id"] / "request.json").read_text(encoding="utf-8"))
        if record.get("state") != "complete":
            raise ValueError(f"Chapter narration incomplete: {chapter['id']}")
        audio_seconds = record["checks"]["decoded_seconds"]
        alignment = json.loads((LAB / record["alignment_file"]).read_text(encoding="utf-8"))["alignment"]
        text = record["payload"]["text"]
        lead = profile["lead_seconds"]
        is_final_chapter = chapter["id"] == source["chapters"][-1]["id"]
        tail = max(float(chapter.get("pause_budget", 1)), profile["end_card_hold_seconds"]+.35 if is_final_chapter else .35)
        frames = math.ceil((lead + audio_seconds + tail)*FPS)
        item = deepcopy(chapter)
        item.update(duration=frames/FPS, frames=frames, narration_lead_seconds=lead,
            narration_duration=audio_seconds, narration_audio=record["audio_file"],
            narration_alignment=record["alignment_file"], narration_sha256=record["sha256"])
        timed = []
        for cue, beat in zip(cues[chapter["id"]]["beats"], item["visual_beats"], strict=True):
            if cue.get("trigger") == "after_narration":
                offset = lead + audio_seconds + cue.get("delay_seconds", .35)
            else:
                if text.count(cue["start_phrase"]) != 1:
                    raise ValueError("An exact unique narration anchor is required")
                char_index = text.index(cue["start_phrase"])
                offset = 0 if cue["beat_index"] == 0 else lead + alignment["character_start_times_seconds"][char_index]
            timed.append({**beat, **motion_cues.get(chapter["id"], {}).get(str(cue["beat_index"]), {}),
                          "offset": offset, "cue_phrase": cue["start_phrase"]})
        if not all(a["offset"] < b["offset"] for a,b in zip(timed,timed[1:])):
            raise ValueError("Visual anchors must follow narration order")
        item["visual_beats"] = timed
        chapters.append(item)
    # Additional quiet reflection beats can fill a shortfall; never speed up or
    # truncate narration when the naturally required duration exceeds the target.
    remaining = max(0, round(source["target_duration"]*FPS) - sum(c["frames"] for c in chapters)) if profile["pad_to_target"] else 0
    for index in range(remaining):
        chapters[index % len(chapters)]["frames"] += 1
    cursor = 0
    for item in chapters:
        item["start"] = cursor/FPS
        item["duration"] = item["frames"]/FPS
        item["narration_start"] = item["start"] + item["narration_lead_seconds"]
        item["tail_seconds"] = item["duration"] - item["narration_lead_seconds"] - item["narration_duration"]
        beats = item["visual_beats"]
        for i, beat in enumerate(beats):
            beat["duration"] = (beats[i+1]["offset"] if i+1 < len(beats) else item["duration"]) - beat["offset"]
            if beat["duration"] <= 0:
                raise ValueError("A visual beat has no time to be shown")
        record = json.loads((NARRATION/item["id"]/"request.json").read_text(encoding="utf-8"))
        alignment = json.loads((LAB/record["alignment_file"]).read_text(encoding="utf-8"))["alignment"]
        align_motion_to_speech(item, record["payload"]["text"], alignment)
        captions.extend(caption_blocks(record["payload"]["text"], alignment, item["narration_start"]))
        cursor += item["frames"]
    for a,b in zip(captions,captions[1:]):
        if a["end"] > b["start"]:
            a["end"] = b["start"]
    timeline = {"schema": "mrbits.video.timeline.v1", "title": source["title"], "fps": FPS,
        "duration_seconds": cursor/FPS, "total_frames": cursor, "voice_choice": voice["choice"],
        "audition_revision": voice.get("audition_revision"), "voice_name": voice["name"],
        "timing_basis": "Measured full chapter audio and actual character-aligned phrase cues. Speech is never cropped or time-stretched.",
        "chapters": chapters, "captions": captions,
        "checks": {"complete_chapters": len(chapters) == len(source["chapters"]) and len(chapters) > 0,
            "nonoverlapping_narration": all(a["narration_start"]+a["narration_duration"] < b["narration_start"] for a,b in zip(chapters,chapters[1:])),
            "minimum_tail_padding": all(c["tail_seconds"] >= .35 for c in chapters),
            "final_end_card_hold": chapters[-1]["visual_beats"][-1]["duration"] >= profile["end_card_hold_seconds"]}}
    if not all(timeline["checks"].values()):
        raise ValueError("Timeline did not satisfy audio boundary contracts")
    OUT.mkdir(parents=True, exist_ok=True)
    save(OUT/"timeline.json", timeline)
    stem = profile["output_stem"]
    srt, vtt = [], ["WEBVTT\n"]
    for number, cap in enumerate(captions,1):
        srt.append(f"{number}\n{timestamp(cap['start'])} --> {timestamp(cap['end'])}\n{cap['text']}\n")
        vtt.append(f"{timestamp(cap['start'],'.')} --> {timestamp(cap['end'],'.')}\n{cap['text']}\n")
    (OUT/(stem+".srt")).write_text("\n".join(srt), encoding="utf-8")
    (OUT/(stem+".vtt")).write_text("\n".join(vtt), encoding="utf-8")
    print(json.dumps({"duration_seconds": timeline["duration_seconds"], "frames": cursor,
        "chapters": len(chapters), "captions": len(captions), "checks": timeline["checks"]},indent=2))


if __name__ == "__main__":
    main()
