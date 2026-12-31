"""Reads an exported ZIP with Python's own ZIP reader and Pillow, independently of the website's code."""
import hashlib
import io
import json
import sys
import zipfile

from PIL import Image


def describe(name, data):
    image = Image.open(io.BytesIO(data))
    image.load()
    rgb = image.convert("RGB")
    return {
        "name": name,
        "bytes": len(data),
        "format": image.format,
        "signature": data[:4].decode("latin1") + data[8:12].decode("latin1"),
        "width": image.width,
        "height": image.height,
        # Chrome adds a standard sRGB colour profile of its own, which says nothing about the source.
        "metadata": sorted({"exif", "xmp", "comment", "iptc"} & set(image.info)),
        "corners": [rgb.getpixel((x, y)) for x, y in ((2, 2), (image.width - 3, 2), (2, image.height - 3))],
        "alpha": image.convert("RGBA").getpixel((2, 2))[3],
    }


with zipfile.ZipFile(sys.argv[1]) as archive:
    assert archive.testzip() is None, "a checksum in the ZIP is wrong"
    images, files, manifest = [], [], None
    for entry in archive.infolist():
        data = archive.read(entry)
        if entry.filename == "manifest.json":
            manifest = json.loads(data)
            continue
        files.append({"name": entry.filename, "sha256": hashlib.sha256(data).hexdigest(), "date": "%d-%02d-%02d" % entry.date_time[:3], "bytes": len(data), "packed": entry.compress_size})
        if entry.filename.lower().endswith((".jpg", ".png", ".webp")):
            images.append(describe(entry.filename, data))
print(json.dumps({"images": images, "files": files, "manifest": manifest}))
