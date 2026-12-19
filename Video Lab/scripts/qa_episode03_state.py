"""Focused Episode 03 special-move visual checks and human contact sheets.

Exact SVG state is the seek invariant. Browser GPU raster rounding is measured
separately, because identical SVG can yield small filter-compositing differences.
"""
from __future__ import annotations

import io
import json
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw
from playwright.sync_api import sync_playwright

LAB = Path(__file__).resolve().parents[1]


def main() -> None:
    output = LAB / "renders/episode03-v1/state-module-qa"
    output.mkdir(parents=True, exist_ok=True)
    timeline = json.loads((LAB / "renders/episode03-v1/timeline.json").read_text(encoding="utf-8"))
    errors, samples, seeks, bounds, contacts = [], [], [], [], []
    with sync_playwright() as driver:
        browser = driver.chromium.launch(channel="msedge", headless=True)
        page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto((LAB / "episode03/index.html").as_uri(), wait_until="load")
        page.wait_for_function("typeof setEpisodeData === 'function' && typeof renderAt === 'function'")
        page.evaluate("data => setEpisodeData(data)", timeline)
        page.evaluate("document.fonts.ready")
        for chapter in timeline["chapters"]:
            if chapter["id"][:2] not in ("07", "08", "09", "10"):
                continue
            tiles = []
            for index, beat in enumerate(chapter["visual_beats"]):
                for fraction in (0., .25, .6, .95):
                    t = chapter["start"] + beat["offset"] + beat["duration"] * fraction
                    state = page.evaluate("t=>renderAt(t)", t)
                    samples.append({"chapter": chapter["id"], "beat": index, "fraction": fraction, "state": state})
                t = chapter["start"] + beat["offset"] + beat["duration"] * .6
                state = page.evaluate("t=>renderAt(t)", t)
                svg = page.locator("#stage").evaluate("n=>n.outerHTML")
                png = page.locator("#stage").screenshot(type="png")
                visible_bounds = page.evaluate("""() => [...document.querySelectorAll('#world text')].flatMap(n=>{
                    let alpha=1;for(let a=n;a&&a.tagName!=='svg';a=a.parentElement){const s=getComputedStyle(a);alpha*=Number(s.opacity);if(s.display==='none'||s.visibility==='hidden')return [];}
                    if(alpha<.05)return [];const r=n.getBoundingClientRect();
                    return r.left<60||r.right>1870||r.top<90||r.bottom>1035 ? [{text:n.textContent,x:r.x,y:r.y,right:r.right,bottom:r.bottom}] : [];
                })""")
                bounds.extend({"chapter": chapter["id"], "beat": index, **item} for item in visible_bounds)
                page.evaluate("renderAt(0)")
                repeated = page.evaluate("t=>renderAt(t)", t)
                after_svg = page.locator("#stage").evaluate("n=>n.outerHTML")
                after_png = page.locator("#stage").screenshot(type="png")
                if svg != after_svg:
                    (output / "seek-before.svg").write_text(svg, encoding="utf-8")
                    (output / "seek-after.svg").write_text(after_svg, encoding="utf-8")
                    raise AssertionError((chapter["id"], index, "SVG state changed after seeking"))
                if state != repeated:
                    raise AssertionError((chapter["id"], index, "Reported scene state changed"))
                image = Image.open(io.BytesIO(png)).convert("RGB")
                difference = ImageChops.difference(image, Image.open(io.BytesIO(after_png)).convert("RGB"))
                seeks.append({"chapter": chapter["id"], "beat": index, "exact_svg_repeat": True,
                              "exact_state_repeat": True, "raster_changed_pixels": sum(any(pixel) for pixel in difference.getdata()),
                              "maximum_channel_delta": max(high for low, high in difference.getextrema())})
                image.save(output / f"{chapter['id']}-{index:02}.png")
                tile = image.resize((640, 360))
                ImageDraw.Draw(tile).text((12, 340), f"{chapter['id']} / beat {index + 1}", fill="#ffffff", stroke_width=2, stroke_fill="#000000")
                tiles.append(tile)
            sheet = Image.new("RGB", (1920, 720), "#060d20")
            for index, tile in enumerate(tiles):
                sheet.paste(tile, ((index % 3) * 640, (index // 3) * 360))
            contact = output / f"{chapter['id']}-contact.jpg"
            sheet.save(contact, quality=95)
            contacts.append(str(contact.relative_to(LAB)))
        active_animations = page.evaluate("document.getAnimations().filter(a=>a.playState==='running').length")
        browser.close()
    report = {"status": "pass" if not errors and not bounds and not active_animations else "fail",
              "runtime_samples": len(samples), "exact_svg_and_state_seeks": len(seeks),
              "active_independent_animations": active_animations, "page_errors": errors,
              "visible_text_outside_safe_area": bounds, "seeks": seeks, "contact_sheets": contacts,
              "limits": "Native chess fixtures checked separately. Contact sheets need human inspection; this does not claim a complete listening review."}
    (output / "module_qa.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps({key: value for key, value in report.items() if key not in ("seeks", "contact_sheets")}, indent=2))
    if report["status"] != "pass":
        raise SystemExit(1)


if __name__ == "__main__":
    main()
