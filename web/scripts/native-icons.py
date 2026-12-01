"""Draws the phone apps' icons and splash screens from the desktop app's icon,
at the sizes Capacitor's native projects already use.

    python3 scripts/native-icons.py
"""
import glob
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ICON = Image.open(ROOT / "../app/src-tauri/icons/icon.png").convert("RGBA")
BACKGROUND = (250, 250, 250, 255)  # the app's page colour, #fafafa


def icon_on(size, scale, background=BACKGROUND):
    """The icon, `scale` of the width, centred on a square of `size`."""
    canvas = Image.new("RGBA", (size, size), background)
    side = round(size * scale)
    canvas.alpha_composite(ICON.resize((side, side), Image.LANCZOS), ((size - side) // 2,) * 2)
    return canvas


def splash(width, height):
    canvas = Image.new("RGBA", (width, height), BACKGROUND)
    side = round(min(width, height) * 0.28)
    canvas.alpha_composite(
        ICON.resize((side, side), Image.LANCZOS), ((width - side) // 2, (height - side) // 2)
    )
    return canvas


res = ROOT / "android/app/src/main/res"
for path in glob.glob(str(res / "mipmap-*/ic_launcher*.png")):
    size = Image.open(path).size[0]
    if path.endswith("_foreground.png"):
        # Adaptive icons crop to the middle 66 of 108 units.
        image = icon_on(size, 0.6, (0, 0, 0, 0))
    else:
        image = icon_on(size, 1.0, (0, 0, 0, 0))
    image.save(path)
for path in glob.glob(str(res / "drawable*/splash.png")):
    width, height = Image.open(path).size
    splash(width, height).convert("RGB").save(path)
(res / "values/ic_launcher_background.xml").write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
    '    <color name="ic_launcher_background">#FAFAFA</color>\n</resources>\n'
)

def full_bleed_icon(size):
    """The icon's square without its margin and round corners, edge to edge,
    for iOS, which rounds the corners itself."""
    left, top, right, bottom = ICON.getchannel("A").point(lambda a: 255 if a > 200 else 0).getbbox()
    square = ICON.crop((left, top, right, bottom))
    w, h = square.size
    # The corners are transparent: fill behind with the square's own diagonal
    # gradient, sampled just inside its straight edges.
    start = square.getpixel((w // 2, 2))[:3]
    end = square.getpixel((w // 2, h - 3))[:3]
    first = square.getpixel((2, h // 2))[:3]
    last = square.getpixel((w - 3, h // 2))[:3]
    top_left = tuple((a + b) // 2 for a, b in zip(start, first))
    bottom_right = tuple((a + b) // 2 for a, b in zip(end, last))
    canvas = Image.new("RGBA", (size, size))
    pixels = canvas.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * (size - 1))
            pixels[x, y] = tuple(
                round(a + (b - a) * t) for a, b in zip(top_left, bottom_right)
            ) + (255,)
    canvas.alpha_composite(square.resize((size, size), Image.LANCZOS))
    return canvas


ios = ROOT / "ios/App/App/Assets.xcassets"
# The App Store wants an opaque 1024 px square.
full_bleed_icon(1024).convert("RGB").save(ios / "AppIcon.appiconset/AppIcon-512@2x.png")
# The Apple Watch app's icon; watchOS crops it to a circle.
full_bleed_icon(1024).convert("RGB").save(
    ROOT / "ios/App/Watch/Assets.xcassets/AppIcon.appiconset/AppIcon.png"
)
for path in glob.glob(str(ios / "Splash.imageset/*.png")):
    width, height = Image.open(path).size
    splash(width, height).convert("RGB").save(path)
print("icons and splash screens written")
