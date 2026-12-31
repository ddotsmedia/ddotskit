"""Writes the JSON samples that visitors can try: python3 make_json_samples.py"""
import json
from pathlib import Path

root = Path(__file__).parents[2] / "apps/web/public/samples"
root.mkdir(exist_ok=True, parents=True)


def write(name, value):
    (root / name).write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


orders = [
    ("00118", "Sara Haddad", "Dubai", [("Desk lamp", 2, 189.5), ("Bulb", 6, 12)], ["gift"], True),
    ("00119", "Omar Nasser", "Sharjah", [("Floor lamp", 1, 420)], [], False),
    ("00120", "ليلى منصور", "أبوظبي", [("Wall light", 4, 145.25)], ["express", "invoice"], True),
    ("00121", "Priya Menon", "Dubai", [("Desk lamp", 0, 189.5)], ["express"], True),
]
write("orders.json", {"shop": "Three Dots Lighting", "currency": "AED", "orders": [
    {"id": id, "customer": {"name": name, "city": city}, "items": [{"name": item, "pieces": pieces, "price": price} for item, pieces, price in items], "tags": tags, "paid": paid}
    for id, name, city, items, tags, paid in orders]})
write("orders.schema.json", {
    "$schema": "https://json-schema.org/draft/2020-12/schema", "title": "Orders of a day", "type": "object", "required": ["shop", "currency", "orders"],
    "properties": {"shop": {"type": "string"}, "currency": {"enum": ["AED", "SAR", "USD"]}, "orders": {"type": "array", "minItems": 1, "items": {"$ref": "#/$defs/order"}}},
    "$defs": {"order": {"type": "object", "required": ["id", "customer", "items", "paid"], "properties": {
        "id": {"type": "string", "pattern": "^[0-9]{5}$"},
        "customer": {"type": "object", "required": ["name", "city"], "properties": {"name": {"type": "string"}, "city": {"type": "string"}}},
        "items": {"type": "array", "minItems": 1, "items": {"type": "object", "required": ["name", "pieces", "price"], "properties": {"name": {"type": "string"}, "pieces": {"type": "integer", "minimum": 1}, "price": {"type": "number", "minimum": 0}}}},
        "tags": {"type": "array", "items": {"type": "string"}}, "paid": {"type": "boolean"}}, "additionalProperties": False}},
})
old = {"site": {"name": "Three Dots Lighting", "language": "en", "currency": "AED"}, "delivery": {"free": 200, "days": 3, "cities": ["Dubai", "Sharjah"]}, "banner": "Summer sale", "limits": {"items": "20"}}
new = {"site": {"language": "ar", "name": "Three Dots Lighting", "currency": "AED"}, "delivery": {"free": 250, "days": 3, "cities": ["Dubai", "Sharjah", "Ajman"]}, "limits": {"items": 20}, "support": {"hours": "09:00 to 18:00"}}
write("settings-old.json", old)
write("settings-new.json", new)
