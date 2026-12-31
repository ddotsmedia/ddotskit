"""Draws pictures with known colours, and reads one back, with Pillow."""
import json
import sys

from PIL import Image, ImageDraw

kind, path = sys.argv[1:]
red, blue, yellow = (214, 40, 57), (31, 111, 235), (255, 209, 102)
if kind == "stripes":
    image = Image.new("RGB", (1000, 600), blue)
    pen = ImageDraw.Draw(image)
    pen.rectangle((600, 0, 899, 600), fill=red)
    pen.rectangle((900, 0, 1000, 600), fill=yellow)
    image.save(path)
elif kind == "logo":
    image = Image.new("RGBA", (800, 800))
    ImageDraw.Draw(image).ellipse((0, 0, 799, 799), fill=(*red, 255))
    image.save(path)
elif kind == "halves":
    image = Image.new("RGB", (2400, 1200), red)
    image.paste(blue, (1200, 0, 2400, 1200))
    image.save(path)
elif kind == "read":
    image = Image.open(path).convert("RGB")
    width, height = image.size
    print(json.dumps({"size": image.size, "left": image.getpixel((10, height // 2)), "right": image.getpixel((width - 10, height // 2))}))
