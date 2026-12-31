"""Makes PDF and Excel files for the tests: python3 make_document.py <kind> <path>"""
import io
import sys

from openpyxl import Workbook
from pypdf import PdfReader, PdfWriter
from pypdf.generic import ArrayObject, DictionaryObject, NameObject, NumberObject, TextStringObject

kind, path = sys.argv[1:3]


def pages(*texts):
    """Each page has its own width and text, so it can be recognised in any order."""
    writer = PdfWriter()
    for at, text in enumerate(texts):
        page = writer.add_blank_page(300 + at * 10, 400)
        page[NameObject("/Resources")] = DictionaryObject({NameObject("/Font"): DictionaryObject({NameObject("/F1"): DictionaryObject({NameObject("/Type"): NameObject("/Font"), NameObject("/Subtype"): NameObject("/Type1"), NameObject("/BaseFont"): NameObject("/Helvetica")})})})
        stream = writer._add_object(__import__("pypdf").generic.StreamObject.initialize_from_dictionary({"/Length": 0, "__streamdata__": f"BT /F1 40 Tf 40 200 Td ({text}) Tj ET".encode()}))
        page[NameObject("/Contents")] = stream
    return writer


if kind in ("a", "b", "long", "locked", "signed", "form"):
    writer = pages(*{"a": ["A1", "A2"], "b": ["B1"], "long": [f"L{n}" for n in range(1, 13)]}.get(kind, ["X1", "X2"]))
    if kind == "a":
        writer.add_outline_item(title="Second page", page_number=1)
    if kind == "locked":
        writer.encrypt("sesame", algorithm="AES-256")
    if kind in ("signed", "form"):
        page = writer.pages[0]
        field = DictionaryObject({NameObject("/Type"): NameObject("/Annot"), NameObject("/Subtype"): NameObject("/Widget"), NameObject("/T"): TextStringObject("name"), NameObject("/Rect"): ArrayObject(NumberObject(n) for n in (40, 40, 140, 60)), NameObject("/FT"): NameObject("/Sig" if kind == "signed" else "/Tx"), NameObject("/P"): page.indirect_reference})
        if kind == "signed":
            field[NameObject("/V")] = writer._add_object(DictionaryObject({NameObject("/Type"): NameObject("/Sig"), NameObject("/Filter"): NameObject("/Adobe.PPKLite"), NameObject("/ByteRange"): ArrayObject(NumberObject(n) for n in (0, 10, 20, 10))}))
        else:
            field[NameObject("/V")] = TextStringObject("Layla")
        reference = writer._add_object(field)
        page[NameObject("/Annots")] = ArrayObject([reference])
        writer._root_object[NameObject("/AcroForm")] = DictionaryObject({NameObject("/Fields"): ArrayObject([reference]), NameObject("/SigFlags"): NumberObject(3 if kind == "signed" else 0)})
    writer.write(path)
elif kind == "workbook":
    book = Workbook()
    first = book.active
    first.title = "People"
    for row in (["id", "name", "note"], ["001", "ليلى", "=1+1"], ["2", " Tom ", 'said "hi", twice'], [3, True, 1.5]):
        first.append(row)
    first["C2"].data_type = "s"
    book.create_sheet("Prices").append(["a", 0.1])
    book.create_sheet("Nothing")
    book.save(path)
