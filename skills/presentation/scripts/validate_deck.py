#!/usr/bin/env python3
"""Check a Pitchentic deck before delivery.

  python scripts/validate_deck.py pitchentic/deck/index.html [--expect-slides 12] [--brief pitchentic/brief.md]

Checks, with only the standard library:
  - the runtime is loaded and the format is desktop or mobile
  - the slide count (and that it matches --expect-slides when given)
  - every slide has a title (data-pe-title or a heading) and speaker notes
  - a contact slide exists when the brief asked for one
  - research.md and evidence-map.md exist next to the brief
  - every local file the deck or its screens reference exists (src, href, data-src, data-flow, url())
  - nothing is loaded from the network (the deck must work offline)
  - motion is compositor-only: CSS transitions/animations that move layout properties are flagged
  - numbers on slides that look like claims (%, $, x, k/M/B) are listed so they can be traced to a source
  - device replicas have a viewport and their HTML exists
  - no leftover placeholder text (lorem ipsum, TODO, TBD, XXX)

Exit code 0 when there are no errors (warnings are allowed), 1 otherwise.
"""

from __future__ import annotations

import argparse
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlparse

LAYOUT_PROPS = {"width", "height", "top", "left", "right", "bottom", "margin", "padding", "font-size", "border-width",
                "max-width", "max-height", "min-width", "min-height", "inset", "gap", "line-height"}
PLACEHOLDER = re.compile(r"\b(lorem ipsum|TODO|TBD|XXX|FIXME|placeholder text)\b", re.I)
CLAIM = re.compile(r"(?<![\w#-])(?:[$€£¥]\s?\d[\d,.]*\s?[kKmMbB]?n?|\d[\d,.]*\s?(?:%|x|×|[kKmMbB]\b|million|billion|users|customers))")


class DeckParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.slides: list[dict] = []
        self.refs: list[tuple[str, str]] = []
        self.devices: list[dict] = []
        self.format = None
        self.scripts: list[str] = []
        self.styles: list[str] = []
        self._in_style = False
        self._stack: list[str] = []
        self._slide_depth = None
        self._in_notes = 0
        self._heading = 0
        self.text_by_slide: list[list[str]] = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        cls = (a.get("class") or "").split()
        if tag == "html" and a.get("data-pe-format"):
            self.format = a["data-pe-format"]
        if tag == "style":
            self._in_style = True
        if tag == "script" and a.get("src"):
            self.scripts.append(a["src"])
        for key in ("src", "href", "data-src", "poster"):
            if a.get(key):
                self.refs.append((key, a[key]))
        if a.get("data-flow"):
            for part in a["data-flow"].split("|"):
                if part.strip():
                    self.refs.append(("data-flow", part.strip()))
        if a.get("style"):
            for url in re.findall(r"url\(\s*['\"]?([^'\")]+)", a["style"]):
                self.refs.append(("style url()", url))
        if tag == "section" and "pe-slide" in cls:
            self.slides.append({"title": a.get("data-pe-title"), "heading": "", "notes": False, "attrs": a, "devices": 0})
            self.text_by_slide.append([])
            self._slide_depth = len(self._stack)
        if self.slides and self._slide_depth is not None:
            if "pe-notes" in cls:
                self.slides[-1]["notes"] = True
                self._in_notes += 1
            if tag in ("h1", "h2", "h3") or {"pe-hero", "pe-h1", "pe-h2"} & set(cls):
                self._heading += 1
            if "pe-device" in cls:
                self.slides[-1]["devices"] += 1
                self.devices.append({"slide": len(self.slides), **a})
        if tag not in ("br", "img", "meta", "link", "input", "hr", "source", "path", "circle", "rect", "line", "polyline", "polygon", "ellipse", "use", "stop"):
            self._stack.append(tag)

    def handle_endtag(self, tag):
        if tag == "style":
            self._in_style = False
        if tag in self._stack:
            while self._stack:
                t = self._stack.pop()
                if self._heading and t in ("h1", "h2", "h3", "div", "span"):
                    pass
                if t == tag:
                    break
        if self._slide_depth is not None and len(self._stack) <= self._slide_depth:
            self._slide_depth = None
        if tag in ("h1", "h2", "h3", "div") and self._heading:
            self._heading = max(0, self._heading - 1)
        if tag == "aside" and self._in_notes:
            self._in_notes -= 1

    def handle_data(self, data):
        if self._in_style:
            self.styles.append(data)
            return
        if self._slide_depth is not None and self.slides:
            text = data.strip()
            if not text:
                return
            if self._heading and not self.slides[-1]["heading"]:
                self.slides[-1]["heading"] = text
            if not self._in_notes:
                self.text_by_slide[-1].append(text)


def is_remote(url: str) -> bool:
    p = urlparse(url)
    return p.scheme in ("http", "https") or url.startswith("//")


def local_path(base: Path, url: str) -> Path | None:
    if not url or url.startswith(("#", "data:", "mailto:", "tel:", "javascript:", "blob:")) or is_remote(url):
        return None
    clean = unquote(url.split("#")[0].split("?")[0])
    return (base / clean).resolve() if clean else None


def css_motion_issues(css: str, where: str) -> list[str]:
    issues = []
    for m in re.finditer(r"transition(?:-property)?\s*:\s*([^;}{]+)", css):
        props = {p.strip().split()[0] for p in m.group(1).split(",") if p.strip()}
        bad = props & LAYOUT_PROPS
        if "all" in props:
            issues.append(f"{where}: 'transition: all' can animate layout; list transform/opacity instead")
        if bad:
            issues.append(f"{where}: transition animates layout ({', '.join(sorted(bad))}); use transform/opacity")
    for m in re.finditer(r"@keyframes\s+([\w-]+)\s*{((?:[^{}]*{[^{}]*})*)[^{}]*}", css):
        body = m.group(2)
        bad = {p for p in re.findall(r"([a-z-]+)\s*:", body) if p in LAYOUT_PROPS}
        if bad:
            issues.append(f"{where}: @keyframes {m.group(1)} animates layout ({', '.join(sorted(bad))}); use transform/opacity")
    return issues


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("deck", type=Path)
    ap.add_argument("--expect-slides", type=int)
    ap.add_argument("--brief", type=Path, help="brief.md; used to check the contact slide and slide count")
    args = ap.parse_args()

    deck = args.deck.resolve()
    if not deck.is_file():
        print(f"ERROR: {deck} not found")
        return 1
    base = deck.parent
    html = deck.read_text(encoding="utf-8")
    p = DeckParser()
    p.feed(html)

    errors: list[str] = []
    warnings: list[str] = []
    info: list[str] = []

    # Runtime and format.
    if not any(s.endswith("pitchentic.js") for s in p.scripts):
        errors.append("runtime/pitchentic.js is not loaded")
    if not re.search(r'href="[^"]*pitchentic\.css"', html):
        errors.append("runtime/pitchentic.css is not loaded")
    if p.format not in ("desktop", "mobile"):
        errors.append('<html> needs data-pe-format="desktop" or "mobile"')
    if 'class="pe-deck' not in html:
        errors.append('no <main class="pe-deck"> element')

    n = len(p.slides)
    info.append(f"format: {p.format}, slides: {n}")
    if args.expect_slides and n != args.expect_slides:
        errors.append(f"expected {args.expect_slides} slides, found {n}")
    if n == 0:
        errors.append("no slides found")

    # Per slide.
    contact = False
    for i, s in enumerate(p.slides, 1):
        title = s["title"] or s["heading"]
        if not title:
            warnings.append(f"slide {i}: no data-pe-title and no heading (presenter view and overview need one)")
        if not s["notes"]:
            warnings.append(f"slide {i} ({title or 'untitled'}): no speaker notes (<aside class=\"pe-notes\">)")
        if re.search(r"contact|thank|get in touch|let's talk", title or "", re.I):
            contact = True
        text = " ".join(p.text_by_slide[i - 1])
        if PLACEHOLDER.search(text):
            errors.append(f"slide {i}: placeholder text: {PLACEHOLDER.search(text).group(0)!r}")
        claims = sorted(set(m.group(0).strip().rstrip(",.") for m in CLAIM.finditer(text)))
        if claims:
            info.append(f"slide {i} ({title or 'untitled'}): figures to trace to a source: {', '.join(claims[:8])}")
    if 'class="pe-contact' in html:
        contact = True

    if args.brief and args.brief.is_file():
        brief = args.brief.read_text(encoding="utf-8")
        m = re.search(r"(?im)^\s*[-*]?\s*\**\s*slide count\s*:?\s*\**\s*:?\s*(\d+)", brief)
        if m and int(m.group(1)) != n:
            warnings.append(f"brief says {m.group(1)} slides, deck has {n}")
        if re.search(r"(?im)^\s*[-*]?\s*\**\s*contact slide\s*:?\s*\**\s*:?\s*(yes|include)", brief) and not contact:
            errors.append("the brief asks for a contact slide, but none was found")
        for companion in ("research.md", "evidence-map.md"):
            if not (args.brief.parent / companion).is_file():
                warnings.append(f"{companion} is missing next to {args.brief.name}")

    # Devices.
    for d in p.devices:
        if not d.get("data-src") and not d.get("data-flow"):
            errors.append(f"slide {d['slide']}: .pe-device without data-src or data-flow")
        if (d.get("data-src", "") + d.get("data-flow", "")).lower().count(".htm") and not d.get("data-viewport"):
            warnings.append(f"slide {d['slide']}: device has no data-viewport; the runtime default for {d.get('data-device', 'iphone')} is used")

    # References, from the deck and from every local HTML/CSS it pulls in.
    seen: set[Path] = set()
    queue: list[tuple[Path, str, str]] = [(base, k, v) for k, v in p.refs]
    css_files = re.findall(r'<link[^>]+href="([^"]+\.css)"', html)
    remote: list[str] = []
    while queue:
        b, key, url = queue.pop()
        if is_remote(url):
            if key not in ("href",) or url.endswith((".css", ".js", ".woff", ".woff2", ".ttf", ".otf")):
                remote.append(url)
            continue
        target = local_path(b, url)
        if target is None or target in seen:
            continue
        seen.add(target)
        if not target.exists():
            errors.append(f"missing file: {url} (referenced as {key} from {b.name}/)")
            continue
        if target.suffix.lower() in (".html", ".htm"):
            sub = DeckParser()
            text = target.read_text(encoding="utf-8", errors="replace")
            sub.feed(text)
            queue.extend((target.parent, k, v) for k, v in sub.refs)
            for css in sub.styles:
                warnings.extend(css_motion_issues(css, target.name))
                queue.extend((target.parent, "url()", u) for u in re.findall(r"url\(\s*['\"]?([^'\")]+)", css))
            if re.search(r"\bfetch\(|XMLHttpRequest|new WebSocket", text):
                warnings.append(f"{target.name}: makes network requests; screens must use local mock data")
        if target.suffix.lower() == ".css":
            css = target.read_text(encoding="utf-8", errors="replace")
            if target.name != "pitchentic.css":
                warnings.extend(css_motion_issues(css, target.name))
            queue.extend((target.parent, "url()", u) for u in re.findall(r"url\(\s*['\"]?([^'\")]+)", css))
    for css in p.styles:
        warnings.extend(css_motion_issues(css, deck.name + " <style>"))
        for u in re.findall(r"url\(\s*['\"]?([^'\")]+)", css):
            t = local_path(base, u)
            if t and not t.exists():
                errors.append(f"missing file: {u} (url() in {deck.name})")
    for url in sorted(set(remote)):
        warnings.append(f"loads from the network: {url} (vendor it into the deck so it works offline)")

    size = sum(f.stat().st_size for f in base.rglob("*") if f.is_file())
    info.append(f"deck folder size: {size / 1_048_576:.1f} MB")
    if size > 60 * 1_048_576:
        warnings.append("deck folder is over 60 MB; compress images or videos before sharing")

    for line in info:
        print(f"[INFO] {line}")
    for line in warnings:
        print(f"[WARN] {line}")
    for line in errors:
        print(f"[FAIL] {line}")
    print(f"\n{'PASS' if not errors else 'FAIL'}: {len(errors)} error(s), {len(warnings)} warning(s)")
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
