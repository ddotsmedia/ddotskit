"""Reads finished documents with pypdf and openpyxl, independently of the website's code."""
import json
import sys

from openpyxl import load_workbook
from pypdf import PdfReader

path = sys.argv[1]
with open(path, "rb") as file:
    start = file.read(4)
if start == b"%PDF":
    reader = PdfReader(path, strict=True)
    with open(path, "rb") as file:
        raw = file.read()
    root = reader.trailer["/Root"]
    print(json.dumps({
        "pages": [{"text": page.extract_text().strip(), "turn": page.rotation, "width": float(page.mediabox.width)} for page in reader.pages],
        "encrypted": reader.is_encrypted,
        "bookmarks": len(reader.outline),
        "fields": {name: str(field.get("/V", "")) for name, field in (reader.get_fields() or {}).items()},
        "signed": b"/ByteRange" in raw,
    }))
else:
    # Downloads have no extension, which openpyxl asks for when it is given a path.
    book = load_workbook(open(path, "rb"))
    print(json.dumps({sheet.title: [[{"value": cell.value, "type": cell.data_type} if cell.data_type == "f" else cell.value for cell in row] for row in sheet.iter_rows()] for sheet in book}, default=str))
