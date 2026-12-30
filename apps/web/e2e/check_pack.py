"""Decodes an exported ZIP with Pillow, independently of the website's own code, and prints what it holds."""
import io
import json
import sys
import zipfile

from PIL import Image

with zipfile.ZipFile(sys.argv[1]) as archive:
    assert archive.testzip() is None, "a checksum in the ZIP is wrong"
    images, manifest = [], None
    for entry in archive.infolist():
        data = archive.read(entry)
        if entry.filename == "manifest.json":
            manifest = json.loads(data)
            continue
        image = Image.open(io.BytesIO(data))
        image.load()
        rgb = image.convert("RGB")
        images.append({
            "name": entry.filename,
            "bytes": len(data),
            "format": image.format,
            "signature": data[:4].decode("latin1") + data[8:12].decode("latin1"),
            "width": image.width,
            "height": image.height,
            # Chrome adds a standard sRGB colour profile of its own, which says nothing about the source.
            "metadata": sorted({"exif", "xmp", "comment", "iptc"} & set(image.info)),
            "corners": [rgb.getpixel((x, y)) for x, y in ((2, 2), (image.width - 3, 2), (2, image.height - 3))],
            "alpha": image.convert("RGBA").getpixel((2, 2))[3],
        })
print(json.dumps({"images": images, "manifest": manifest}))
