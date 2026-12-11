#!/usr/bin/env python3
"""Render local HTML files to exact-size PNG/JPEG images with a headless browser.

Adapted from Storify (MIT). It is Pitchentic's snapshot engine. It needs no simulator, emulator,
device, app build, Node.js, or npm package: it drives any Chromium-based
browser already installed on the machine (Chrome, Edge, Brave, Chromium, or a
Playwright-downloaded Chromium) over the DevTools protocol using only the
Python standard library. Pillow, when installed, is used to flatten the result
to an opaque image.

Sizes are given in CSS pixels plus a device scale factor, exactly like a phone:
  output pixels = (width x scale) by (height x scale)

Examples:
  # Which browser will be used?
  python scripts/render_html.py --check

  # An app screen replica at iPhone logical size, 3x -> 1206x2622 px
  python scripts/render_html.py screen.html -o screens/01-home.png --width 402 --height 874 --scale 3

  # A store composition at exact store pixels
  python scripts/render_html.py frame-01.html -o app-store/iphone/en/01-home.png --width 1206 --height 2622

  # Many renders with one browser launch
  python scripts/render_html.py --manifest jobs.json

Manifest format (paths are relative to the manifest file; "fragment" is optional):
  [{"html": "deck/index.html", "fragment": "/3?static", "output": "out/03.png", "width": 1920, "height": 1080, "scale": 1}]

Exit code 0 means every image was written at the expected size. Exit code 1
means a render failed. Exit code 2 means the environment is unusable (for
example no browser was found). Warnings about missing assets, failed requests,
script errors, or content overflowing the canvas are printed per render and do
not change the exit code; use --strict to turn them into failures.
"""

from __future__ import annotations

import argparse
import base64
import glob
import io
import json
import os
import re
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path
from urllib.parse import urlparse

try:
    from PIL import Image
except ImportError:  # Pillow is optional here; the validator still requires it.
    Image = None

BROWSER_ENV = "PITCHENTIC_BROWSER"

# Runs in the page after load. Waits for web fonts, image decoding and two
# animation frames, then reports anything that would make the render wrong.
SETTLE_SCRIPT = r"""
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  try { await Promise.race([document.fonts.ready, sleep(8000)]); } catch (e) {}
  const images = Array.from(document.images);
  await Promise.race([
    Promise.all(images.map((img) => img.decode ? img.decode().catch(() => {}) : null)),
    sleep(8000),
  ]);
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  await sleep(__SETTLE_MS__);
  const root = document.documentElement;
  const failedFonts = [];
  document.fonts.forEach((f) => { if (f.status === 'error') failedFonts.push(f.family); });
  const clips = (el, axis) => el && ['hidden', 'clip'].includes(getComputedStyle(el)['overflow' + axis]);
  return JSON.stringify({
    clipsX: clips(root, 'X') || clips(document.body, 'X'),
    clipsY: clips(root, 'Y') || clips(document.body, 'Y'),
    brokenImages: images.filter((i) => !i.complete || !i.naturalWidth).map((i) => i.currentSrc || i.src),
    failedFonts,
    scrollWidth: Math.max(root.scrollWidth, document.body ? document.body.scrollWidth : 0),
    scrollHeight: Math.max(root.scrollHeight, document.body ? document.body.scrollHeight : 0),
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
  });
})()
"""


class RenderError(Exception):
    pass


# --------------------------------------------------------------------------
# Browser discovery
# --------------------------------------------------------------------------

def candidate_browsers() -> list[str]:
    home = Path.home()
    found: list[str] = []

    if sys.platform == "darwin":
        apps = [
            "Google Chrome.app/Contents/MacOS/Google Chrome",
            "Chromium.app/Contents/MacOS/Chromium",
            "Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
            "Brave Browser.app/Contents/MacOS/Brave Browser",
            "Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary",
        ]
        for base in (Path("/Applications"), home / "Applications"):
            found += [str(base / app) for app in apps]
        playwright_roots = [home / "Library/Caches/ms-playwright"]
        playwright_globs = [
            "chromium-*/chrome-mac*/Chromium.app/Contents/MacOS/Chromium",
            "chromium-*/chrome-mac*/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
            "chromium_headless_shell-*/chrome-*/headless_shell",
            "chromium_headless_shell-*/chrome-*/chrome-headless-shell",
        ]
    elif os.name == "nt":
        roots = [os.environ.get(k) for k in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA")]
        tails = [
            r"Google\Chrome\Application\chrome.exe",
            r"Microsoft\Edge\Application\msedge.exe",
            r"BraveSoftware\Brave-Browser\Application\brave.exe",
            r"Chromium\Application\chrome.exe",
        ]
        for root in filter(None, roots):
            found += [str(Path(root) / tail) for tail in tails]
        playwright_roots = [Path(os.environ.get("LOCALAPPDATA", str(home))) / "ms-playwright"]
        playwright_globs = [
            "chromium-*/chrome-win*/chrome.exe",
            "chromium_headless_shell-*/chrome-*/headless_shell.exe",
            "chromium_headless_shell-*/chrome-*/chrome-headless-shell.exe",
        ]
    else:
        for name in (
            "google-chrome", "google-chrome-stable", "chromium", "chromium-browser",
            "microsoft-edge", "microsoft-edge-stable", "brave-browser", "chrome",
        ):
            path = shutil.which(name)
            if path:
                found.append(path)
        playwright_roots = [home / ".cache/ms-playwright"]
        playwright_globs = [
            "chromium-*/chrome-linux*/chrome",
            "chromium_headless_shell-*/chrome-*/headless_shell",
            "chromium_headless_shell-*/chrome-*/chrome-headless-shell",
        ]

    custom_root = os.environ.get("PLAYWRIGHT_BROWSERS_PATH")
    if custom_root and custom_root != "0":
        playwright_roots.insert(0, Path(custom_root))
    for root in playwright_roots:
        for pattern in playwright_globs:
            found += sorted(glob.glob(str(root / pattern)), reverse=True)
    return found


def find_browser(explicit: str | None) -> str:
    for source, value in (("--browser", explicit), (BROWSER_ENV, os.environ.get(BROWSER_ENV))):
        if value:
            resolved = value if Path(value).is_file() else shutil.which(value)
            if not resolved:
                raise RenderError(f"{source} points to '{value}', which is not an executable browser.")
            return resolved
    for path in candidate_browsers():
        if Path(path).is_file():
            return path
    raise RenderError(
        "No Chromium-based browser was found. Install Chrome, Edge, Brave or Chromium, "
        "or download a private copy with `npx playwright install chromium`, "
        f"or point {BROWSER_ENV} (or --browser) at a browser executable."
    )


# --------------------------------------------------------------------------
# Minimal WebSocket client (RFC 6455), enough for the DevTools protocol
# --------------------------------------------------------------------------

class WebSocket:
    def __init__(self, url: str, timeout: float):
        parsed = urlparse(url)
        self.sock = socket.create_connection((parsed.hostname, parsed.port), timeout=timeout)
        key = base64.b64encode(os.urandom(16)).decode()
        request = (
            f"GET {parsed.path} HTTP/1.1\r\n"
            f"Host: {parsed.hostname}:{parsed.port}\r\n"
            "Upgrade: websocket\r\nConnection: Upgrade\r\n"
            f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n"
        )
        self.sock.sendall(request.encode())
        response = b""
        while b"\r\n\r\n" not in response:
            chunk = self.sock.recv(4096)
            if not chunk:
                raise RenderError("Browser closed the DevTools connection during the handshake.")
            response += chunk
        head, _, rest = response.partition(b"\r\n\r\n")
        if b" 101 " not in head.split(b"\r\n", 1)[0]:
            raise RenderError(f"DevTools handshake failed: {head[:120]!r}")
        self.buffer = rest

    def _read(self, count: int) -> bytes:
        while len(self.buffer) < count:
            chunk = self.sock.recv(max(65536, count - len(self.buffer)))
            if not chunk:
                raise RenderError("Browser closed the DevTools connection.")
            self.buffer += chunk
        data, self.buffer = self.buffer[:count], self.buffer[count:]
        return data

    def _send_frame(self, opcode: int, payload: bytes) -> None:
        header = bytes([0x80 | opcode])
        length = len(payload)
        if length < 126:
            header += bytes([0x80 | length])
        elif length < 65536:
            header += bytes([0x80 | 126]) + struct.pack(">H", length)
        else:
            header += bytes([0x80 | 127]) + struct.pack(">Q", length)
        mask = os.urandom(4)
        masked = bytes(b ^ mask[i % 4] for i, b in enumerate(payload))
        self.sock.sendall(header + mask + masked)

    def send(self, text: str) -> None:
        self._send_frame(0x1, text.encode("utf-8"))

    def recv(self) -> str:
        message = b""
        while True:
            first, second = self._read(2)
            opcode, length = first & 0x0F, second & 0x7F
            if length == 126:
                (length,) = struct.unpack(">H", self._read(2))
            elif length == 127:
                (length,) = struct.unpack(">Q", self._read(8))
            mask = self._read(4) if second & 0x80 else None
            payload = self._read(length)
            if mask:
                payload = bytes(b ^ mask[i % 4] for i, b in enumerate(payload))
            if opcode == 0x9:
                self._send_frame(0xA, payload)
                continue
            if opcode == 0xA:
                continue
            if opcode == 0x8:
                raise RenderError("Browser closed the DevTools connection.")
            message += payload
            if first & 0x80:
                return message.decode("utf-8")

    def close(self) -> None:
        try:
            self.sock.close()
        except OSError:
            pass


# --------------------------------------------------------------------------
# Browser session
# --------------------------------------------------------------------------

class Browser:
    def __init__(self, executable: str, timeout: float):
        self.timeout = timeout
        self.profile = tempfile.mkdtemp(prefix="storify-browser-")
        self.next_id = 0
        self.session: str | None = None
        self.events: list[dict] = []
        self.ws: WebSocket | None = None
        args = [
            executable,
            "--headless=new",
            "--remote-debugging-port=0",
            f"--user-data-dir={self.profile}",
            "--no-first-run",
            "--no-default-browser-check",
            "--disable-extensions",
            "--disable-background-networking",
            "--disable-sync",
            "--hide-scrollbars",
            "--mute-audio",
            "--allow-file-access-from-files",
            "--force-color-profile=srgb",
            "--font-render-hinting=none",
            "about:blank",
        ]
        if sys.platform.startswith("linux"):
            args[1:1] = ["--no-sandbox"] if os.geteuid() == 0 else []
        self.process = subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        try:
            endpoint = self._wait_for_endpoint()
            self.ws = WebSocket(endpoint, timeout)
            target = self.call("Target.createTarget", {"url": "about:blank"}, browser_level=True)
            attached = self.call(
                "Target.attachToTarget", {"targetId": target["targetId"], "flatten": True}, browser_level=True
            )
            self.session = attached["sessionId"]
            for domain in ("Page", "Runtime", "Network"):
                self.call(f"{domain}.enable")
        except Exception:
            self.close()
            raise

    def _wait_for_endpoint(self) -> str:
        result: dict[str, str] = {}
        tail: list[str] = []

        def pump() -> None:
            for raw in self.process.stderr:
                line = raw.decode("utf-8", "replace").strip()
                tail.append(line)
                del tail[:-15]
                match = re.search(r"DevTools listening on (ws://\S+)", line)
                if match and "url" not in result:
                    result["url"] = match.group(1)

        threading.Thread(target=pump, daemon=True).start()
        deadline = time.time() + self.timeout
        while time.time() < deadline:
            if "url" in result:
                return result["url"]
            if self.process.poll() is not None:
                break
            time.sleep(0.05)
        raise RenderError("The browser did not start in headless mode. Last output:\n  " + "\n  ".join(tail[-8:]))

    def call(self, method: str, params: dict | None = None, browser_level: bool = False) -> dict:
        self.next_id += 1
        message_id = self.next_id
        message: dict = {"id": message_id, "method": method, "params": params or {}}
        if self.session and not browser_level:
            message["sessionId"] = self.session
        self.ws.send(json.dumps(message))
        while True:
            reply = json.loads(self.ws.recv())
            if reply.get("id") == message_id:
                if "error" in reply:
                    raise RenderError(f"{method} failed: {reply['error'].get('message')}")
                return reply.get("result", {})
            if "method" in reply:
                self.events.append(reply)

    def wait_for_event(self, name: str) -> dict:
        deadline = time.time() + self.timeout
        while True:
            for index, event in enumerate(self.events):
                if event["method"] == name:
                    del self.events[: index + 1]
                    return event
            if time.time() > deadline:
                raise RenderError(f"Timed out waiting for {name}.")
            reply = json.loads(self.ws.recv())
            if "method" in reply:
                self.events.append(reply)

    def render(self, html: Path, output: Path, width: int, height: int, scale: float, settle_ms: int, fragment: str = "") -> list[str]:
        warnings: list[str] = []
        self.events.clear()
        self.call(
            "Emulation.setDeviceMetricsOverride",
            {"width": width, "height": height, "deviceScaleFactor": scale, "mobile": False},
        )
        url = html.resolve().as_uri() + (("#" + fragment.lstrip("#")) if fragment else "")
        # A fragment-only change is a same-document navigation that fires no load
        # event, so start each fragment render from a blank page.
        if fragment:
            self.call("Page.navigate", {"url": "about:blank"})
            deadline = time.time() + self.timeout
            while not any(e["method"] == "Page.loadEventFired" for e in self.events):
                if time.time() > deadline:
                    break
                reply = json.loads(self.ws.recv())
                if "method" in reply:
                    self.events.append(reply)
            self.events.clear()
        navigation = self.call("Page.navigate", {"url": url})
        if navigation.get("errorText"):
            raise RenderError(f"Could not open {html}: {navigation['errorText']}")

        # Keep every event up to the load event so failed requests can be reported.
        deadline = time.time() + self.timeout
        while not any(e["method"] == "Page.loadEventFired" for e in self.events):
            if time.time() > deadline:
                raise RenderError(f"Timed out loading {html}.")
            reply = json.loads(self.ws.recv())
            if "method" in reply:
                self.events.append(reply)

        evaluation = self.call(
            "Runtime.evaluate",
            {
                "expression": SETTLE_SCRIPT.replace("__SETTLE_MS__", str(int(settle_ms))),
                "awaitPromise": True,
                "returnByValue": True,
            },
        )
        if evaluation.get("exceptionDetails"):
            raise RenderError(f"Page script failed while settling: {evaluation['exceptionDetails'].get('text')}")
        report = json.loads(evaluation["result"]["value"])

        urls: dict[str, str] = {}
        for event in self.events:
            params = event.get("params", {})
            if event["method"] == "Network.requestWillBeSent":
                urls[params["requestId"]] = params["request"]["url"]
            elif event["method"] == "Network.loadingFailed" and not params.get("canceled"):
                url = urls.get(params["requestId"], "unknown URL")
                warnings.append(f"request failed ({params.get('errorText', 'error')}): {url}")
            elif event["method"] == "Network.responseReceived":
                status = params["response"].get("status", 0)
                if status >= 400:
                    warnings.append(f"request returned HTTP {status}: {params['response'].get('url')}")
            elif event["method"] == "Runtime.exceptionThrown":
                details = params.get("exceptionDetails", {})
                text = details.get("exception", {}).get("description") or details.get("text", "script error")
                warnings.append("script error: " + text.splitlines()[0])
        for src in report["brokenImages"]:
            warnings.append(f"image did not load: {src}")
        for family in sorted(set(report["failedFonts"])):
            warnings.append(f"font did not load: {family}")
        if not report["clipsX"] and report["scrollWidth"] > report["viewportWidth"] + 1:
            warnings.append(
                f"content is {report['scrollWidth']}px wide but the canvas is {report['viewportWidth']}px; "
                "the right edge is cut off (set overflow:hidden on body if that is intended)"
            )
        if not report["clipsY"] and report["scrollHeight"] > report["viewportHeight"] + 1:
            warnings.append(
                f"content is {report['scrollHeight']}px tall but the canvas is {report['viewportHeight']}px; "
                "the bottom is cut off (set overflow:hidden on body if that is intended)"
            )

        shot = self.call("Page.captureScreenshot", {"format": "png", "captureBeyondViewport": False})
        data = base64.b64decode(shot["data"])
        expected = (round(width * scale), round(height * scale))
        output.parent.mkdir(parents=True, exist_ok=True)
        wants_jpeg = output.suffix.lower() in {".jpg", ".jpeg"}

        if Image is not None:
            with Image.open(io.BytesIO(data)) as image:
                image.load()
                if image.size != expected:
                    raise RenderError(f"browser returned {image.size[0]}x{image.size[1]}, expected {expected[0]}x{expected[1]}")
                flat = Image.new("RGB", image.size, "white")
                flat.paste(image.convert("RGBA"), mask=image.convert("RGBA").split()[3])
                if wants_jpeg:
                    flat.save(output, "JPEG", quality=95, subsampling=0, optimize=True)
                else:
                    flat.save(output, "PNG", optimize=True)
        else:
            size = struct.unpack(">II", data[16:24])
            if size != expected:
                raise RenderError(f"browser returned {size[0]}x{size[1]}, expected {expected[0]}x{expected[1]}")
            if wants_jpeg:
                raise RenderError("JPEG output needs Pillow (python -m pip install Pillow). Use a .png output instead.")
            output.write_bytes(data)
            warnings.append("Pillow is not installed, so the PNG was not flattened and may contain an alpha channel")
        return warnings

    def close(self) -> None:
        if self.ws:
            try:
                self.call("Browser.close", browser_level=True)
            except Exception:
                pass
            self.ws.close()
        if self.process.poll() is None:
            try:
                self.process.wait(timeout=3)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.wait(timeout=5)
        shutil.rmtree(self.profile, ignore_errors=True)


# --------------------------------------------------------------------------
# CLI
# --------------------------------------------------------------------------

def load_jobs(args: argparse.Namespace, parser: argparse.ArgumentParser) -> list[dict]:
    if args.manifest:
        if args.html or args.output:
            parser.error("--manifest cannot be combined with an HTML file or --output")
        base = args.manifest.resolve().parent
        try:
            entries = json.loads(args.manifest.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            parser.error(f"Could not read manifest {args.manifest}: {exc}")
        if not isinstance(entries, list) or not entries:
            parser.error("The manifest must be a non-empty JSON list of render jobs")
        jobs = []
        for index, entry in enumerate(entries, 1):
            missing = [key for key in ("html", "output", "width", "height") if key not in entry]
            if missing:
                parser.error(f"Manifest job {index} is missing: {', '.join(missing)}")
            jobs.append({
                "html": (base / entry["html"]).resolve(),
                "output": (base / entry["output"]).resolve(),
                "width": int(entry["width"]),
                "height": int(entry["height"]),
                "scale": float(entry.get("scale", 1)),
                "fragment": str(entry.get("fragment", "")),
            })
    else:
        if not args.html or not args.output or not args.width or not args.height:
            parser.error("Give an HTML file with --output, --width and --height, or use --manifest")
        jobs = [{"html": args.html, "output": args.output, "width": args.width, "height": args.height, "scale": args.scale, "fragment": args.fragment or ""}]

    for job in jobs:
        if not job["html"].is_file():
            parser.error(f"HTML file not found: {job['html']}")
        if job["width"] < 1 or job["height"] < 1 or not 0 < job["scale"] <= 8:
            parser.error(f"Invalid size for {job['html'].name}: width/height must be positive and scale between 0 and 8")
        if job["output"].suffix.lower() not in {".png", ".jpg", ".jpeg"}:
            parser.error(f"Output must end in .png, .jpg or .jpeg: {job['output']}")
    return jobs


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("html", nargs="?", type=Path, help="Local HTML file to render")
    parser.add_argument("-o", "--output", type=Path, help="Output image (.png, .jpg or .jpeg)")
    parser.add_argument("--width", type=int, help="Canvas width in CSS pixels")
    parser.add_argument("--height", type=int, help="Canvas height in CSS pixels")
    parser.add_argument("--scale", type=float, default=1.0, help="Device scale factor (default 1). Output pixels = size x scale")
    parser.add_argument("--fragment", help="URL fragment to open, e.g. '/3?static' for slide 3 of a deck")
    parser.add_argument("--manifest", type=Path, help="JSON list of render jobs to run with one browser launch")
    parser.add_argument("--browser", help=f"Browser executable to use (or set {BROWSER_ENV})")
    parser.add_argument("--settle-ms", type=int, default=150, help="Extra wait after fonts and images are ready (default 150)")
    parser.add_argument("--timeout", type=float, default=45.0, help="Seconds to wait for each browser step (default 45)")
    parser.add_argument("--strict", action="store_true", help="Treat warnings (missing assets, overflow, script errors) as failures")
    parser.add_argument("--check", action="store_true", help="Report which browser would be used, then exit")
    args = parser.parse_args()

    try:
        executable = find_browser(args.browser)
    except RenderError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2

    if args.check:
        print(f"Browser: {executable}")
        print("Pillow: " + ("installed" if Image is not None else "NOT installed (python -m pip install Pillow)"))
        return 0

    jobs = load_jobs(args, parser)
    try:
        browser = Browser(executable, args.timeout)
    except (RenderError, OSError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2

    failed = 0
    warned = 0
    try:
        for job in jobs:
            try:
                warnings = browser.render(
                    job["html"], job["output"], job["width"], job["height"], job["scale"], args.settle_ms,
                    job.get("fragment", ""),
                )
            except (RenderError, OSError, socket.timeout) as exc:
                failed += 1
                print(f"[FAIL] {job['html'].name}: {exc}")
                continue
            pixels = f"{round(job['width'] * job['scale'])}x{round(job['height'] * job['scale'])}"
            status = "WARN" if warnings else "OK"
            print(f"[{status}] {job['html'].name} -> {job['output']} ({pixels})")
            for warning in warnings:
                print(f"       - {warning}")
            warned += bool(warnings)
            if warnings and args.strict:
                failed += 1
    finally:
        browser.close()

    print(f"\nRendered {len(jobs) - failed}/{len(jobs)} image(s); {warned} with warnings.")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
