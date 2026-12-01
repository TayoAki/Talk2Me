#!/usr/bin/env python3
"""Generates Marshmemos' app and tray icons from the SVG drawings below.

Usage (from app/):  python3 scripts/generate-icons.py
Needs `rsvg-convert` (librsvg) and `bunx tauri icon` (the Tauri CLI, installed
as a dev dependency). Writes src-tauri/icons/* and the tray PNGs in
src-tauri/resources/, keeping the file names the Rust code already loads.
"""

import os
import shutil
import subprocess
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICONS = os.path.join(ROOT, "src-tauri", "icons")
RESOURCES = os.path.join(ROOT, "src-tauri", "resources")
SOURCE_DIR = os.path.join(ICONS, "source")

INDIGO = "#5B5BF6"
VIOLET = "#A855F7"
RED = "#EF4444"
AMBER = "#F59E0B"

GRADIENT = f"""<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="{INDIGO}"/><stop offset="1" stop-color="{VIOLET}"/></linearGradient></defs>"""

# A speech bubble with a microphone cut out of it, on a rounded square.
APP_ICON = f"""<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
{GRADIENT}
<rect x="80" y="80" width="864" height="864" rx="196" fill="url(#g)"/>
<path d="M512 238c-168 0-296 110-296 250 0 74 36 140 95 186l-25 116 122-63c33 9 68 13 104 13
         168 0 296-110 296-252S680 238 512 238z" fill="#fff"/>
<rect x="455" y="330" width="114" height="200" rx="57" fill="url(#g)"/>
<path d="M404 466c0 60 48 106 108 106s108-46 108-106" fill="none" stroke="url(#g)"
      stroke-width="32" stroke-linecap="round"/>
<path d="M512 574v58" stroke="url(#g)" stroke-width="32" stroke-linecap="round"/>
</svg>"""


def mic(color: str) -> str:
    """A 64x64 microphone glyph."""
    return f"""<rect x="23" y="6" width="18" height="32" rx="9" fill="{color}"/>
<path d="M14 28c0 10 8 18 18 18s18-8 18-18" fill="none" stroke="{color}" stroke-width="5" stroke-linecap="round"/>
<path d="M32 46v10M22 58h20" stroke="{color}" stroke-width="5" stroke-linecap="round"/>"""


def badge(kind: str) -> str:
    """A small status mark in the lower right corner."""
    if kind == "recording":
        return f'<circle cx="51" cy="51" r="11" fill="{RED}" stroke="#fff" stroke-width="2"/>'
    if kind == "transcribing":
        return "".join(
            f'<circle cx="{cx}" cy="56" r="4.5" fill="{AMBER}"/>' for cx in (38, 49, 60)
        )
    if kind == "warning":
        return (
            f'<path d="M51 36 64 60H38z" fill="{AMBER}" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>'
            '<path d="M51 44v8" stroke="#fff" stroke-width="3" stroke-linecap="round"/>'
            '<circle cx="51" cy="56" r="1.8" fill="#fff"/>'
        )
    return ""


def tray(color: str, kind: str, gradient: bool = False) -> str:
    fill = "url(#g)" if gradient else color
    defs = GRADIENT if gradient else ""
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
{defs}{mic(fill)}{badge(kind)}</svg>"""


# (file name, svg). White glyphs show on dark menu bars, black on light ones;
# the "colored" theme uses the brand gradient.
TRAY = [
    ("tray_idle.png", tray("#FFFFFF", "idle")),
    ("tray_idle_dark.png", tray("#000000", "idle")),
    ("tray_recording.png", tray("#FFFFFF", "recording")),
    ("tray_recording_dark.png", tray("#000000", "recording")),
    ("tray_transcribing.png", tray("#FFFFFF", "transcribing")),
    ("tray_transcribing_dark.png", tray("#000000", "transcribing")),
    ("tray_idle_warning.png", tray("#FFFFFF", "warning")),
    ("tray_idle_warning_dark.png", tray("#000000", "warning")),
    ("handy.png", tray("", "idle", gradient=True)),
    ("handy_warning.png", tray("", "warning", gradient=True)),
    ("recording.png", tray("", "recording", gradient=True)),
    ("transcribing.png", tray("", "transcribing", gradient=True)),
]


def render(svg: str, out: str, size: int) -> None:
    with tempfile.NamedTemporaryFile("w", suffix=".svg", delete=False) as f:
        f.write(svg)
        path = f.name
    try:
        subprocess.run(
            ["rsvg-convert", "-w", str(size), "-h", str(size), "-o", out, path], check=True
        )
    finally:
        os.unlink(path)


def main() -> None:
    os.makedirs(SOURCE_DIR, exist_ok=True)
    with open(os.path.join(SOURCE_DIR, "app-icon.svg"), "w") as f:
        f.write(APP_ICON)

    master = os.path.join(SOURCE_DIR, "app-icon-1024.png")
    render(APP_ICON, master, 1024)
    subprocess.run(
        ["bunx", "tauri", "icon", master, "--output", ICONS], check=True, cwd=ROOT
    )
    shutil.copyfile(os.path.join(ICONS, "128x128@2x.png"), os.path.join(ICONS, "logo.png"))

    for name, svg in TRAY:
        render(svg, os.path.join(RESOURCES, name), 64)
    print(f"Wrote app icons to {ICONS} and {len(TRAY)} tray icons to {RESOURCES}")


if __name__ == "__main__":
    main()
