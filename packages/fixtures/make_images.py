"""Creates the synthetic images. Run with Pillow installed: python3 make_images.py"""
import math
from pathlib import Path

from PIL import Image, ImageDraw
from PIL.PngImagePlugin import PngInfo

root = Path(__file__).parent / "images"
(root / "pack/again").mkdir(parents=True, exist_ok=True)
(root / "edge").mkdir(exist_ok=True)


def scene(width, height, seed, mode="RGB"):
    small = Image.new("RGB", (64, 40))
    small.putdata([
        tuple(int(128 + 90 * math.sin(x / 11 + seed + band * 2) * math.cos(y / 9 - seed / 3)) for band in range(3))
        for y in range(40) for x in range(64)
    ])
    image = small.resize((width, height), Image.Resampling.BICUBIC)
    draw = ImageDraw.Draw(image)
    for ring in range(12):
        r = width * (0.02 + 0.02 * ring)
        x, y = width * (0.2 + 0.05 * (seed % 12)), height * 0.5
        draw.ellipse([x - r, y - r, x + r, y + r], outline=(23, 22, 54), width=max(1, width // 500))
    if mode == "RGBA":
        mask = Image.new("L", image.size, 0)
        ImageDraw.Draw(mask).ellipse([width * 0.1, height * 0.1, width * 0.9, height * 0.9], fill=255)
        image.putalpha(mask)
    return image


widths = [2000] * 10 + [1200] * 6 + [640] * 4
for number, width in enumerate(widths, 1):
    name = "again/photo-01.jpg" if number == 20 else f"photo-{number:02}.jpg"
    scene(width, width * 5 // 8, number).save(root / "pack" / name, quality=80)

edge = root / "edge"
exif = Image.Exif()
exif[0x0112] = 6
scene(900, 600, 3).save(edge / "turned.jpg", exif=exif)
clear = scene(800, 500, 5, "RGBA")
clear.save(edge / "clear.png")
clear.save(edge / "clear.webp")
palette = scene(800, 500, 5).quantize(32)
palette.info["transparency"] = 0
palette.save(edge / "palette-clear.png")
scene(800, 500, 6).save(edge / "solid.png")
scene(800, 500, 6).save(edge / "lossy.webp")
scene(800, 500, 6).save(edge / "lossless.webp", lossless=True)
scene(300, 200, 7).save(edge / "small.jpg")
good = (root / "pack/photo-01.jpg").read_bytes()
(edge / "damaged.jpg").write_bytes(b"\xff\xd8\xff" + bytes((n * 37) % 251 for n in range(4000)))
start = good.index(b"\xff\xda")
(edge / "no-pixels.jpg").write_bytes(good[:start])


def notes(turn):
    exif = Image.Exif()
    exif.update({0x010F: "Dots", 0x0110: "Camera 7", 0x0112: turn, 0x0131: "Dots 1.0", 0x013B: "Sample Person"})
    exif.get_ifd(0x8769).update({0x9003: "2026:01:15 09:30:00", 0xA431: "SN-0042", 0xA434: "35 mm"})
    exif.get_ifd(0x8825).update({1: "S", 2: (25.0, 12.0, 0.0), 3: "E", 4: (55.0, 16.0, 12.0)})
    return exif


told = scene(600, 400, 9)
told.save(edge / "notes.jpg", exif=notes(6), comment=b"secret comment", xmp=b"<x:xmpmeta>Sample Person</x:xmpmeta>")
with open(edge / "notes.jpg", "ab") as file:
    file.write(b"after the end")
text = PngInfo()
text.add_text("Comment", "secret comment")
told.save(edge / "notes.png", exif=notes(6), pnginfo=text)
told.save(edge / "notes.webp", exif=notes(6), xmp=b"<x:xmpmeta>Sample Person</x:xmpmeta>")
