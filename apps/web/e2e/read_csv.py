"""Reads a CSV file with Python's own csv module."""
import csv
import json
import sys

with open(sys.argv[1], newline="", encoding="utf-8-sig") as file:
    print(json.dumps(list(csv.reader(file))))
