"""Draws the PDF and table samples that visitors can try. Run with reportlab and openpyxl installed: python3 make_document_samples.py"""
import csv
import datetime
import random
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Font
from reportlab.lib.colors import HexColor, white
from reportlab.pdfgen.canvas import Canvas

root = Path(__file__).parents[2] / "apps/web/public/samples"
ink, violet, mint, sand = HexColor("#171636"), HexColor("#6042de"), HexColor("#89ffde"), HexColor("#f5f6f9")


def document(name, title, size):
    canvas = Canvas(str(root / name), pagesize=size, invariant=1)
    canvas.setTitle(title)
    canvas.setAuthor("DdotsKit samples")
    return canvas


def text(canvas, width, height, heading, lines, colour=ink):
    canvas.setFillColor(colour)
    canvas.setFont("Helvetica-Bold", 30)
    canvas.drawString(48, height - 110, heading)
    canvas.setFont("Helvetica", 13)
    for at, line in enumerate(lines):
        canvas.drawString(48, height - 150 - at * 22, line)


width, height = 420, 595
brochure = document("brochure.pdf", "Dune Lamps brochure", (width, height))
brochure.setFillColor(ink)
brochure.rect(0, 0, width, height, stroke=0, fill=1)
brochure.setFillColor(mint)
for x, r in ((110, 18), (180, 30), (285, 48)):
    brochure.circle(x, 250, r, stroke=0, fill=1)
text(brochure, width, height, "Dune Lamps", ["Autumn collection"], white)
brochure.showPage()
for heading, lines, colour in (
    ("The idea", ["Light that sits low and warm,", "made from recycled glass and clay."], violet),
    ("Three sizes", ["Small for a shelf", "Medium for a table", "Large for the floor"], mint),
    ("Care", ["Wipe with a dry cloth.", "Use bulbs of up to 8 watts."], sand),
):
    text(brochure, width, height, heading, lines)
    brochure.setFillColor(colour)
    brochure.roundRect(48, 60, width - 96, 230, 18, stroke=0, fill=1)
    brochure.showPage()
# Laid on its side on purpose, so that turning a page has something to fix.
brochure.setPageSize((width, height))
brochure.saveState()
brochure.translate(width, 0)
brochure.rotate(90)
text(brochure, height, width, "Where to find us", ["Workshop 7, Al Quoz, Dubai", "Sunday to Thursday, 9:00 to 18:00"])
brochure.restoreState()
brochure.showPage()
brochure.save()

prices = document("price-list.pdf", "Dune Lamps price list", (595, 420))
for page, first in enumerate((1, 9)):
    text(prices, 595, 420, "Price list" if page == 0 else "Price list, continued", [f"DL-{n:03}    Lamp {n}    AED {180 + n * 15}" for n in range(first, first + 8)])
    prices.showPage()
prices.save()

random.seed(7)
people = [("Sara Haddad", "sara@example.com", "Dubai"), ("Omar Nasser", "omar@example.com", "Sharjah"), ("ليلى منصور", "layla@example.com", "أبوظبي"), ("Priya Menon", "priya@example.com", "Dubai"), ("Tom Becker", "tom@example.com", "Ajman"), ("Aisha Khan", "aisha@example.com", "Dubai")]
rows = [[f"{n:05}", *person] for n, person in enumerate(people, 1)]
rows += [["00007", "Sara Haddad", "Sara@example.com", "Dubai"], ["00004", *people[3]], ["00008", "Omar N.", "omar@example.com", "Sharjah"], ["00009", "Lina Aziz", "lina@example.com", "Fujairah"]]
with open(root / "customers.csv", "w", newline="", encoding="utf-8") as file:
    csv.writer(file).writerows([["customer", "name", "email", "city"], *rows])

january = [["code", "item", "stock", "price"], *[[f"{n:03}", f"Lamp {n}", random.randint(2, 60), 180 + n * 15] for n in range(1, 25)]]
february = [january[0], *[[code, item, stock + random.choice((0, 0, 0, -3, 5)), price + (20 if n % 9 == 0 else 0)] for n, (code, item, stock, price) in enumerate(january[1:], 1) if n not in (6, 17)]]
february += [["025", "Lamp 25", 12, 555], ["026", "Lamp 26", 8, 570], ["010", "Lamp 10, blue", 4, 330]]
for name, table in (("stock-january.csv", january), ("stock-february.csv", february)):
    with open(root / name, "w", newline="", encoding="utf-8") as file:
        csv.writer(file).writerows(table)

book = Workbook()
sheet = book.active
sheet.title = "Stock"
for row in january:
    sheet.append(row)
deliveries = book.create_sheet("Deliveries")
deliveries.append(["date", "code", "pieces", "note"])
for day, code, pieces, note in ((5, "003", 20, "مستودع دبي"), (12, "011", 8, "=late, call the driver"), (19, "020", 14, "")):
    deliveries.append([datetime.date(2026, 1, day), code, pieces, note])
deliveries["D3"].data_type = "s"
for tab in (sheet, deliveries):
    for cell in tab[1]:
        cell.font = Font(bold=True)
book.save(root / "stock.xlsx")
