"""Build the offline audition page from cached, completed voice previews.

No API calls: this script only reads a manifest and local media. The American
batch exposes exactly one preview per design; alternate provider variations
remain in the cache rather than appearing as extra choices in the player.
"""
from __future__ import annotations

import argparse
import html
import json
import math
from pathlib import Path
import tempfile
from urllib.parse import urlsplit

LAB = Path(__file__).resolve().parents[1]
AMERICAN_V2_MANIFEST = LAB / "audio/generated/american-voices-v2/manifest.json"
AMERICAN_MANIFEST = LAB / "audio/generated/american-voices-v1/manifest.json"
LEGACY_MANIFEST = LAB / "audio/generated/voice-design/manifest.json"
VOICE_SELECTION = LAB / "config/channel_voice.json"
AMERICAN_IDS = tuple(f"{prefix}{number}" for prefix in ("M", "F") for number in range(1, 6))


def default_manifest() -> Path:
    # A running generation batch must not displace the last complete audition.
    for candidate in (AMERICAN_V2_MANIFEST, AMERICAN_MANIFEST):
        if not candidate.is_file():
            continue
        try:
            manifest = json.loads(candidate.read_text(encoding="utf-8"))
            records = manifest.get("designs", [])
            if (manifest.get("state") == "complete" and len(records) == 10
                    and {record.get("design", {}).get("id") for record in records} == set(AMERICAN_IDS)
                    and all(record.get("state") == "complete" and record.get("previews") for record in records)):
                return candidate
        except (OSError, ValueError, TypeError, AttributeError):
            continue
    return LEGACY_MANIFEST


def local_media(value: str) -> str:
    """Keep generated media links relative to the offline page and lab."""
    parsed = urlsplit(value)
    if parsed.scheme or parsed.netloc or parsed.query or parsed.fragment:
        raise ValueError("An audition media path must be a plain local path")
    candidate = (LAB / value).resolve()
    if not candidate.is_relative_to(LAB) or not candidate.is_file():
        raise ValueError(f"Audition media is missing or outside Video Lab: {value}")
    return candidate.relative_to(LAB).as_posix()


def prepare_designs(manifest: dict) -> tuple[list[dict], bool]:
    records = manifest.get("designs")
    if not isinstance(records, list) or not records:
        raise ValueError("The manifest has no completed voice designs")
    identifiers = [str(record.get("design", {}).get("id", "")) for record in records]
    american = any(identifier in AMERICAN_IDS for identifier in identifiers)
    if american:
        if len(identifiers) != 10 or set(identifiers) != set(AMERICAN_IDS):
            raise ValueError("Wait for the complete batch: M1–M5 and F1–F5 are required")
        records = sorted(records, key=lambda record: AMERICAN_IDS.index(record["design"]["id"]))
    elif len(set(identifiers)) != len(identifiers) or not all(identifiers):
        raise ValueError("Voice design identifiers must be present and unique")

    prepared = []
    for record in records:
        design = record["design"]
        identifier = str(design["id"])
        previews = record.get("previews")
        if not isinstance(previews, list) or not previews:
            raise ValueError(f"Voice {identifier} has no completed preview")
        # Deliberately expose only the first provider variation for each design.
        chosen = previews[0]
        media = local_media(str(chosen["file"]))
        gender = str(design.get("gender", "")).strip().lower()
        if not gender and american:
            gender = "male" if identifier.startswith("M") else "female"
        if american:
            expected_gender = "male" if identifier.startswith("M") else "female"
            if gender != expected_gender or str(design.get("accent", "")).lower() != "american":
                raise ValueError(f"Voice {identifier} needs its stated American accent and gender")
        elif gender not in ("male", "female"):
            direction = str(design.get("direction", "")).lower()
            gender = "female" if "female" in direction else "male" if "male" in direction else "other"
        duration = chosen.get("duration_seconds")
        duration_text = "Preview"
        if isinstance(duration, (int, float)) and math.isfinite(duration) and duration > 0:
            duration_text = f"{duration:.1f} sec"
        prepared.append({
            "id": identifier,
            "name": str(design.get("name", identifier)),
            "direction": str(design.get("direction", "")),
            "gender": gender,
            "accent": "American" if american else str(design.get("accent", "Custom design")),
            "file": media,
            "duration": duration_text,
        })
    return prepared, american


def build_document(manifest: dict, *, revision: str | None = None,
                   selection: dict | None = None) -> str:
    records, american = prepare_designs(manifest)
    selected = None
    if selection and selection.get("state") == "saved":
        candidate = next((record for record in records if record["id"] == selection.get("choice")), None)
        # A choice applies to an exact preview, not merely a reused F/M label.
        if candidate and selection.get("audition_revision") in Path(candidate["file"]).parts:
            if selection.get("audition_file") and local_media(selection["audition_file"]) != candidate["file"]:
                raise ValueError("The saved voice choice does not match this audition preview")
            selected = candidate
    passage = manifest.get("text")
    if not isinstance(passage, str) or not passage.strip():
        raise ValueError("The shared audition passage is missing")
    counts = {gender: sum(record["gender"] == gender for record in records) for gender in ("male", "female")}
    total = len(records)
    cards_by_gender: dict[str, list[str]] = {"male": [], "female": [], "other": []}
    for record in records:
        escaped = {key: html.escape(str(value), quote=True) for key, value in record.items()}
        is_selected = record is selected
        selected_class = " selected" if is_selected else ""
        selected_badge = '<span class="chosen-badge">CHOSEN CHANNEL VOICE</span>' if is_selected else ""
        pick = (f'<strong>{escaped["id"]}</strong> is the chosen voice for Mr. Bits.' if is_selected else
                f'Audition <strong>{escaped["id"]}</strong> remains available for comparison.' if selected else
                f'If this is the voice, tell me <strong>{escaped["id"]}</strong>.')
        gender_label = {"male": "Male voice", "female": "Female voice"}.get(record["gender"], "Voice design")
        bars = "".join(f'<i style="--bar:{10 + (index * 13 + index * index) % 25}px"></i>' for index in range(25))
        cards_by_gender[record["gender"]].append(f'''<article class="card{selected_class}" data-design="{escaped['id']}" data-gender="{escaped['gender']}" data-selected="{str(is_selected).lower()}">
          <div class="card-top"><span class="letter">{escaped['id']}</span><span class="duration">{escaped['duration']}</span></div>
          {selected_badge}
          <div class="badges"><span class="accent"><span aria-hidden="true">●</span> {escaped['accent']} accent</span><span class="gender">{gender_label}</span></div>
          <h3>{escaped['name']}</h3><p class="direction">{escaped['direction']}</p>
          <div class="preview-wrap"><div class="soundline" aria-hidden="true">{bars}</div>
          <audio controls preload="metadata" src="{escaped['file']}" aria-label="Listen to {escaped['id']}: {escaped['name']}"></audio>
          <p class="pick">{pick}</p></div>
        </article>''')
    groups = []
    for gender, label in (("male", "Men"), ("female", "Women"), ("other", "Other designs")):
        if not cards_by_gender[gender]:
            continue
        identifiers = " · ".join(record["id"] for record in records if record["gender"] == gender)
        groups.append(f'''<section class="voice-group" data-group="{gender}" aria-labelledby="group-{gender}">
          <div class="group-header"><h2 id="group-{gender}">{label} <span>{len(cards_by_gender[gender])} voices</span></h2><p>{html.escape(identifiers)}</p></div>
          <div class="grid">{''.join(cards_by_gender[gender])}</div>
        </section>''')
    eyebrow = "TEN ORIGINAL AMERICAN VOICE DESIGNS" if american else f"{total} CUSTOM VOICE DESIGNS"
    introduction = (
        "Five male voices. Five female voices. All American-accent designs, reading the same passage. "
        "Listen for the voice you would enjoy hearing for a full fifteen minutes."
        if american else
        "Compare custom voice designs reading the same passage. Listen for the voice you would enjoy hearing for a full fifteen minutes."
    )
    revision_note = ""
    if american and revision:
        detail = (
            "Five refreshed female auditions · Male auditions unchanged · F1–F5 all included"
            if revision == "2" else
            "Five male and five female audition choices · M1–M5 and F1–F5"
        )
        revision_note = f'<div class="revision"><span>REVISION {html.escape(revision)}</span><p>{detail}</p></div>'
    chosen_note = ""
    if selected:
        chosen_note = (f'<div class="chosen-note" role="status"><strong>{html.escape(selected["id"])} selected</strong>'
                       f'<p>{html.escape(selected["name"])} · {html.escape(str(selection["audition_revision"]))}. '
                       'Saved as the reusable channel voice for English, third-person narration.</p></div>')
    body = '''<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mr. Bits · American voice auditions</title>
<style>
:root{--ink:#14202b;--muted:#63717e;--paper:#f5f1e8;--blue:#2b59ff;--teal:#0b8f83;--line:#14202b20}
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.6 'Segoe UI',Arial,sans-serif}
body:before{content:'';position:fixed;inset:0;pointer-events:none;background-image:radial-gradient(#14202b0b .7px,transparent .7px);background-size:10px 10px}
main{position:relative;max-width:1280px;margin:auto;padding:43px 38px 42px}
.brand{display:flex;align-items:center;gap:14px;font-weight:700;letter-spacing:.13em;font-size:12px}
.mark{display:grid;grid-template-columns:repeat(4,5px);gap:3px}.mark b{width:5px;height:5px;background:var(--blue)}.mark b:nth-child(3n){background:#b77918}
.eyebrow{margin:47px 0 12px;font:11px/1.5 Consolas,monospace;letter-spacing:.19em;color:var(--teal)}
h1{font-size:clamp(38px,5vw,66px);font-weight:550;letter-spacing:-.055em;line-height:1.04;margin:0 0 19px;max-width:900px}
.intro{max-width:800px;color:var(--muted);font-size:17px;line-height:1.65;margin:0 0 18px}
.revision{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:0 0 18px}.revision>span{border:1px solid #2b59ff2e;color:var(--blue);background:#edf1ff;padding:5px 9px;border-radius:6px;font:10px/1.5 Consolas,monospace;letter-spacing:.08em}.revision p{margin:0;color:var(--muted);font-size:12px}
.chosen-note{display:flex;align-items:flex-start;gap:14px;margin:0 0 20px;padding:15px 18px;border:1px solid #0b8f8338;border-left:4px solid var(--teal);background:#e7f2eb;border-radius:9px}.chosen-note>strong{white-space:nowrap;color:#08776c;font:700 13px/1.8 Consolas,monospace}.chosen-note p{font-size:12px;line-height:1.8;margin:0;color:#315b54}
.listening-note{display:flex;align-items:center;gap:9px;color:var(--teal);font-size:12px;margin:0 0 29px}.listening-note:before{content:'';width:6px;height:6px;border-radius:50%;background:var(--teal)}
.toolbar{display:flex;justify-content:space-between;align-items:center;gap:20px;margin:0 0 19px}
.filters{display:flex;gap:6px;padding:5px;background:#eae5da;border:1px solid #14202b0b;border-radius:13px}
.filters button{display:flex;align-items:center;gap:9px;border:0;border-radius:9px;background:transparent;color:var(--muted);padding:10px 15px;font:600 13px/1.3 'Segoe UI',Arial,sans-serif;cursor:pointer}
.filters button[aria-pressed=true]{background:#fffdfa;color:var(--ink);box-shadow:0 2px 6px #14202b0c}
.filters button span{font:11px Consolas,monospace;color:var(--muted)}
.filters button:focus-visible,audio:focus-visible{outline:3px solid var(--blue);outline-offset:3px}
.count{color:var(--muted);font:12px/1.5 Consolas,monospace}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}
.voice-group{margin:0 0 30px}.group-header{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:0 0 15px;padding:8px 0 0}.group-header h2{display:flex;align-items:center;gap:11px;font-size:23px;font-weight:600;letter-spacing:-.03em;line-height:1.2;margin:0}.group-header h2 span{font:11px/1.4 Consolas,monospace;color:var(--muted);letter-spacing:0}.group-header p{margin:0;color:var(--teal);font:11px/1.5 Consolas,monospace;letter-spacing:.025em}
.card{display:flex;flex-direction:column;background:#fffdfa;border:1px solid var(--line);border-radius:19px;padding:24px 23px 22px;box-shadow:0 10px 32px #14202b04;transition:border-color .2s,box-shadow .2s}
.card.playing{border-color:var(--blue);box-shadow:0 10px 34px #2b59ff16}
.card.selected{border:2px solid var(--teal);padding:23px 22px 21px;box-shadow:0 10px 32px #0b8f8310}.card.selected.playing{border-color:var(--blue)}.chosen-badge{align-self:flex-start;border-radius:5px;background:#e7f2eb;color:#08776c;padding:4px 7px;margin:-4px 0 13px;font:700 9px/1.6 Consolas,monospace;letter-spacing:.045em}
.card-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:17px}
.letter{display:grid;place-items:center;min-width:52px;height:46px;padding:0 8px;background:#edf1ff;color:var(--blue);border-radius:12px;font:24px/1 Consolas,monospace}
.duration{font:11px/1.4 Consolas,monospace;color:var(--muted)}
.badges{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin-bottom:15px}.badges span{font-size:10px;line-height:1.5}
.accent{display:inline-flex;align-items:center;gap:5px;padding:4px 8px;color:#08776c;background:#e9f4f0;border-radius:6px}.accent span{font-size:7px}.gender{color:var(--muted);padding:4px 6px}
.card h3{font-size:24px;line-height:1.17;font-weight:600;letter-spacing:-.035em;margin:0 0 11px}
.direction{color:var(--muted);font-size:13px;line-height:1.65;margin:0 0 15px;overflow-wrap:anywhere}.preview-wrap{margin-top:auto}
.soundline{height:33px;display:flex;align-items:center;gap:4px;margin:7px 0 0}.soundline i{flex:1;background:#d6dcef;border-radius:3px;height:var(--bar)}.playing .soundline i{background:var(--blue)}
audio{display:block;width:100%;height:43px;margin:15px 0 14px;accent-color:var(--blue)}
.pick{font-size:11px;color:var(--muted);margin:0}.pick strong{color:var(--blue);font:700 13px Consolas,monospace}
.script{margin-top:27px;padding:24px 27px;background:#ece8dd;border-radius:15px;display:grid;grid-template-columns:153px 1fr;gap:22px}
.script h3{margin:0;color:var(--teal);font:11px/1.8 Consolas,monospace;text-transform:uppercase;letter-spacing:.08em}.script p{margin:0;font-size:14px;line-height:1.9}
footer{margin-top:21px;display:flex;justify-content:space-between;gap:24px;font-size:11px;color:var(--muted)}footer p{margin:0;max-width:785px}footer span{white-space:nowrap}
@media(max-width:1050px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:700px){main{padding:27px 19px 32px}.grid{grid-template-columns:1fr}.eyebrow{margin-top:34px}.intro{font-size:15px}.toolbar{align-items:flex-start;flex-direction:column;gap:10px}.filters{width:100%}.filters button{justify-content:center;flex:1;padding:10px 9px}.group-header{align-items:flex-start;flex-direction:column;gap:7px}.script{grid-template-columns:1fr;gap:12px;padding:22px}footer{display:block}footer span{display:block;margin-top:12px}.card{padding:23px}}
@media(prefers-reduced-motion:reduce){.card{transition:none}}
</style></head><body><main>
<div class="brand"><div class="mark" aria-hidden="true">__MARK__</div><span>MR. BITS / VOICE STUDIO</span></div>
<p class="eyebrow">__EYEBROW__</p><h1>__TITLE__</h1>
<p class="intro">__INTRO__</p>
__REVISION__
__CHOSEN__
<p class="listening-note">No music. No autoplay. Starting one voice pauses the others.</p>
<div class="toolbar"><div class="filters" role="group" aria-label="Filter voice designs">
<button type="button" data-filter="all" aria-pressed="true">All <span>__TOTAL__</span></button>
<button type="button" data-filter="male" aria-pressed="false">Men <span>__MEN__</span></button>
<button type="button" data-filter="female" aria-pressed="false">Women <span>__WOMEN__</span></button>
</div><span class="count" role="status" aria-live="polite">Showing __TOTAL__ of __TOTAL__ voices</span></div>
<div class="voice-choices" aria-label="Voice audition previews">__GROUPS__</div>
<section class="script"><h3>The shared<br>audition passage</h3><p>__PASSAGE__</p></section>
<footer><p>__FOOTER__</p><span>English · Third-person narration</span></footer>
</main><script>
const cards=[...document.querySelectorAll('.card')];
const players=[...document.querySelectorAll('audio')];
const filters=[...document.querySelectorAll('[data-filter]')];
const groups=[...document.querySelectorAll('[data-group]')];
for(const audio of players){
  audio.addEventListener('play',()=>{
    for(const other of players){
      if(other!==audio)other.pause();
      other.closest('.card').classList.toggle('playing',other===audio);
    }
  });
  for(const event of ['pause','ended'])audio.addEventListener(event,()=>audio.closest('.card').classList.remove('playing'));
}
for(const button of filters){
  button.addEventListener('click',()=>{
    const gender=button.dataset.filter;
    for(const filter of filters)filter.setAttribute('aria-pressed',String(filter===button));
    for(const group of groups)group.hidden=gender!=='all'&&group.dataset.group!==gender;
    let visible=0;
    for(const card of cards){
      card.hidden=gender!=='all'&&card.dataset.gender!==gender;
      if(card.hidden)card.querySelector('audio').pause();
      else visible++;
    }
    document.querySelector('.count').textContent=`Showing ${visible} of ${cards.length} voices`;
  });
}
</script></body></html>'''
    replacements = {
        "__MARK__": "<b></b>" * 16,
        "__EYEBROW__": eyebrow,
        "__TITLE__": "The voice<br>of Mr. Bits." if selected else "Find the voice<br>of Mr. Bits.",
        "__INTRO__": ("F5 has been chosen for the channel. The complete audition set stays here for reference: "
                      "five male and five female American-accent designs, all reading the same passage."
                      if selected and selected["id"] == "F5" else introduction),
        "__TOTAL__": str(total),
        "__MEN__": str(counts["male"]),
        "__WOMEN__": str(counts["female"]),
        "__GROUPS__": "".join(groups),
        "__REVISION__": revision_note,
        "__CHOSEN__": chosen_note,
        "__FOOTER__": ("The selected preview has been saved as the reusable ElevenLabs channel voice. "
                       "These are audition recordings; the episode narration is recorded separately."
                       if selected else "Custom ElevenLabs voice-design previews, with one audition per design. "
                       "After you choose, the selected design can be saved as a reusable channel voice before the full narration is recorded."),
        "__PASSAGE__": html.escape(passage),
    }
    for marker, value in replacements.items():
        body = body.replace(marker, value)
    return body


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", type=Path, help="Completed manifest; defaults to the new American batch when available")
    args = parser.parse_args(argv)
    source = (args.manifest or default_manifest()).resolve()
    manifest = json.loads(source.read_text(encoding="utf-8"))
    revision = "2" if source.parent.name == "american-voices-v2" else "1" if source.parent.name == "american-voices-v1" else None
    selection = json.loads(VOICE_SELECTION.read_text(encoding="utf-8")) if VOICE_SELECTION.is_file() else None
    document = build_document(manifest, revision=revision, selection=selection)
    destination = LAB / "VOICE_AUDITIONS.html"
    # Validate everything before replacing the currently readable audition page.
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=LAB,
                                     prefix="voice-auditions-", suffix=".tmp", delete=False) as handle:
        handle.write(document)
        staging = Path(handle.name)
    try:
        staging.replace(destination)
    finally:
        staging.unlink(missing_ok=True)
    print(destination)


if __name__ == "__main__":
    main()
