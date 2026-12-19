"""Exercise every visual beat, exact chapter boundaries and deterministic seeking.

Writes contact sheets for human visual inspection. Runtime checks do not prove
chess correctness, artistic quality or complete human audiovisual review.
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageChops
from playwright.sync_api import sync_playwright

from elevenlabs_check import LAB
from production_profile import load_profile


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--profile", type=Path, required=True)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    profile = load_profile(args.profile)
    timeline = json.loads((profile["output_root"] / "timeline.json").read_text(encoding="utf-8"))
    output = (args.output or profile["output_root"] / "visual-qa").resolve()
    if not output.is_relative_to(LAB):
        raise ValueError("QA outputs must stay inside Video Lab")
    output.mkdir(parents=True, exist_ok=True)
    errors, checks, boundaries, contacts = [], [], [], []
    with sync_playwright() as driver:
        browser = driver.chromium.launch(channel="msedge", headless=True)
        try:
            page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(profile["scene"].as_uri(), wait_until="load")
            page.wait_for_function("typeof setEpisodeData === 'function' && typeof renderAt === 'function'")
            page.evaluate("data => setEpisodeData(data)", timeline)
            page.evaluate("document.fonts.ready")
            for chapter in timeline["chapters"]:
                tiles = []
                for index, beat in enumerate(chapter["visual_beats"]):
                    for fraction in (0., .18, .55, .91):
                        t = chapter["start"] + beat["offset"] + beat["duration"] * fraction
                        state = page.evaluate("t => renderAt(t)", t)
                        if state.get("productionPlaceholder"):
                            raise ValueError(f"Placeholder: {chapter['id']}/{index}")
                        checks.append({"chapter": chapter["id"], "beat": index, "fraction": fraction, "state": state})
                    png = page.locator("#stage").screenshot(type="png")
                    image = Image.open(io.BytesIO(png)).convert("RGB")
                    image.save(output / f"{chapter['id']}-{index:02}.png")
                    tile = image.resize((640, 360))
                    ImageDraw.Draw(tile).text((12, 340), f"{chapter['id']} / beat {index + 1}", fill="#ffffff", stroke_width=2, stroke_fill="#000000")
                    tiles.append(tile)
                sheet = Image.new("RGB", (1920, 360 * ((len(tiles) + 2) // 3)), "#060d20")
                for index, tile in enumerate(tiles):
                    sheet.paste(tile, ((index % 3) * 640, (index // 3) * 360))
                sheet.save(output / (chapter["id"] + "-contact.jpg"), quality=95)
                contacts.append((output / (chapter["id"] + "-contact.jpg")).relative_to(LAB).as_posix())
                for t in (chapter["start"], chapter["start"] + chapter["duration"] - 1 / timeline["fps"]):
                    state = page.evaluate("t => renderAt(t)", t)
                    found = state.get("chapter", state.get("chapterId", state.get("chapter_id")))
                    if found != chapter["id"]:
                        raise ValueError(f"Boundary chose {found} rather than {chapter['id']}: {t}")
                    boundaries.append({"time": t, "chapter": found})
            t = timeline["chapters"][0]["duration"] * .6
            before_state = page.evaluate("t => renderAt(t)", t)
            before_svg = page.locator("#stage").evaluate("n => n.outerHTML")
            before_png = page.locator("#stage").screenshot(type="png")
            before = hashlib.sha256(before_png).hexdigest()
            page.evaluate("t => renderAt(t)", timeline["duration_seconds"] - 1)
            after_state = page.evaluate("t => renderAt(t)", t)
            after_svg = page.locator("#stage").evaluate("n => n.outerHTML")
            after_png = page.locator("#stage").screenshot(type="png")
            after = hashlib.sha256(after_png).hexdigest()
            active_animations = page.evaluate("document.getAnimations().filter(a => a.playState === 'running').length")
            if before_svg != after_svg or before_state != after_state or active_animations:
                raise ValueError("Backward seeking changed the SVG/state or left an independent animation running")
            # GPU filters can rasterize identical SVG with slight rounding
            # differences. Keep those diagnostics separate from exact scene
            # geometry/state determinism; do not silently call the PNG equal.
            difference = ImageChops.difference(Image.open(io.BytesIO(before_png)).convert("RGB"), Image.open(io.BytesIO(after_png)).convert("RGB"))
            extrema = difference.getextrema()
            raster_max_delta = max(high for low, high in extrema)
            pixels = difference.get_flattened_data() if hasattr(difference, "get_flattened_data") else difference.getdata()
            raster_changed_pixels = sum(any(pixel) for pixel in pixels)
        finally:
            browser.close()
    report = {"state": "pass" if not errors else "fail", "runtime_samples": len(checks),
              "boundary_checks": boundaries, "deterministic_backward_seek": before_svg == after_svg and before_state == after_state and not active_animations,
              "exact_svg_repeat": before_svg == after_svg, "exact_png_repeat": before == after,
              "raster_difference": {"maximum_channel_delta": raster_max_delta, "changed_pixels": raster_changed_pixels},
              "page_errors": errors, "contact_sheets": contacts,
              "limits": "Screenshots still require human visual and semantic inspection; this is not a full human listening review."}
    (output / "scene_qa.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps({key: value for key, value in report.items() if key not in ("boundary_checks", "contact_sheets")}, indent=2))
    if errors:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
