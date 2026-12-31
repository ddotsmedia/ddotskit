"""Writes ZIP files that the website's own code could not make: python3 make_archive.py <file> <kind>"""
import sys
import zipfile

path, kind = sys.argv[1:3]
with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as archive:
    if kind == "crowded":
        for number in range(2001):
            archive.writestr(f"{number}.txt", "x")
    else:
        archive.writestr("docs/one.txt", "first")
        archive.writestr("docs/two.txt", "second")
        archive.writestr("three.txt", "UNIQUE-CONTENT", zipfile.ZIP_STORED)
        archive.writestr("../../outside.txt", "refuse me")
        archive.writestr("/etc/absolute.txt", "refuse me")
        link = zipfile.ZipInfo("shortcut")
        link.create_system = 3
        link.external_attr = 0o120777 << 16
        archive.writestr(link, "/etc/passwd")
data = open(path, "rb").read()
if kind == "damaged":
    assert data.count(b"UNIQUE-CONTENT") == 1
    data = data.replace(b"UNIQUE-CONTENT", b"BROKEN-CONTENT")
open(path, "wb").write(data)
