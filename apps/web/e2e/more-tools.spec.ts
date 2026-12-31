import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { addFiles, chooseFiles, edge, make, outcome, photographs, python, takeFile } from "./pack.ts";

interface Pdf {
  encrypted: boolean;
  opensWithWrongPassword: boolean;
  method: number | null;
  bookmarks: number;
  pages: { size: [number, number]; turn: number; texts: [string, number, number, number, number][]; images: { size: [number, number]; corner: number[] }[] }[];
}

const open = (page: Page, slug: string) => page.goto(`/tools/${slug}/`);
const add = (page: Page, files: string[]) => chooseFiles(page, /^(Choose|Add) .*(files|PDF|file|photographs)$/, files);
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const makeFiles = (page: Page) => button(page, /^Make \d+ files?$/).click();
const ready = (page: Page, text: string) => expect(outcome(page)).toHaveText(text, { timeout: 20_000 });
const save = async (page: Page) => (await takeFile(page, "Save file")).path;
const choose = (page: Page, name: string) => page.getByRole("radio", { name, exact: true }).check();
const readPdf = (path: string, password = "") => JSON.parse(python("check_more.py", "pdf", path, password)) as Pdf;
const readBook = (path: string) => JSON.parse(python("check_document.py", path)) as Record<string, unknown[][]>;
const readCsv = (path: string) => JSON.parse(python("read_csv.py", path)) as string[][];
const hash = (path: string, kind = "sha256") => createHash(kind).update(readFileSync(path)).digest("hex");

function place(name: string) {
  const path = test.info().outputPath(name);
  mkdirSync(join(path, ".."), { recursive: true });
  return path;
}
function file(name: string, content: string | Uint8Array) {
  const path = place(name);
  writeFileSync(path, content);
  return path;
}
function pdf(kind: string, name = `${kind}.pdf`) {
  const path = place(name);
  python("make_document.py", kind, path);
  return path;
}

test("pictures turn and mirror to the exact pixel, one by one", async ({ page }) => {
  await open(page, "rotate-images");
  await addFiles(page, [edge("solid.png")]);
  await page.getByLabel("Mirror left and right").check();
  await make(page);
  await ready(page, "1 image is ready");
  const { path } = await takeFile(page, "Save image");
  expect(Number(python("check_more.py", "turned", edge("solid.png"), path, "90", "true"))).toBe(0);
});

test("a picture turned back to where it was gets no copy, and the others do", async ({ page }) => {
  await open(page, "rotate-images");
  await addFiles(page, photographs.slice(0, 2));
  await choose(page, "Left");
  await button(page, /^photo-01\.jpg.*Turn right$/).click();
  await expect(page.getByText("Stays as it is")).toBeVisible();
  await expect(button(page, "Make 1 image")).toBeVisible();
  await button(page, "Undo").click();
  await expect(button(page, "Make 2 images")).toBeVisible();
});

test("a phone photograph is turned from the way it looks", async ({ page }) => {
  await open(page, "rotate-images");
  await addFiles(page, [edge("turned.jpg")]);
  await make(page);
  await ready(page, "1 image is ready");
  const { path } = await takeFile(page, "Save image");
  expect(Number(python("check_more.py", "turned", edge("turned.jpg"), path, "90", "false"))).toBeLessThan(60);
});

test("a watermark sits in the corner that was chosen and leaves the rest alone", async ({ page }) => {
  await open(page, "watermark-images");
  await addFiles(page, [edge("solid.png")]);
  await page.getByLabel("Text", { exact: true }).fill("دبي 2026");
  await choose(page, "Top left");
  await page.getByLabel("Colour", { exact: true }).fill("#ff0000");
  await make(page);
  await ready(page, "1 image is ready");
  const { path } = await takeFile(page, "Save image");
  const { size, box } = JSON.parse(python("check_more.py", "marked", edge("solid.png"), path)) as { size: [number, number]; box: [number, number, number, number] };
  expect(box).not.toBeNull();
  expect(box[0]).toBeGreaterThan(0);
  expect(box[2]).toBeLessThan(size[0] * 0.75);
  expect(box[3]).toBeLessThan(size[1] / 2);
});

test("a watermark without text makes nothing", async ({ page }) => {
  await open(page, "watermark-images");
  await addFiles(page, [edge("solid.png")]);
  await page.getByLabel("Text", { exact: true }).fill("");
  await expect(page.getByText("Enter 1 to 120 characters.")).toBeVisible();
});

test("checksums agree with Node, and a pasted list finds the changed file", async ({ page }) => {
  const [same, changed] = [file("same.txt", "hello"), file("changed.txt", "new")];
  await open(page, "file-checksums");
  await add(page, [same, changed]);
  await expect(page.getByText(hash(same), { exact: true })).toBeVisible();
  const box = page.getByLabel("Compare with a checksum you were given");
  await box.fill(`${hash(same, "sha512")}  same.txt\n${"0".repeat(128)}  changed.txt`);
  // The length of the pasted checksums chooses the kind.
  await expect(page.getByLabel("Kind of checksum")).toHaveValue("SHA-512");
  await expect(page.getByText("The checksum is the same")).toBeVisible();
  await expect(page.getByText("The checksum is different")).toBeVisible();
  await expect(page.getByText("1 file is different.", { exact: false })).toBeVisible();
  await makeFiles(page);
  await ready(page, "1 file is ready");
  expect(readFileSync(await save(page), "utf8").trim().split("\n")).toEqual([`${hash(same, "sha512")}  same.txt`, `${hash(changed, "sha512")}  changed.txt`]);
});

test("pictures become PDF pages in the chosen order, upright, on pages of the right shape", async ({ page }) => {
  await open(page, "images-to-pdf");
  await add(page, [photographs[0]!, edge("turned.jpg"), edge("clear.png")]);
  await button(page, "Move clear.png earlier").click();
  await makeFiles(page);
  await ready(page, "1 file is ready");
  const { pages } = readPdf(await save(page));
  expect(pages.map(({ size }) => size)[0]).toEqual([842, 595]);
  expect(pages).toHaveLength(3);
  for (const own of pages) expect(own.images).toHaveLength(1);
  expect(pages[0]!.images[0]!.size[0]).toBeGreaterThan(pages[0]!.images[0]!.size[1]);
});

test("page numbers start after the cover and leave the rest of the PDF in place", async ({ page }) => {
  await open(page, "number-pdf-pages");
  await add(page, [pdf("a")]);
  await page.getByLabel("First page with a number").fill("2");
  await page.getByLabel("Number on that page").fill("7");
  await choose(page, "Bottom right");
  await makeFiles(page);
  await ready(page, "1 file is ready");
  const { pages, bookmarks } = readPdf(await save(page));
  expect(bookmarks).toBe(1);
  expect(pages[0]!.texts.map(([text]) => text)).toEqual(["A1"]);
  expect(pages[1]!.texts.map(([text]) => text)).toEqual(["A2", "7"]);
  const [, x, y] = pages[1]!.texts[1]!;
  expect(x).toBeGreaterThan(250);
  expect(y).toBeLessThan(60);
});

test("a PDF that ends before the first number is pointed out", async ({ page }) => {
  await open(page, "number-pdf-pages");
  await add(page, [pdf("b")]);
  await page.getByLabel("First page with a number").fill("2");
  await expect(page.getByText("This PDF ends before the first page that gets a number.")).toBeVisible();
});

test("a password locks a PDF, and the same password unlocks it again", async ({ page }) => {
  await open(page, "protect-pdf");
  await add(page, [pdf("a")]);
  await expect(button(page, /^Make/)).toBeDisabled();
  await page.getByLabel("Password", { exact: true }).fill("sesame 2026");
  await page.getByLabel("The same password again").fill("sesame 2027");
  await expect(page.getByText("The two passwords are different.")).toBeVisible();
  await expect(button(page, /^Make/)).toBeDisabled();
  await page.getByLabel("The same password again").fill("sesame 2026");
  await makeFiles(page);
  await ready(page, "1 file is ready");
  const locked = file("locked-here.pdf", readFileSync(await save(page)));
  const read = readPdf(locked, "sesame 2026");
  expect(read).toMatchObject({ encrypted: true, opensWithWrongPassword: false, method: 5, bookmarks: 1 });
  expect(read.pages.map(({ texts }) => texts[0]![0])).toEqual(["A1", "A2"]);
  expect(readFileSync(locked, "latin1")).not.toContain("sesame");

  await open(page, "remove-pdf-password");
  await add(page, [locked]);
  await page.getByLabel("Password for this file").fill("sesame 2026");
  await button(page, "Unlock").click();
  await makeFiles(page);
  await ready(page, "1 file is ready");
  const unlocked = readPdf(await save(page));
  expect(unlocked.encrypted).toBe(false);
  expect(unlocked.pages.map(({ texts }) => texts[0]![0])).toEqual(["A1", "A2"]);
});

test("a PDF without a password has nothing to remove", async ({ page }) => {
  await open(page, "remove-pdf-password");
  await add(page, [pdf("a")]);
  await expect(page.getByText("This PDF has no password, so there is nothing to remove.")).toBeVisible();
});

test("tables join by heading, and rows say where they came from", async ({ page }) => {
  await open(page, "join-tables");
  await add(page, [file("one.csv", "id,name\n001,ليلى\n002,Tom\n"), file("two.csv", "name;id;city\nSara;003;Dubai\n")]);
  await expect(page.getByText("The joined table has 3 columns")).toBeVisible();
  await expect(page.getByText("in 1 of 2 files")).toBeVisible();
  await page.getByLabel("Add the file name to each row").check();
  await makeFiles(page);
  await ready(page, "1 file is ready");
  const [rows] = Object.values(readBook(await save(page)));
  expect(rows).toEqual([["File", "id", "name", "city"], ["one.csv", "001", "ليلى", null], ["one.csv", "002", "Tom", null], ["two.csv", "003", "Sara", "Dubai"]]);
});

test("a table is split into one file or sheet for each value", async ({ page }) => {
  const source = file("orders.csv", "city,item\nDubai,Lamp\nAjman,Desk\nDubai,Chair\n,Rug\n");
  await open(page, "split-table");
  await add(page, [source]);
  await expect(page.getByText("3 values in this column")).toBeVisible();
  await expect(button(page, "Make 3 files")).toBeEnabled();
  await choose(page, "One workbook");
  await makeFiles(page);
  await ready(page, "1 file is ready");
  expect(readBook(await save(page))).toEqual({ Dubai: [["city", "item"], ["Dubai", "Lamp"], ["Dubai", "Chair"]], Ajman: [["city", "item"], ["Ajman", "Desk"]], empty: [["city", "item"], [null, "Rug"]] });
});

test("columns can be left out and moved, and the order is kept as CSV", async ({ page }) => {
  await open(page, "choose-columns");
  await add(page, [file("people.csv", "id,name,city\n001,Layla,Dubai\n002,Tom,Ajman\n")]);
  await page.getByLabel("name", { exact: true }).uncheck();
  // With the keyboard, because Safari does not focus buttons that are clicked.
  await button(page, "Move city up").press("Enter");
  await expect(button(page, "Move city up")).toBeFocused();
  await choose(page, "CSV");
  await makeFiles(page);
  await ready(page, "1 file is ready");
  expect(readCsv(await save(page))).toEqual([["city", "id"], ["Dubai", "001"], ["Ajman", "002"]]);
});

test("text is encoded and decoded as Node does it, and never lands in a recipe", async ({ page }) => {
  const text = "مرحبا 👋 a+b=c?";
  await open(page, "encode-text");
  await page.getByLabel("Text", { exact: true }).fill(text);
  const result = page.getByLabel("Encoded text");
  await expect(result).toHaveValue(Buffer.from(text).toString("base64"));
  await page.getByLabel("Kind", { exact: true }).selectOption("base64url");
  await expect(result).toHaveValue(Buffer.from(text).toString("base64url"));
  await page.getByLabel("Kind", { exact: true }).selectOption("url");
  await expect(result).toHaveValue(encodeURIComponent(text));
  await button(page, "Use the result as input").click();
  await expect(page.getByLabel("Text", { exact: true })).toHaveValue(text);
  await page.getByLabel("Encoded text").fill("%zz");
  await expect(page.getByText("A percent sign must be followed by two digits or letters from A to F.")).toBeVisible();
  await button(page, "Save recipe").click();
  await expect(button(page, "Copy result")).toBeDisabled();
  await expect(page.getByText("Saved on this device")).toBeVisible();
  await page.goto("/recipes/");
  await expect(page.getByText("Decode, Web address (percent)")).toBeVisible();
  await expect(page.getByText("%zz")).toHaveCount(0);
});

test("a QR code reads back as the text and as the Wi-Fi details", async ({ page }) => {
  await open(page, "qr-code");
  await expect(button(page, "Save PNG")).toBeDisabled();
  await page.getByLabel("Link or text").last().fill("https://example.com/قهوة?x=1");
  await page.getByLabel("Strength").selectOption("H");
  const read = async () => JSON.parse(python("check_more.py", "qr", (await takeFile(page, "Save PNG")).path)) as unknown;
  expect(await read()).toEqual([{ text: "https://example.com/قهوة?x=1", level: "H" }]);
  await choose(page, "Wi-Fi");
  await page.getByLabel("Network name").fill("Café; guests");
  await page.getByLabel("Wi-Fi password").fill('a"b\\c:1');
  expect(await read()).toEqual([{ text: 'WIFI:T:WPA;S:Café\\; guests;P:a\\"b\\\\c\\:1;;', level: "H" }]);
  const svg = readFileSync((await takeFile(page, "Save SVG")).path, "utf8");
  expect(svg).toMatch(/^<svg /);
  expect(svg).not.toContain("guests");
  await page.getByLabel("Colour of the squares", { exact: true }).fill("#fafafa");
  await expect(page.getByText("These colours are too alike.", { exact: false })).toBeVisible();
});

test("cleaning a table changes only what was ticked, and marks it", async ({ page }) => {
  await open(page, "clean-table");
  await add(page, [file("dirty.csv", "name,phone,notes\n  Sara   Haddad\u200b,٠٥٠ ١٢٣,\n,,\nTom,007,\n"), file("clean.csv", "a,b\n1,2\n")]);
  await expect(page.getByText("2 values change")).toBeVisible();
  await expect(page.getByText("1 empty row goes")).toBeVisible();
  await expect(page.getByText("1 empty column goes")).toBeVisible();
  await expect(page.getByText("This table is already clean, so there is nothing to change.")).toBeVisible();
  await expect(page.locator("mark")).toHaveText(["Sara Haddad", "050 123"]);
  await page.getByLabel("Letters").selectOption("upper");
  await page.getByRole("group", { name: "Change letters in" }).getByLabel("name", { exact: true }).check();
  await choose(page, "CSV");
  await expect(page.locator("mark")).toHaveText(["SARA HADDAD", "050 123", "TOM"]);
  await makeFiles(page);
  await ready(page, "1 file is ready");
  expect(readCsv(await save(page))).toEqual([["name", "phone"], ["SARA HADDAD", "050 123"], ["TOM", "007"]]);
});

test("a summary counts and adds up for each value", async ({ page }) => {
  await open(page, "summary-table");
  await add(page, [file("sales.csv", 'city,item,price\nDubai,Lamp,0.1\nAjman,Desk,"1,250.50"\nDubai,Desk,0.2\nDubai,Lamp,free\n')]);
  await page.getByLabel("Column with amounts").selectOption({ label: "price" });
  await expect(page.getByText("1 value is not an amount and was left out of the sums.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Summary of sales.csv" }).getByRole("row").nth(1)).toHaveText("Dubai30.3");
  await makeFiles(page);
  await ready(page, "1 file is ready");
  expect(readBook(await save(page))).toEqual({ Summary: [["city", "Rows", "Sum: price"], ["Dubai", 3, 0.3], ["Ajman", 1, 1250.5]] });
});

test("two texts show the lines and words that changed", async ({ page }) => {
  await open(page, "compare-text");
  await page.getByLabel("Earlier text").fill("Title\nThe rent is 4500 a month\nEnd");
  await page.getByLabel("Later text").fill("title\nThe rent is 4900 a month\nNew line\nEnd");
  await expect(page.getByText("3 lines added. 2 lines removed.")).toBeVisible();
  await page.getByLabel("Ignore capitals").check();
  await expect(page.getByText("2 lines added. 1 line removed.")).toBeVisible();
  await expect(page.locator(".lines mark")).toHaveText(["4500", "4900", "New line"]);
  await page.getByLabel("Later text").fill("TITLE\nthe rent is 4500 a month\nend");
  await expect(page.getByText("Both texts are the same.")).toBeVisible();
});

test("a token shows its claims and its end, and never claims to be genuine", async ({ page }) => {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = (claims: object, algorithm = "HS256") => `Bearer ${part({ alg: algorithm })}.${part(claims)}.c2ln`;
  await open(page, "decode-token");
  const box = page.getByLabel("Token", { exact: true });
  const now = Math.floor(Date.now() / 1000);
  await box.fill(token({ name: "ليلى", exp: now + 3600 }));
  await expect(page.getByText("The time of this token is still running")).toBeVisible();
  await expect(page.getByRole("region", { name: "Claims" })).toContainText('"name": "ليلى"');
  await expect(page.getByText("The signature was not checked.", { exact: false })).toBeVisible();
  await box.fill(token({ exp: now - 60 }, "none"));
  await expect(page.getByText("This token has ended")).toBeVisible();
  await expect(page.getByText("Nothing signs this token", { exact: false })).toBeVisible();
  await box.fill("hello");
  await expect(page.getByText("This is not a JWT.", { exact: false })).toBeVisible();
});

test("a colour scale keeps the chosen colour and writes valid code", async ({ page }) => {
  await open(page, "colour-scale");
  await page.getByLabel("Your colour", { exact: true }).fill("rgb(0 128 96)");
  await page.getByLabel("Name", { exact: true }).fill("Palm");
  await expect(page.getByText("Use small letters a to z", { exact: false })).toBeVisible();
  await page.getByLabel("Name", { exact: true }).fill("palm");
  await choose(page, "JSON");
  const saved = await takeFile(page, "Save as file");
  expect(saved.name).toBe("palm.json");
  const { palm } = JSON.parse(readFileSync(saved.path, "utf8")) as { palm: Record<string, string> };
  expect(Object.keys(palm)).toEqual(["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"]);
  expect(Object.values(palm)).toContain("#008060");
});
