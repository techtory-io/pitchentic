#!/usr/bin/env python3
"""Build a Pitchentic deck into an upload-ready static website.

Copies pitchentic/deck/ to pitchentic/web/ (index.html at the root, every path
relative, so it works on any static host and under any sub-path), then:

  - removes speaker notes from the page source (viewers of a public link could
    read them); --keep-notes keeps them for the presenter window
  - adds a favicon (from --icon or the deck's app icon), a description, and
    Open Graph tags; og:image needs --base-url (absolute URL of the site)
  - adds  <meta name="robots" content="noindex">  and a robots.txt that blocks
    crawlers, unless --index
  - appends ?v=<content hash> to CSS/JS references so a re-upload is never
    served stale from a cache
  - copies exports/deck.pdf to web/deck.pdf when it exists (--no-pdf to skip)
  - writes _headers (Netlify, Cloudflare Pages) with sensible caching
  - checks that nothing is loaded from the network and no file is missing
  - zips the result to exports/<name>-web.zip

  python scripts/build_web.py pitchentic/deck
  python scripts/build_web.py pitchentic/deck --base-url https://pitch.example.com --index

Standard library only.
"""

from __future__ import annotations

import argparse
import hashlib
import html
import re
import shutil
import sys
import zipfile
from pathlib import Path

SKIP = {".DS_Store", "Thumbs.db", ".gitkeep"}
TEXT_EXT = {".html", ".css", ".js", ".json", ".svg", ".txt", ".md"}
REF_RE = re.compile(r"""(?P<attr>\b(?:src|href|data-src|poster|data-flow)\s*=\s*)(?P<q>["'])(?P<val>[^"']*)(?P=q)""", re.I)
CSS_URL_RE = re.compile(r"""url\(\s*(['"]?)([^'")]+)\1\s*\)""")
REMOTE_RE = re.compile(r"""(?:src|href)\s*=\s*["'](?:https?:)?//""", re.I)


def file_hash(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()[:10]


def is_local(url: str) -> bool:
    return bool(url) and not url.startswith(("#", "data:", "mailto:", "tel:", "javascript:", "blob:", "http:", "https:", "//"))


def bust(text: str, base: Path, root: Path) -> str:
    """Append ?v=hash to local .css/.js references."""
    def sub(m: re.Match) -> str:
        val = m.group("val")
        if not is_local(val) or "?" in val or not val.lower().endswith((".css", ".js")):
            return m.group(0)
        target = (base / val).resolve()
        if not target.is_file() or root not in target.parents and target != root:
            return m.group(0)
        return f'{m.group("attr")}{m.group("q")}{val}?v={file_hash(target)}{m.group("q")}'
    return REF_RE.sub(sub, text)


def check_refs(root: Path) -> list[str]:
    problems = []
    for f in root.rglob("*"):
        if f.suffix.lower() not in (".html", ".css"):
            continue
        text = f.read_text(encoding="utf-8", errors="replace")
        if f.suffix.lower() == ".html" and REMOTE_RE.search(re.sub(r"<a\b[^>]*>", "", text)):
            problems.append(f"{f.relative_to(root)}: loads something from the network")
        refs = [m.group("val") for m in REF_RE.finditer(text)] + [m.group(2) for m in CSS_URL_RE.finditer(text)]
        for ref in refs:
            for part in ref.split("|"):
                part = part.strip()
                if not is_local(part):
                    continue
                clean = part.split("#")[0].split("?")[0]
                if clean and not (f.parent / clean).exists():
                    problems.append(f"{f.relative_to(root)}: missing {clean}")
    return problems


def head_tags(title: str, desc: str, icon: str | None, base_url: str | None, og_image: str | None, index: bool) -> str:
    t, d = html.escape(title, quote=True), html.escape(desc, quote=True)
    tags = [f'<meta name="description" content="{d}">',
            f'<meta property="og:type" content="website">',
            f'<meta property="og:title" content="{t}">',
            f'<meta property="og:description" content="{d}">',
            '<meta name="twitter:card" content="summary_large_image">']
    if base_url:
        tags.append(f'<meta property="og:url" content="{html.escape(base_url, quote=True)}">')
    if og_image:
        tags.append(f'<meta property="og:image" content="{html.escape(og_image, quote=True)}">')
    if icon:
        tags.append(f'<link rel="icon" href="{icon}">')
        tags.append(f'<link rel="apple-touch-icon" href="{icon}">')
    if not index:
        tags.append('<meta name="robots" content="noindex, nofollow">')
    return "\n  ".join(["<!-- pitchentic:web -->"] + tags)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("deck", type=Path, help="the deck folder (pitchentic/deck) or its index.html")
    ap.add_argument("--out", type=Path, help="output folder (default: <pitchentic>/web)")
    ap.add_argument("--name", help="zip name (default: from the <title>)")
    ap.add_argument("--description", help="page description (default: the first slide's lead text or title)")
    ap.add_argument("--icon", type=Path, help="favicon image (default: deck/assets/app-icon.* or logo.*)")
    ap.add_argument("--base-url", help="absolute URL the site will live at; enables og:url and og:image")
    ap.add_argument("--index", action="store_true", help="allow search engines (default: noindex)")
    ap.add_argument("--keep-notes", action="store_true", help="keep speaker notes in the page source")
    ap.add_argument("--no-pdf", action="store_true", help="don't copy exports/deck.pdf into the site")
    ap.add_argument("--no-zip", action="store_true")
    args = ap.parse_args()

    deck = args.deck.resolve()
    if deck.is_file():
        deck = deck.parent
    if not (deck / "index.html").is_file():
        print(f"[FAIL] no index.html in {deck}", file=sys.stderr)
        return 1
    project = deck.parent
    out = (args.out or project / "web").resolve()
    if out == deck or deck in out.parents:
        print("[FAIL] --out must not be inside the deck folder", file=sys.stderr)
        return 1

    if out.exists():
        shutil.rmtree(out)
    shutil.copytree(deck, out, ignore=lambda d, names: [n for n in names if n in SKIP or n.startswith(".")])

    index = out / "index.html"
    page = index.read_text(encoding="utf-8")
    title_m = re.search(r"<title>(.*?)</title>", page, re.S | re.I)
    title = html.unescape(title_m.group(1).strip()) if title_m else "Pitch"

    notes = len(re.findall(r'<aside\b[^>]*class="[^"]*\bpe-notes\b', page))
    if notes and not args.keep_notes:
        page = re.sub(r'\s*<aside\b[^>]*class="[^"]*\bpe-notes\b[^"]*"[^>]*>.*?</aside>', "", page, flags=re.S | re.I)

    desc = args.description
    if not desc:
        lead = re.search(r'class="[^"]*\bpe-lead\b[^"]*"[^>]*>(.*?)</', page, re.S)
        desc = re.sub(r"<[^>]+>", "", lead.group(1)).strip() if lead else title
        desc = html.unescape(re.sub(r"\s+", " ", desc))

    icon_rel = None
    icon_src = args.icon.resolve() if args.icon else next(
        (p for pat in ("assets/app-icon.*", "assets/icon.*", "assets/logo.*", "assets/favicon.*") for p in sorted(out.glob(pat))), None)
    if icon_src and icon_src.is_file():
        if out not in icon_src.parents:
            shutil.copy2(icon_src, out / f"favicon{icon_src.suffix}")
            icon_rel = f"favicon{icon_src.suffix}"
        else:
            icon_rel = icon_src.relative_to(out).as_posix()

    og_image = None
    slide1 = project / "exports" / "slides" / "01.png"
    if slide1.is_file():
        shutil.copy2(slide1, out / "og.png")
        if args.base_url:
            og_image = args.base_url.rstrip("/") + "/og.png"

    pdf = project / "exports" / "deck.pdf"
    if pdf.is_file() and not args.no_pdf:
        shutil.copy2(pdf, out / "deck.pdf")

    if "<!-- pitchentic:web -->" not in page:
        tags = head_tags(title, desc, icon_rel, args.base_url, og_image, args.index)
        page = re.sub(r"(<title>.*?</title>)", lambda m: m.group(1) + "\n  " + tags, page, count=1, flags=re.S | re.I)
    index.write_text(page, encoding="utf-8")

    for f in out.rglob("*.html"):
        f.write_text(bust(f.read_text(encoding="utf-8"), f.parent, out), encoding="utf-8")

    (out / "robots.txt").write_text("User-agent: *\n" + ("Allow: /\n" if args.index else "Disallow: /\n"), encoding="utf-8")
    (out / "_headers").write_text(
        "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n"
        + ("" if args.index else "  X-Robots-Tag: noindex, nofollow\n")
        + "/*.html\n  Cache-Control: no-cache\n"
        "/runtime/*\n  Cache-Control: public, max-age=31536000, immutable\n"
        "/assets/*\n  Cache-Control: public, max-age=604800\n", encoding="utf-8")

    problems = check_refs(out)
    for p in problems:
        print(f"[WARN] {p}")

    files = [f for f in out.rglob("*") if f.is_file()]
    size = sum(f.stat().st_size for f in files)
    print(f"[OK] web build: {out}  ({len(files)} files, {size / 1e6:.1f} MB)")
    print(f"     notes: {'kept' if args.keep_notes or not notes else f'{notes} removed from the page source'}; "
          f"search engines: {'allowed' if args.index else 'blocked (noindex)'}; "
          f"pdf: {'web/deck.pdf' if (out / 'deck.pdf').exists() else 'not included'}")
    if slide1.is_file() and not args.base_url:
        print("     og:image is off: pass --base-url https://… so link previews show slide 1")

    if not args.no_zip:
        name = args.name or re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-") or "pitch"
        zpath = project / "exports" / f"{name}-web.zip"
        zpath.parent.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
            for f in sorted(files):
                z.write(f, f.relative_to(out).as_posix())
        print(f"[OK] zip: {zpath}  ({zpath.stat().st_size / 1e6:.1f} MB)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
