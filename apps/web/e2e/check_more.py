"""Checks results of the later tools with Pillow, pypdf and zxing-cpp, independently of the website's code."""
import json
import sys

from PIL import Image, ImageChops, ImageOps
from pypdf import PdfReader

what, *rest = sys.argv[1:]


def largest(first, second):
    assert first.size == second.size, (first.size, second.size)
    return max(high for _, high in ImageChops.difference(first, second).getextrema())


if what == "turned":
    source, result, degrees, mirrored = rest
    # Pillow turns to the left, and the photograph is first shown the way its camera meant it.
    expected = ImageOps.exif_transpose(Image.open(source)).convert("RGBA").rotate(-int(degrees), expand=True)
    if mirrored == "true":
        expected = ImageOps.mirror(expected)
    print(largest(expected, Image.open(result).convert("RGBA")))
elif what == "marked":
    source, result = rest
    difference = ImageChops.difference(Image.open(source).convert("RGB"), Image.open(result).convert("RGB"))
    box = difference.convert("L").point(lambda value: 255 if value > 40 else 0).getbbox()
    print(json.dumps({"size": difference.size, "box": box}))
elif what == "qr":
    import zxingcpp

    print(json.dumps([{"text": code.text, "level": code.ec_level} for code in zxingcpp.read_barcodes(Image.open(rest[0]).convert("RGB"))]))
elif what == "pdf":
    path, password = rest
    reader = PdfReader(path, strict=True)
    locked = reader.is_encrypted
    wrong = bool(reader.decrypt("not the password")) if locked else False
    opened = bool(reader.decrypt(password)) if locked else True
    pages = []
    for page in reader.pages if opened else []:
        places = []
        page.extract_text(visitor_text=lambda text, cm, tm, font, size: text.strip() and places.append([text.strip(), round(tm[4]), round(tm[5]), round(tm[0], 2), round(tm[1], 2)]))
        pages.append({"size": [round(float(page.mediabox.width)), round(float(page.mediabox.height))], "turn": page.rotation, "texts": places, "images": [{"size": list(image.image.size), "corner": list(image.image.convert("RGB").getpixel((2, 2)))} for image in page.images]})
    print(json.dumps({"encrypted": locked, "opensWithWrongPassword": wrong, "method": reader.trailer["/Encrypt"].get_object().get("/V") if locked else None, "bookmarks": len(reader.outline), "pages": pages}))
elif what == "notes":
    image = Image.open(rest[0])
    exif = image.getexif()
    same = largest(Image.open(rest[1]).convert("RGB"), image.convert("RGB"))
    print(json.dumps({"tags": sorted(exif), "place": len(exif.get_ifd(0x8825)), "camera": len(exif.get_ifd(0x8769)), "info": sorted(set(image.info) & {"xmp", "comment", "Comment"}), "difference": same}))
elif what == "greys":
    image = Image.open(rest[0]).convert("RGB")
    red, green, blue = image.split()
    print(json.dumps({"size": image.size, "spread": max(ImageChops.difference(red, other).getextrema()[1] for other in (green, blue))}))
elif what == "unzip":
    import zipfile
    from pathlib import Path

    with zipfile.ZipFile(rest[0]) as archive:
        archive.extractall(rest[1])
    print(json.dumps([str(path) for path in Path(rest[1]).rglob("*") if path.is_file()]))
