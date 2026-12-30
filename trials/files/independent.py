"""Reads and writes files with software other than the libraries under trial."""
import json
import sys

import openpyxl
import pypdf

action, path = sys.argv[1:3]
if action == "read-xlsx":
    rows = [[(cell.value, cell.data_type) for cell in row] for row in openpyxl.load_workbook(path).active.iter_rows()]
    print(json.dumps(rows))
elif action == "write-xlsx":
    book = openpyxl.Workbook()
    for value in json.load(sys.stdin):
        cell = book.active.cell(row=book.active.max_row + (book.active["A1"].value is not None), column=1)
        cell.value = value
        cell.data_type = "s"
    book.save(path)
elif action == "read-pdf":
    reader = pypdf.PdfReader(path)
    if reader.is_encrypted and not reader.decrypt(sys.argv[3]):
        sys.exit("wrong password")
    print(json.dumps([[int(page.mediabox.width), page.rotation, page.extract_text()] for page in reader.pages]))
elif action == "encrypt-pdf":
    writer = pypdf.PdfWriter(clone_from=path)
    writer.encrypt("open-me", algorithm=sys.argv[4])
    writer.write(sys.argv[3])
