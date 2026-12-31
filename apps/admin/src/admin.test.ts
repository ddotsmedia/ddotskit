import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { emptySite, readSite } from "@ddotskit/site";
import { afterAll, describe as group, expect, it } from "vitest";
import { Account } from "./account.ts";
import { describe, readDetails, readNotice, readTools } from "./forms.ts";
import { html } from "./html.ts";
import { Store } from "./store.ts";
import { studios, tools } from "./tools.ts";

const folders: string[] = [];
const folder = () => {
  const path = mkdtempSync(join(tmpdir(), "ddotskit-admin-"));
  folders.push(path);
  return path;
};
afterAll(() => folders.forEach((path) => rmSync(path, { recursive: true })));
const password = "three dots in a row";

group("account", () => {
  it("needs the code from the server to choose the first password, and keeps neither", async () => {
    const own = folder();
    const account = new Account(own);
    const code = account.setupCode();
    expect(await account.setUp("guess", password)).toBe(false);
    expect(account.exists).toBe(false);
    expect(await account.setUp(code, password)).toBe(true);
    expect(existsSync(account.codeFile)).toBe(false);
    expect(readFileSync(join(own, "account.json"), "utf8")).not.toContain(password);
    expect(await account.setUp(code, "another password")).toBe(false);
  });

  it("ends sessions when signing out, after an hour without use, after 12 hours and with a new password", async () => {
    let now = 0;
    const account = new Account(folder(), () => now);
    await account.setUp(account.setupCode(), password);
    const signIn = async (word = password) => ((await account.signIn(word, "a")) as { token: string }).token;
    const first = await signIn();
    expect([account.isSignedIn(first), account.isSignedIn(`${first}x`), account.isSignedIn(undefined)]).toEqual([true, false, false]);
    account.signOut(first);
    expect(account.isSignedIn(first)).toBe(false);
    const second = await signIn();
    now += 61 * 60_000;
    expect(account.isSignedIn(second)).toBe(false);
    const third = await signIn();
    for (let half = 0; half < 24; half++) {
      now += 30 * 60_000;
      expect(account.isSignedIn(third)).toBe(true);
    }
    now += 1;
    expect(account.isSignedIn(third)).toBe(false);
    const fourth = await signIn();
    expect(await account.changePassword("wrong", "a better password", "a")).toBe(false);
    expect(await account.changePassword(password, "a better password", "a")).toBe(true);
    expect(account.isSignedIn(fourth)).toBe(false);
    expect(await account.signIn(password, "a")).toEqual({ wrong: true });
    expect(account.isSignedIn(await signIn("a better password"))).toBe(true);
  }, 30_000);

  it("slows down guessing, also when all guesses arrive together, without locking others out", async () => {
    let now = 0;
    const account = new Account(folder(), () => now);
    await account.setUp(account.setupCode(), password);
    const results = await Promise.all(Array.from({ length: 9 }, (_, guess) => account.signIn(`guess ${guess}`, "a")));
    expect(results.filter((result) => "wrong" in result)).toHaveLength(5);
    expect(await account.signIn(password, "a")).toEqual({ wait: 4000 });
    expect(await account.signIn(password, "b")).toHaveProperty("token");
    now += 4000;
    expect(await account.signIn(password, "a")).toHaveProperty("token");
  }, 30_000);

  it("refuses weak passwords", () => {
    expect(Account.problem("short", "short")).toContain("12");
    expect(Account.problem("aaaaaaaaaaaaaa", "aaaaaaaaaaaaaa")).toContain("repeats");
    expect(Account.problem(password, `${password}.`)).toContain("not the same");
    expect(Account.problem(password, password)).toBeUndefined();
  });
});

group("store", () => {
  it("publishes, survives a restart, goes back, and repairs the published file", () => {
    const own = folder();
    const store = new Store(own);
    const published = () => readSite(JSON.parse(readFileSync(store.published, "utf8")));
    expect(published()).toEqual(emptySite);
    store.change({ off: ["crop-images"] }, "one");
    store.change({ off: [] }, "two");
    expect(store.restore(1)).toBe(true);
    expect([store.restore(3), store.restore(99)]).toEqual([false, false]);
    expect(published()).toEqual({ ...emptySite, revision: 3, off: ["crop-images"] });
    writeFileSync(store.published, "damaged");
    expect(new Store(own).versions.map(({ what }) => what)).toEqual(["Went back to version 1", "two", "one"]);
    expect(published().revision).toBe(3);
    for (let count = 0; count < 60; count++) store.change({}, "again");
    expect(store.versions).toHaveLength(50);
  });
});

const all = tools.map(({ slug }) => slug);
const form = (values: Record<string, string | string[]>) => new URLSearchParams(Object.entries(values).flatMap(([name, value]) => [value].flat().map((one) => [name, one])));

group("forms", () => {
  it("knows every studio, and names every tool in both languages", () => {
    expect(new Set(tools.map(({ studio }) => studio))).toEqual(new Set(studios.map(([studio]) => studio)));
    expect(tools.every(({ name, arabic }) => name && arabic)).toBe(true);
  });
  it("reads tools, and stores an order only if it differs from the usual one", () => {
    expect(readTools(form({ on: all, order: all })).value).toEqual({ off: [], featured: [], order: [] });
    const { value, problems } = readTools(form({ on: all.slice(1), order: [all[2]!, all[1]!], featured: ["merge-pdf", "merge-pdf", "made-up"] }));
    expect(problems).toEqual({});
    expect(value.off).toEqual([all[0]]);
    expect(value.featured).toEqual(["merge-pdf"]);
    expect(value.order.slice(0, 3)).toEqual([all[2], all[1], all[0]]);
    expect(value.order).toHaveLength(all.length);
  });
  it("refuses to switch everything off or to feature a tool that is off", () => {
    expect(readTools(form({ order: all })).problems).toHaveProperty("tools");
    expect(readTools(form({ on: all.slice(1), featured: all[0]! })).problems).toHaveProperty("featured");
    expect(readTools(form({ on: all, featured: all.slice(0, 7) })).problems).toHaveProperty("featured");
  });
  it("reads an announcement in UAE time and wants both languages", () => {
    const words = { shown: "yes", "text-en": "Hi", "text-ar": "مرحبا" };
    const { value, problems } = readNotice(form({ ...words, from: "2027-01-10T09:30", tone: "warning", link: "/tools/" }), 0);
    expect(problems).toEqual({});
    expect(value.notice).toEqual({ en: "Hi", ar: "مرحبا", tone: "warning", link: "/tools/", from: "2027-01-10T05:30:00.000Z", until: "" });
    const wrong = (values: Record<string, string>) => Object.keys(readNotice(form({ ...words, ...values }), Date.parse("2027-01-01")).problems);
    expect(wrong({ "text-ar": "" })).toEqual(["text-ar"]);
    expect(wrong({ "text-en": "", "text-ar": "" })).toEqual(["text-en"]);
    expect(wrong({ link: "javascript:alert(1)" })).toEqual(["link"]);
    expect(wrong({ from: "soon" })).toEqual(["from"]);
    expect(wrong({ until: "2026-12-01T00:00" })).toEqual(["until"]);
    expect(wrong({ from: "2027-03-01T00:00", until: "2027-02-01T00:00" })).toEqual(["until"]);
  });
  it("checks contact details", () => {
    expect(readDetails(form({ email: "hello@example.com", phone: "+971 2 123 4567", "terms-en": "a\r\nb", "terms-ar": "ج" }))).toEqual({
      value: { company: { name: "", email: "hello@example.com", phone: "+971 2 123 4567", details: { en: "", ar: "" } }, terms: { en: "a\nb", ar: "ج" } },
      problems: {},
    });
    expect(Object.keys(readDetails(form({ email: "a@b.c?bcc=x@y.z", phone: "call me", "details-en": "x" })).problems)).toEqual(["email", "phone", "details-ar"]);
  });
  it("describes changes in words", () => {
    expect(describe(emptySite, emptySite)).toBe("");
    expect(describe(emptySite, { ...emptySite, off: ["crop-images"], featured: ["merge-pdf"] })).toBe("Switched off Crop images. Featured Merge PDF files");
  });
  it("escapes every text in a page", () => {
    expect(html`<p title="${'"'}">${["<b>", html`<i>${"&"}</i>`]}</p>`.code).toBe('<p title="&quot;">&lt;b&gt;<i>&amp;</i></p>');
  });
});
