import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { chooseFiles, outcome, python, takeFile } from "./pack.ts";

type Pdf = { pages: { text: string; turn: number; width: number }[]; encrypted: boolean; bookmarks: number; fields: Record<string, string>; signed: boolean };
type Book = Record<string, unknown[][]>;

const open = (page: Page, slug: string) => page.goto(`/tools/${slug}/`);
const read = <Kind>(path: string) => JSON.parse(python("check_document.py", path)) as Kind;
const hash = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");
const add = (page: Page, files: string[]) => chooseFiles(page, /^(Choose|Add) .*(files|PDF|file)$/, files);
const ready = (page: Page, text: string) => expect(outcome(page)).toHaveText(text, { timeout: 20_000 });
const makeFiles = (page: Page) => page.getByRole("button", { name: /^Make \d+ files?$/ }).click();
const pageButton = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const save = async (page: Page) => (await takeFile(page, "Save file")).path;

function place(name: string) {
  const path = test.info().outputPath(name);
  mkdirSync(join(path, ".."), { recursive: true });
  return path;
}
function made(kind: string, name = `${kind}.pdf`) {
  const path = place(name);
  python("make_document.py", kind, path);
  return path;
}
function text(name: string, content: string | Uint8Array) {
  const path = place(name);
  writeFileSync(path, content);
  return path;
}
/** The order on screen, such as "B1 A1 A2". */
const order = (page: Page) => page.locator(".pages button").evaluateAll((buttons) => buttons.map((button) => /Page (\d+) of (\w)\.pdf/.exec(button.getAttribute("aria-label")!)!.slice(1).reverse().join("").toUpperCase()).join(" "));

test("Demonstration C: merge, move with the keyboard, rotate one page, undo and redo", async ({ page }) => {
  const [a, b] = [made("a"), made("b")];
  const before = [hash(a), hash(b)];
  await open(page, "merge-pdf");
  await add(page, [a, b]);
  await expect.poll(() => order(page)).toBe("A1 A2 B1");
  await pageButton(page, "Page 1 of b.pdf, position 3").focus();
  await page.keyboard.press("Alt+ArrowLeft");
  await expect(page.locator(".board [role=status]")).toHaveText("Now at position 2 of 3");
  await expect(pageButton(page, "Page 1 of b.pdf, position 2")).toBeFocused();
  await page.keyboard.press("Alt+ArrowLeft");
  await expect.poll(() => order(page)).toBe("B1 A1 A2");
  await pageButton(page, "Page 2 of a.pdf, position 3").click();
  await pageButton(page, "Turn right").click();
  await expect(pageButton(page, "Page 2 of a.pdf, position 3, turned 90 degrees")).toBeVisible();
  await pageButton(page, "Undo").click();
  await expect(pageButton(page, "Page 2 of a.pdf, position 3, turned 90 degrees")).toHaveCount(0);
  await pageButton(page, "Redo").click();
  await makeFiles(page);
  await ready(page, "1 file is ready");
  const merged = read<Pdf>(await save(page));
  expect(merged.pages).toEqual([{ text: "B1", turn: 0, width: 300 }, { text: "A1", turn: 0, width: 300 }, { text: "A2", turn: 90, width: 310 }]);
  expect([hash(a), hash(b)]).toEqual(before);
});

test("a protected PDF needs its password, and the copy needs none", async ({ page }) => {
  await open(page, "merge-pdf");
  await add(page, [made("locked")]);
  await expect(page.getByText("This PDF is protected.")).toBeVisible();
  await page.getByLabel("Password for this file").fill("wrong");
  await pageButton(page, "Unlock").click();
  await expect(page.getByText("That password did not open the file.")).toBeVisible();
  await page.getByLabel("Password for this file").fill("sesame");
  await pageButton(page, "Unlock").click();
  await expect(page.getByText("The new copy will open without a password")).toBeVisible();
  await expect(page.locator(".thumb canvas[data-drawn]")).toHaveCount(2);
  await makeFiles(page);
  await ready(page, "1 file is ready");
  expect(read<Pdf>(await save(page))).toMatchObject({ encrypted: false, pages: [{ text: "X1" }, { text: "X2" }] });
});

test("the limits of a signed PDF are explained before anything is made", async ({ page }) => {
  await open(page, "rotate-pdf");
  await add(page, [made("signed")]);
  await expect(page.getByText("The new copy will not be signed")).toBeVisible();
  await pageButton(page, /position 1/).click();
  await pageButton(page, "Turn left").click();
  await makeFiles(page);
  await ready(page, "1 file is ready");
  expect(read<Pdf>(await save(page))).toMatchObject({ signed: false, pages: [{ text: "X1", turn: 270 }, { turn: 0 }] });
});

test("reorder works by dragging, keeps forms, and warns when pages go", async ({ page }) => {
  await open(page, "reorder-pdf");
  await add(page, [made("form")]);
  const [first, second] = [pageButton(page, /position 1/), pageButton(page, /position 2/)];
  await expect(second).toBeVisible();
  await first.evaluate((element) => element.scrollIntoView({ block: "center" }));
  const [from, to] = [(await first.boundingBox())!, (await second.boundingBox())!];
  await page.mouse.move(from.x + 40, from.y + 60);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width - 10, to.y + 60, { steps: 5 });
  await page.mouse.up();
  await expect(pageButton(page, "Page 2 of form.pdf, position 1")).toBeVisible();
  await expect(page.getByText("Its fields may stop working")).toHaveCount(0);
  await makeFiles(page);
  await ready(page, "1 file is ready");
  expect(read<Pdf>(await save(page))).toMatchObject({ pages: [{ text: "X2" }, { text: "X1" }], fields: { name: "Layla" } });
  await pageButton(page, "Change settings").click();
  await pageButton(page, "Page 1 of form.pdf, position 2").click();
  await pageButton(page, "Take out").click();
  await expect(page.getByText("Its fields may stop working")).toBeVisible();
  await makeFiles(page);
  await ready(page, "1 file is ready");
  const path = await save(page);
  expect(read<Pdf>(path).pages.map(({ text }) => text)).toEqual(["X2"]);
  // The page that was taken out must not be hidden inside.
  expect(readFileSync(path).toString("latin1")).not.toContain("(X1)");
});

test("rotate keeps bookmarks", async ({ page }) => {
  await open(page, "rotate-pdf");
  await add(page, [made("a")]);
  await expect(pageButton(page, "Earlier")).toHaveCount(0);
  await expect(page.locator(".actions .primary")).toBeDisabled();
  await pageButton(page, "Select all").click();
  await pageButton(page, "Turn right").click();
  await makeFiles(page);
  await ready(page, "1 file is ready");
  expect(read<Pdf>(await save(page))).toMatchObject({ bookmarks: 1, pages: [{ turn: 90 }, { turn: 90 }] });
});

test("split makes one file for each range and refuses pages that do not exist", async ({ page }) => {
  await open(page, "split-pdf");
  await add(page, [made("long")]);
  await expect(pageButton(page, "Make 12 files")).toBeVisible();
  await page.getByRole("radio", { name: "Ranges" }).check();
  const ranges = page.getByLabel("Page ranges");
  await ranges.fill("1-3, 13");
  await expect(page.getByText("This PDF has fewer pages than your ranges ask for.")).toBeVisible();
  await ranges.fill("3-1");
  await expect(ranges).toHaveAttribute("aria-invalid", "true");
  await ranges.fill("2-3, 12");
  await makeFiles(page);
  await ready(page, "2 files are ready");
  const [download] = await Promise.all([page.waitForEvent("download"), pageButton(page, "Save long-02-03.pdf").click()]);
  expect(read<Pdf>(await download.path()).pages.map(({ text }) => text)).toEqual(["L2", "L3"]);
});

test("a file that only claims to be a PDF is refused", async ({ page }) => {
  await open(page, "merge-pdf");
  await add(page, [text("fake.pdf", "not a PDF at all"), made("b")]);
  await expect(page.getByText("This PDF is damaged and cannot be read.")).toBeVisible();
  await expect(pageButton(page, "Make 1 file")).toBeEnabled();
});

test("Demonstration B: compare by key with every kind of result", async ({ page }) => {
  await open(page, "compare-tables");
  await add(page, [text("left.csv", "id,value,note\n001,10,=1+1\n002,20,\n003,30,\n004,40,\n004,45,\n"), text("right.csv", "id,value,note\n001,10,=1+1\n002,25,\n004,40,\n005,50,\n")]);
  await expect(page.getByText("Two files to compare")).toBeVisible();
  await makeFiles(page);
  await ready(page, "1 file is ready");
  for (const [kind, count] of [["changed", 1], ["onlyFirst", 1], ["onlySecond", 1], ["ambiguous", 1], ["unchanged", 1]] as const) await expect(page.locator(`[data-outcome="${kind}"] dd`)).toHaveText(String(count));
  await expect(page.getByRole("cell", { name: "+5" })).toBeVisible();
  await expect(page.getByText(/004.*: 2 in the first file, 1 in the second/)).toBeVisible();
  const book = read<Book>(await save(page));
  expect(Object.keys(book)).toEqual(["Comparison", "Changed", "Only in the first file", "Only in the second file", "Unclear", "Unchanged"]);
  expect(book["Changed"]!.slice(1)).toEqual([["002", "value", "20", "25", 5]]);
  expect(book["Only in the first file"]!.slice(1)).toEqual([["003", "30", null]]);
  expect(book["Only in the second file"]!.slice(1)).toEqual([["005", "50", null]]);
  expect(book["Unclear"]!.slice(1).map((row) => row.slice(0, 4))).toEqual([["left.csv", 5, "004", "40"], ["left.csv", 6, "004", "45"], ["right.csv", 4, "004", "40"]]);
  // Text that looks like a formula is still text when another program reads it.
  expect(book["Unchanged"]!.slice(1)).toEqual([["001", "10", "=1+1"]]);
});

test("compare names a missing column and keeps 001 apart from 1", async ({ page }) => {
  await open(page, "compare-tables");
  await add(page, [text("one.csv", "id\n001\n")]);
  await expect(page.getByText("Add a second file to compare")).toBeVisible();
  await expect(page.locator(".actions .primary")).toBeDisabled();
  await add(page, [text("two.csv", "id\n1\n")]);
  await makeFiles(page);
  await ready(page, "1 file is ready");
  await expect(page.locator('[data-outcome="unchanged"] dd')).toHaveText("0");
  await pageButton(page, "Change settings").click();
  await pageButton(page, "Remove two.csv").click();
  await add(page, [text("other.csv", "code\n1\n")]);
  await expect(page.getByText("This file does not have the columns you chose.").first()).toBeVisible();
});

test("CSV to Excel detects Arabic text and separators, and lets the person correct them", async ({ page }) => {
  await open(page, "csv-to-excel");
  // "رمز;سعر" and "007;1,5" in the Arabic code page of Windows.
  await add(page, [text("prices.csv", Uint8Array.from([0xd1, 0xe3, 0xd2, 0x3b, 0xd3, 0xda, 0xd1, 0x0a, ...Buffer.from("007;1.50\n")]))]);
  await expect(page.getByText("Read as Windows Arabic, separated by semicolon.")).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "رمز" })).toBeVisible();
  await page.getByLabel("Separator").selectOption("comma");
  await expect(page.getByRole("columnheader", { name: "رمز;سعر" })).toBeVisible();
  await pageButton(page, "Undo").click();
  await expect(page.getByRole("columnheader", { name: "رمز", exact: true })).toBeVisible();
  await makeFiles(page);
  await ready(page, "1 file is ready");
  expect(read<Book>(await save(page))).toEqual({ prices: [["رمز", "سعر"], ["007", 1.5]] });
});

test("Excel to CSV writes only chosen sheets and makes formula-like text safe", async ({ page }) => {
  await open(page, "excel-to-csv");
  await add(page, [made("workbook", "team.xlsx")]);
  await expect(page.getByText("2 of 2 sheets selected")).toBeVisible();
  await page.getByRole("checkbox", { name: "Prices" }).uncheck();
  await makeFiles(page);
  await ready(page, "1 file is ready");
  const { name, path } = await takeFile(page, "Save file");
  expect(name).toBe("team-People.csv");
  expect(readFileSync(path, "utf8")).toBe('\ufeffid,name,note\r\n001,ليلى,\'=1+1\r\n2," Tom ","said ""hi"", twice"\r\n3,TRUE,1.5\r\n');
});

test("duplicate rows are reviewed before they go", async ({ page }) => {
  await open(page, "remove-duplicate-rows");
  await add(page, [text("list.csv", "mail,name\na@x.ae,Aya\nb@x.ae,Ben\nA@x.ae,Aya M\na@x.ae,Aya\n")]);
  await expect(page.getByText("1 row will be taken out")).toBeVisible();
  await page.getByRole("checkbox", { name: "mail" }).check();
  await page.getByLabel("Ignore capital letters").check();
  await expect(page.getByText("2 rows will be taken out")).toBeVisible();
  await page.getByRole("checkbox", { name: "Keep row 4 too" }).check();
  await expect(page.getByText("1 row will be taken out")).toBeVisible();
  await makeFiles(page);
  await ready(page, "1 file is ready");
  expect(read<Book>(await save(page))).toEqual({
    list: [["mail", "name"], ["a@x.ae", "Aya"], ["b@x.ae", "Ben"], ["A@x.ae", "Aya M"]],
    "Rows taken out": [["Row", "mail", "name"], [5, "a@x.ae", "Aya"]],
  });
});
