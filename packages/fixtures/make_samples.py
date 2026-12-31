"""Draws the sample files that visitors can try. Run with Pillow installed: python3 make_samples.py"""
import math
import zipfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

root = Path(__file__).parents[2] / "apps/web/public/samples"
root.mkdir(parents=True, exist_ok=True)


def dunes(size, sky, sand, seed):
    """Layered hills under a low sun."""
    width, height = size
    image = Image.new("RGB", size)
    draw = ImageDraw.Draw(image)
    for y in range(height):
        t = y / height
        draw.line([(0, y), (width, y)], fill=tuple(int(a + (b - a) * t) for a, b in zip(*sky)))
    sun = (width * (0.25 + 0.12 * seed), height * 0.36)
    r = height * 0.09
    draw.ellipse([sun[0] - r, sun[1] - r, sun[0] + r, sun[1] + r], fill=(255, 244, 214))
    for layer in range(5):
        base = height * (0.46 + 0.12 * layer)
        points = [(x, base + height * 0.05 * math.sin(x / width * (4 + layer) + seed * 1.7 + layer * 2.1) + height * 0.02 * math.sin(x / width * 17 + layer)) for x in range(0, width + 8, 8)]
        shade = 1 - layer * 0.17
        draw.polygon([*points, (width, height), (0, height)], fill=tuple(int(c * shade) for c in sand))
    return image.filter(ImageFilter.GaussianBlur(0.8))


dawn = dunes((2000, 1250), ((74, 66, 140), (250, 190, 150)), (226, 160, 110), 1)
noon = dunes((2400, 1600), ((70, 140, 200), (220, 235, 240)), (222, 190, 140), 2)
dawn.save(root / "dunes-dawn.jpg", quality=86)
noon.save(root / "dunes-noon.jpg", quality=86)

told = Image.Exif()
told.update({0x010F: "Dots", 0x0110: "Camera 7", 0x0131: "Dots 1.0", 0x013B: "Sample Person"})
told.get_ifd(0x8769).update({0x9003: "2026:01:15 17:42:00", 0xA431: "SN-0042", 0xA434: "35 mm"})
# Somewhere in the dunes, away from any address.
told.get_ifd(0x8825).update({1: "N", 2: (24.0, 50.0, 0.0), 3: "E", 4: (55.0, 40.0, 0.0)})
dunes((1600, 1000), ((92, 70, 130), (252, 170, 120)), (214, 140, 100), 3).save(root / "photo-with-details.jpg", quality=84, exif=told)

mark = Image.new("RGBA", (900, 900), (0, 0, 0, 0))
draw = ImageDraw.Draw(mark)
for x, r in ((190, 60), (390, 95), (660, 140)):
    draw.ellipse([x - r, 450 - r, x + r, 450 + r], fill=(96, 66, 222, 255))
mark.save(root / "three-dots-clear.png")

notes = "Opening hours\n\nSunday to Thursday, 9:00 to 18:00\nFriday, 14:00 to 20:00\n" * 20
prices = "item,price\n" + "".join(f"Lamp {n},{40 + n * 7}\n" for n in range(1, 60))
(root / "opening-hours.txt").write_text(notes)
(root / "opening-hours-copy.txt").write_text(notes)
(root / "prices.csv").write_text(prices)
(root / "prices.csv.001").write_text(prices[:400])
(root / "prices.csv.002").write_text(prices[400:])

with zipfile.ZipFile(root / "sample.zip", "w", zipfile.ZIP_DEFLATED) as archive:
    for name, content in (("shop/opening-hours.txt", notes.encode()), ("shop/prices.csv", prices.encode()), ("shop/pictures/dunes-dawn.jpg", (root / "dunes-dawn.jpg").read_bytes()), ("read-me.txt", b"These files are samples made for DdotsKit.\n")):
        archive.writestr(zipfile.ZipInfo(name, (2026, 1, 15, 9, 30, 0)), content, zipfile.ZIP_DEFLATED)
