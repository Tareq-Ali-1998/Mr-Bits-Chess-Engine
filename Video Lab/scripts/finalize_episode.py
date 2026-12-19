"""Mux the finished silent film, complete audio, captions and chapter markers.

No paid services. Refuses incomplete/stale render caches, checks full video
decoding and audio duration, then installs the final review artifact atomically.
"""
from __future__ import annotations

from datetime import datetime, timezone
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess

import imageio_ffmpeg

from design_voice_auditions import save
from elevenlabs_check import LAB
from production_profile import load_profile

ROOT = LAB / "renders/episode01"
STEM = "Mr_Bits_One_Board_Many_Futures_F5_1080p"


def sha(path: Path) -> str:
    digest=hashlib.sha256()
    with path.open("rb") as handle:
        for data in iter(lambda:handle.read(1024*1024),b""):
            digest.update(data)
    return digest.hexdigest()


def main() -> None:
    global ROOT, STEM
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--profile",type=Path)
    args=parser.parse_args()
    profile=load_profile(args.profile)
    ROOT,STEM=profile["output_root"],profile["output_stem"]
    timeline=json.loads((ROOT/"timeline.json").read_text(encoding="utf-8"))
    render=json.loads((ROOT/"render_manifest.json").read_text(encoding="utf-8"))
    silent=ROOT/"Mr_Bits_Episode01_silent.mp4"
    master=ROOT/"episode01_audio_master.wav"
    if not silent.is_file() or not master.is_file():
        raise ValueError("Complete silent film and audio master are required")
    # Validate renderer cache directly; do not rely on a filename or status label.
    import render_episode
    # Renderer validates its own cache during assembly. Independently compare
    # every source hash frozen for that completed assembly here as well.
    common=render.get("common",{})
    if not common or render.get("state") != "complete" or render.get("assembly",{}).get("state") != "complete":
        raise ValueError("Render manifest has no frozen input contract")
    if sha(silent) != render["assembly"]["sha256"]:
        raise ValueError("Silent assembly checksum mismatch")
    if common.get("renderer_sha256") != sha(Path(render_episode.__file__)):
        raise ValueError("Renderer changed after the completed render")
    for relative,digest in common.get("visual_sources",{}).items():
        if sha(LAB/relative)!=digest:
            raise ValueError("Visual source changed after render; finish rendering before muxing")
    if render_episode.fingerprint(timeline) != common.get("timeline_sha256"):
        raise ValueError("Timeline changed after render")
    metadata=[";FFMETADATA1", "title="+timeline["title"],
        "artist=Mr. Bits", "comment=Original C++ chess-engine engineering; ElevenLabs narration."]
    for chapter in timeline["chapters"]:
        title=chapter["title"].replace("\\","\\\\").replace("=","\\=").replace(";","\\;").replace("#","\\#")
        metadata.extend(["[CHAPTER]","TIMEBASE=1/1000",f"START={round(chapter['start']*1000)}",
            f"END={round((chapter['start']+chapter['duration'])*1000)}",f"title={title}"])
    meta=ROOT/"chapters.ffmetadata"
    meta.write_text("\n".join(metadata)+"\n",encoding="utf-8")
    output=ROOT/(STEM+".mp4")
    staging=ROOT/(STEM+".building.mp4")
    ffmpeg=imageio_ffmpeg.get_ffmpeg_exe()
    command=[ffmpeg,"-hide_banner","-loglevel","error","-y","-i",str(silent),"-i",str(master),
        "-f","ffmetadata","-i",str(meta),"-i",str(ROOT/(STEM+".srt")),
        "-map","0:v:0","-map","1:a:0","-map","3:s:0","-map_metadata","2","-map_chapters","2",
        "-c:v","copy","-c:a","aac","-b:a","256k","-c:s","mov_text",
        "-metadata:s:s:0","language=eng","-disposition:s:0","0","-movflags","+faststart",str(staging)]
    result=subprocess.run(command,capture_output=True,timeout=240)
    if result.returncode:
        raise RuntimeError(result.stderr.decode("utf-8",errors="replace")[-4000:])
    frame_count,duration=imageio_ffmpeg.count_frames_and_secs(str(staging))
    if frame_count!=timeline["total_frames"] or abs(duration-timeline["duration_seconds"])>.05:
        raise ValueError("Final file video decoding differs from the measured timeline")
    # Count decoded mono samples without retaining the whole audio in memory.
    process=subprocess.Popen([ffmpeg,"-v","error","-i",str(staging),"-map","0:a:0",
        "-f","f32le","-ac","1","-ar","48000","-"],stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    decoded_bytes=0
    for data in iter(lambda:process.stdout.read(1024*1024),b""):
        decoded_bytes+=len(data)
    errors=process.stderr.read().decode("utf-8",errors="replace")
    if process.wait()!=0 or errors.strip():
        raise ValueError("Final AAC audio did not decode cleanly")
    audio_seconds=decoded_bytes/4/48000
    if abs(audio_seconds-timeline["duration_seconds"])>.1:
        raise ValueError("Final audio duration differs from the full master")
    metadata_check=subprocess.run([ffmpeg,"-v","error","-i",str(staging),"-f","ffmetadata","-"],capture_output=True,timeout=30)
    chapter_count=metadata_check.stdout.decode("utf-8",errors="replace").count("[CHAPTER]")
    subtitle_check=subprocess.run([ffmpeg,"-v","error","-i",str(staging),"-map","0:s:0","-c:s","srt","-f","srt","-"],capture_output=True,timeout=30)
    caption_count=subtitle_check.stdout.count(b" --> ")
    if metadata_check.returncode or chapter_count!=len(timeline["chapters"]):
        raise ValueError("Embedded chapter markers are incomplete")
    if subtitle_check.returncode or caption_count!=len(timeline["captions"]):
        raise ValueError("Embedded captions are incomplete")
    os.replace(staging,output)
    digest=sha(output)
    (ROOT/(STEM+".mp4.sha256")).write_text(f"{digest}  {output.name}\n",encoding="utf-8")
    report={"state":"complete","created_utc":datetime.now(timezone.utc).isoformat(),
        "file":output.relative_to(LAB).as_posix(),"bytes":output.stat().st_size,"sha256":digest,
        "width":1920,"height":1080,"fps":30,"decoded_frames":frame_count,
        "decoded_video_seconds":duration,"decoded_audio_seconds":audio_seconds,
        "voice_choice":timeline["voice_choice"],"chapters":len(timeline["chapters"]),"caption_blocks":len(timeline["captions"]),
        "audio_master_sha256":sha(master),"silent_video_sha256":sha(silent),
        "checks":{"full_video_decode":True,"full_audio_decode":True,"complete_audio_duration":True,
                  "embedded_chapters":chapter_count,"embedded_captions":caption_count},
        "review_note":"First complete review cut. Automated checks and inspected frames do not establish that it surpasses another film or replace a human full listen/watch."}
    save(LAB/"reports"/(profile["reports_prefix"]+"_delivery.json"),report)
    print(json.dumps(report,indent=2))


if __name__=="__main__":
    main()
