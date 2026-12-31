import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { chooseFiles, outcome, python, takeFile } from "./pack.ts";

const open = (page: Page, slug: string) => page.goto(`/tools/${slug}/`);
const add = (page: Page, files: string[]) => chooseFiles(page, /^(Choose|Add) .*(JSON|file).*$/, files);
const run = (page: Page) => page.getByRole("button", { name: /^Make \d+ files?$/ }).click();
const ready = (page: Page, text = "1 file is ready") => expect(outcome(page)).toHaveText(text, { timeout: 20_000 });
const save = async (page: Page) => readFileSync((await takeFile(page, "Save file")).path);
/** Read by Python's own csv module. */
const rows = async (page: Page) => JSON.parse(python("read_csv.py", (await takeFile(page, "Save file")).path)) as string[][];
function file(name: string, content: unknown) {
  const path = test.info().outputPath(name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, typeof content === "string" ? content : JSON.stringify(content));
  return path;
}

test("format JSON shows the error, takes a correction and keeps every digit", async ({ page }) => {
  await open(page, "format-json");
  await expect(page.getByRole("button", { name: "Choose JSON files" })).toBeEnabled();
  await page.getByLabel("Or paste your JSON here").fill('{\n  "id": 12345678901234567890,\n  "name": \'Sara\'\n}');
  await page.getByRole("button", { name: "Use this text" }).click();
  await expect(page.getByText("JSON uses double quotation marks, not single ones.")).toBeVisible();
  await expect(page.getByText("Line 3, column 11")).toBeVisible();
  await expect(page.locator(".code [data-wrong] mark")).toHaveText("'");
  await expect(page.getByRole("button", { name: /^Make/ })).toBeDisabled();
  await page.getByRole("button", { name: "Edit text of pasted.json" }).click();
  await page.getByLabel("Edit text").fill('{"b": 12345678901234567890, "a": ["ليلى", 1.50], "2": 1, "1": 2}');
  await page.getByRole("button", { name: "Check again" }).click();
  await expect(page.getByText("1 line. Valid JSON")).toBeFocused();
  await run(page);
  await ready(page);
  const expected = '{\n  "b": 12345678901234567890,\n  "a": [\n    "ليلى",\n    1.50\n  ],\n  "2": 1,\n  "1": 2\n}\n';
  expect((await save(page)).toString()).toBe(expected);
  await page.getByRole("button", { name: "Change settings" }).click();
  await page.getByLabel("Layout").selectOption("Smallest, on one line");
  await page.getByLabel("Sort keys by name").check();
  await run(page);
  await ready(page);
  expect((await save(page)).toString().trim()).toBe('{"1":2,"2":1,"a":["ليلى",1.50],"b":12345678901234567890}');
});

test("validate JSON finds each problem with its line, and never follows a remote reference", async ({ page }) => {
  let outside = 0;
  await page.route("https://example.com/**", (route) => (outside++, route.abort()));
  const schema = { $schema: "http://json-schema.org/draft-07/schema#", type: "object", required: ["name", "age"], properties: { name: { type: "string" }, age: { type: "integer", minimum: 18 } }, additionalProperties: false };
  await open(page, "validate-json");
  await add(page, [file("person.schema.json", schema), file("good.json", { name: "Omar", age: 30 }), file("bad.json", '{\n  "name": 5,\n  "age": 12,\n  "extra": true\n}')]);
  await expect(page.getByTestId("progress")).toHaveText("2 files to check");
  await run(page);
  await ready(page, "2 files are ready");
  await expect(page.getByText("This file follows the schema")).toHaveCount(1);
  await expect(page.getByRole("region", { name: "Problems in bad.json" }).locator("tbody tr")).toHaveText([/2.*\/name.*The type must be .*string/, /3.*\/age.*The number must be .*18.* or more/, /4.*\/extra.*This key is not allowed/]);

  await chooseFiles(page, "Start with other files", [file("remote.schema.json", { $schema: "https://json-schema.org/draft/2020-12/schema", properties: { a: { $ref: "https://example.com/other.json" } } }), file("any.json", { a: 1 })]);
  await expect(page.getByText(/^This schema refers to a part that is not in the file/)).toBeVisible();
  expect(outside).toBe(0);
});

test("compare JSON reports paths, values and types, by position or by key", async ({ page }) => {
  const first = file("old.json", { shop: { a: 1, b: "10" }, list: [{ id: 1, n: 5 }, { id: 2, n: 6 }], gone: null });
  const second = file("new.json", { list: [{ id: 2, n: 6 }, { id: 1, n: 7 }], shop: { b: 10, a: 1.0 } });
  await open(page, "compare-json");
  await add(page, [first, second]);
  await page.getByRole("radio", { name: "By a key" }).check();
  await run(page);
  await ready(page);
  await expect(page.locator(".tally dd")).toHaveText(["1", "1", "1", "0"]);
  const report = await rows(page);
  expect(report[0]).toEqual(["Result", "Place", "First type", "Second type", "First file", "Second file"]);
  expect(report.slice(1).map(([kind, , ...values]) => [kind, ...values.slice(2)]).sort()).toEqual([["Changed", "5", "7"], ["Only in the first file", "null", ""], ["Other type", "10", "10"]]);
  await page.getByRole("button", { name: "Change settings" }).click();
  await page.getByRole("radio", { name: "By position" }).check();
  await run(page);
  await expect(page.locator(".tally dd")).toHaveText(["4", "1", "1", "0"]);
});

test("JSON to CSV follows the chosen policy for lists and stops formulas", async ({ page }) => {
  const orders = file("orders.json", '{"orders": [{"id": 12345678901234567890, "who": {"name": "ليلى"}, "tags": ["a", "b"], "note": "=1+1"}, {"id": 2, "who": {"name": "Tom"}, "tags": [], "note": "x"}]}');
  await open(page, "json-to-csv");
  await add(page, [orders]);
  await expect(page.locator(".sheet th")).toHaveText(["id", "who.name", "note", "tags"]);
  const make = async (policy: string) => {
    await page.getByLabel("Lists inside a record").selectOption(policy);
    await run(page);
    await ready(page);
    const table = await rows(page);
    await page.getByRole("button", { name: "Change settings" }).click();
    return table;
  };
  const long = "12345678901234567890";
  expect(await make("One row for each item")).toEqual([["id", "who.name", "note", "tags"], [long, "ليلى", "'=1+1", "a"], [long, "ليلى", "'=1+1", "b"], ["2", "Tom", "x", ""]]);
  expect(await make("Joined in one cell")).toEqual([["id", "who.name", "tags", "note"], [long, "ليلى", "a; b", "'=1+1"], ["2", "Tom", "", "x"]]);
  expect((await make("One column for each item"))[0]).toEqual(["id", "who.name", "tags.0", "tags.1", "note"]);
  expect((await make("Kept as JSON text"))[1]![2]).toBe('["a","b"]');
});
