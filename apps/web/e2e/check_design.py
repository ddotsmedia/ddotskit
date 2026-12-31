"""Reads finished icons and pictures with Pillow, independently of the website's code."""
import io
import json
import sys
import zipfile

from PIL import Image

archive = zipfile.ZipFile(sys.argv[1])
assert archive.testzip() is None
found = {}
for name in archive.namelist():
    content = archive.read(name)
    if name.endswith((".png", ".ico", ".jpg", ".webp")):
        image = Image.open(io.BytesIO(content))
        sizes = sorted(image.info["sizes"]) if image.format == "ICO" else [image.size]
        pixels = image.convert("RGBA")
        width, height = image.size
        found[name] = {"format": image.format, "sizes": sizes, "corner": pixels.getpixel((0, 0)), "middle": pixels.getpixel((width // 2, height // 2)), "edge": pixels.getpixel((width // 2, 2))}
    else:
        found[name] = content.decode("utf-8")
print(json.dumps(found))
