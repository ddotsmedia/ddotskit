"""Prints the largest difference in any channel between a picture and Pillow's own crop of its source."""
import sys

from PIL import Image, ImageChops

source, result, x, y, width, height = *sys.argv[1:3], *map(int, sys.argv[3:7])
expected = Image.open(source).convert("RGB").crop((x, y, x + width, y + height))
actual = Image.open(result).convert("RGB")
assert actual.size == expected.size, actual.size
print(max(high for _, high in ImageChops.difference(expected, actual).getextrema()))
