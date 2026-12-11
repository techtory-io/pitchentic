#!/usr/bin/env python3
"""Export a Pitchentic deck to one PNG per slide and a PDF, for sharing where
the interactive HTML cannot be opened (email attachments, data rooms, print).

Each slide is opened as  index.html#/<n>?static  in a headless Chromium
browser (scripts/render_html.py), which shows the slide fully built with no
motion, and captured at the deck's canvas size (1920x1080 desktop, 1080x1920
mobile). Screen flows show their first screen.

  python scripts/export_deck.py pitchentic/deck/index.html
  python scripts/export_deck.py pitchentic/deck/index.html --out pitchentic/exports --scale 2 --no-pdf

Needs Python 3, a Chromium-based browser, and Pillow for the PDF.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent


def count_slides(html: str) -> int:
    return len(re.findall(r'<section\b[^>]*\bclass="[^"]*\bpe-slide\b', html))


def deck_format(html: str) -> str:
    m = re.search(r'data-pe-format="(mobile|desktop)"', html)
    return m.group(1) if m else "desktop"


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("deck", type=Path, help="The deck's index.html")
    ap.add_argument("--out", type=Path, help="Output folder (default: <deck folder>/../exports)")
    ap.add_argument("--scale", type=float, default=1.0, help="Pixel scale (2 gives 3840x2160 slides)")
    ap.add_argument("--no-pdf", action="store_true", help="Only write PNGs")
    ap.add_argument("--settle-ms", type=int, default=900, help="Wait after load so screens inside devices finish loading")
    args = ap.parse_args()

    deck = args.deck.resolve()
    if not deck.is_file():
        print(f"ERROR: deck not found: {deck}", file=sys.stderr)
        return 2
    html = deck.read_text(encoding="utf-8")
    n = count_slides(html)
    if not n:
        print("ERROR: no <section class=\"pe-slide\"> found", file=sys.stderr)
        return 2
    fmt = deck_format(html)
    w, h = (1080, 1920) if fmt == "mobile" else (1920, 1080)
    out = (args.out or deck.parent.parent / "exports").resolve()
    slides_dir = out / "slides"
    slides_dir.mkdir(parents=True, exist_ok=True)

    jobs = [
        {"html": str(deck), "fragment": f"/{i}?static", "output": str(slides_dir / f"{i:02d}.png"),
         "width": w, "height": h, "scale": args.scale}
        for i in range(1, n + 1)
    ]
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as fh:
        json.dump(jobs, fh)
        manifest = fh.name
    code = subprocess.call([sys.executable, str(HERE / "render_html.py"), "--manifest", manifest, "--settle-ms", str(args.settle_ms)])
    Path(manifest).unlink(missing_ok=True)
    if code != 0:
        print("Some slides failed to render; see above.", file=sys.stderr)
        return code

    if not args.no_pdf:
        try:
            from PIL import Image
        except ImportError:
            print("Pillow is not installed, so no PDF was written (python -m pip install Pillow).")
            return 0
        images = [Image.open(slides_dir / f"{i:02d}.png").convert("RGB") for i in range(1, n + 1)]
        pdf = out / "deck.pdf"
        images[0].save(pdf, "PDF", save_all=True, append_images=images[1:], resolution=144.0)
        print(f"PDF: {pdf} ({n} pages, {w * args.scale:.0f}x{h * args.scale:.0f})")
    print(f"PNGs: {slides_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
