"""Assemble complete F5 chapters and an original restrained instrumental bed.

No API or stock recordings. The music is synthesized from the score below;
its gain is reduced throughout narration. Full utterances retain their source
length. The master uses measured two-pass loudness normalization.
"""
from __future__ import annotations

import hashlib
import json
import math
from pathlib import Path
import re
import subprocess

import imageio_ffmpeg
import numpy as np

from design_voice_auditions import save
from elevenlabs_check import LAB

RATE = 48000
OUT = LAB / "renders/episode01"


def run(command: list[str], data: bytes | None = None) -> subprocess.CompletedProcess:
    result = subprocess.run(command, input=data, capture_output=True, timeout=180)
    if result.returncode:
        raise RuntimeError(result.stderr.decode("utf-8", errors="replace")[-3000:])
    return result


def main() -> None:
    timeline = json.loads((OUT/"timeline.json").read_text(encoding="utf-8"))
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    frames = round(timeline["duration_seconds"]*RATE)
    voice = np.zeros(frames, dtype=np.float32)
    duck = np.ones(frames, dtype=np.float32)
    chapter_stats = []
    for chapter in timeline["chapters"]:
        decoded = run([ffmpeg,"-v","error","-i",str(LAB/chapter["narration_audio"]),
            "-f","f32le","-ac","1","-ar",str(RATE),"-"])
        samples = np.frombuffer(decoded.stdout,dtype="<f4")
        start = round(chapter["narration_start"]*RATE)
        if start+len(samples)>frames:
            raise ValueError("Full narration would exceed the video")
        if np.any(voice[start:start+len(samples)]):
            raise ValueError("Narration clips overlap")
        voice[start:start+len(samples)] = samples
        # Smooth ducking in/out; no abrupt gain changes underneath speech.
        fade = round(.55*RATE)
        a,b = max(0,start-fade),min(frames,start+len(samples)+fade)
        envelope=np.ones(b-a,dtype=np.float32)*.22
        before=start-a
        after=b-(start+len(samples))
        if before: envelope[:before]=np.linspace(1,.22,before)
        if after: envelope[-after:]=np.linspace(.22,1,after)
        duck[a:b] = np.minimum(duck[a:b],envelope)
        chapter_stats.append({"chapter":chapter["id"],"start_sample":start,"source_samples":len(samples),
            "full_source_retained":True,"peak_dbfs":round(20*math.log10(max(float(np.max(np.abs(samples))),1e-12)),3)})
    # Original score: slow C(add9), A minor9, F major9, G suspended harmony.
    # The sparse motif and chord voicing are authored here, with no samples.
    music = np.zeros((frames,2),dtype=np.float32)
    chords = [(48,55,62,64),(45,52,59,60),(41,48,55,57),(43,50,57,62)]
    chord_seconds=16
    for n,start_seconds in enumerate(np.arange(0,timeline["duration_seconds"],chord_seconds)):
        start=round(start_seconds*RATE)
        length=min(round(20*RATE),frames-start)
        t=np.arange(length,dtype=np.float64)/RATE
        envelope=np.minimum(1,t/2.5)*np.minimum(1,(length/RATE-t)/4)
        for i,midi in enumerate(chords[n%len(chords)]):
            freq=440*2**((midi-69)/12)
            for channel,detune in enumerate((-.0013,.0013)):
                tone=np.sin(2*np.pi*freq*(1+detune)*t+i*.39)
                tone+=.15*np.sin(2*np.pi*freq*2*(1+detune)*t+i*.2)
                music[start:start+length,channel]+=(tone*envelope*.002).astype(np.float32)
    motif=(0,7,12,16,14,7,9,12)
    for n,start_seconds in enumerate(np.arange(3,timeline["duration_seconds"]-3,5.5)):
        start=round(start_seconds*RATE)
        length=min(3*RATE,frames-start)
        t=np.arange(length,dtype=np.float64)/RATE
        freq=440*2**((60+motif[n%len(motif)]-69)/12)
        envelope=(1-np.exp(-t*60))*np.exp(-t*2.7)
        note=(np.sin(2*np.pi*freq*t)+.18*np.sin(2*np.pi*freq*2*t))*envelope*.006
        pan=.25 if n%2 else .75
        music[start:start+length,0]+=note.astype(np.float32)*math.sqrt(1-pan)
        music[start:start+length,1]+=note.astype(np.float32)*math.sqrt(pan)
    music*=duck[:,None]
    fade_samples=3*RATE
    music[:fade_samples]*=np.linspace(0,1,fade_samples,dtype=np.float32)[:,None]
    music[-fade_samples:]*=np.linspace(1,0,fade_samples,dtype=np.float32)[:,None]
    mix=music
    mix+=voice[:,None]*.70710678
    # Subtle original confirmation tones at chapter/visual concept boundaries.
    for chapter in timeline["chapters"]:
        for index,beat in enumerate(chapter["visual_beats"]):
            start=round((chapter["start"]+beat["offset"])*RATE)
            length=min(round(.13*RATE),frames-start)
            if length<=0: continue
            t=np.arange(length,dtype=np.float64)/RATE
            tone=np.sin(2*np.pi*(520 if index else 390)*t)*np.exp(-t*48)*(1-np.exp(-t*400))*.004
            mix[start:start+length]+=tone.astype(np.float32)[:,None]
    raw=OUT/"mix_pre_normalization.wav"
    run([ffmpeg,"-v","error","-y","-f","f32le","-ar",str(RATE),"-ac","2","-i","pipe:0",
         "-c:a","pcm_s24le",str(raw)],mix.astype("<f4",copy=False).tobytes())
    analysis=run([ffmpeg,"-hide_banner","-i",str(raw),"-af","loudnorm=I=-16:LRA=7:TP=-1.5:print_format=json","-f","null","-"])
    measured=json.loads(re.findall(r"\{[^{}]+\}",analysis.stderr.decode("utf-8"))[-1])
    filter_text=("loudnorm=I=-16:LRA=7:TP=-1.5:linear=true:print_format=json"
        f":measured_I={measured['input_i']}:measured_LRA={measured['input_lra']}"
        f":measured_TP={measured['input_tp']}:measured_thresh={measured['input_thresh']}"
        f":offset={measured['target_offset']}")
    master=OUT/"episode01_audio_master.wav"
    normalized=run([ffmpeg,"-hide_banner","-y","-i",str(raw),"-af",filter_text,"-ar",str(RATE),"-c:a","pcm_s24le",str(master)])
    final_measured=json.loads(re.findall(r"\{[^{}]+\}",normalized.stderr.decode("utf-8"))[-1])
    # This voice-only stem permits future alternate mixes without synthesis.
    run([ffmpeg,"-v","error","-y","-f","f32le","-ar",str(RATE),"-ac","1","-i","pipe:0",
         "-c:a","pcm_s24le",str(OUT/"episode01_narration_only.wav")],voice.astype("<f4",copy=False).tobytes())
    report={"duration_seconds":timeline["duration_seconds"],"sample_rate":RATE,"channels":2,
        "voice_choice":"F5-usv2","narration_clips":chapter_stats,"music":"Original procedural instrumental score defined in mix_episode_audio.py; reduced during narration",
        "speech_time_stretched":False,"speech_trimmed":False,"narration_overlap":False,
        "loudness_pass1":measured,"loudness_pass2":final_measured,"master_file":master.relative_to(LAB).as_posix(),
        "master_sha256":hashlib.sha256(master.read_bytes()).hexdigest(),
        "note":"Measured mix checks and ASR are not a human listening or artistic review."}
    save(LAB/"reports/episode01_audio_mix.json",report)
    print(json.dumps({"master":report["master_file"],"duration_seconds":report["duration_seconds"],
        "output_lufs":final_measured.get("output_i"),"output_true_peak":final_measured.get("output_tp")},indent=2))


if __name__ == "__main__":
    main()
