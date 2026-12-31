import { join } from "node:path";
import { emptySite, readSite, type Site } from "@ddotskit/site";
import { readJson, writeWhole } from "./files.ts";

export interface Version {
  at: string;
  /** What changed, in words. */
  what: string;
  site: Site;
}
const kept = 50;

/** The published settings, and the versions before them. */
export class Store {
  readonly #history: string;
  readonly published: string;
  /** Newest first. */
  versions: Version[];

  constructor(folder: string) {
    this.#history = join(folder, "history.json");
    // A folder of its own, so that the web server can be given this file and nothing else.
    this.published = join(folder, "public/site.json");
    const stored = readJson(this.#history);
    this.versions = Array.isArray(stored) ? stored.map(({ at, what, site }: Version) => ({ at, what, site: readSite(site) })) : [];
    // Repairs a file that is missing or was changed by hand.
    this.#publish();
  }
  get site(): Site {
    return this.versions[0]?.site ?? emptySite;
  }
  #publish() {
    writeWhole(this.published, `${JSON.stringify(this.site)}\n`, 0o644);
  }

  change(changes: Partial<Site>, what: string, now = new Date()) {
    const site = { ...this.site, ...changes, revision: this.site.revision + 1 };
    const versions = [{ at: now.toISOString(), what, site }, ...this.versions].slice(0, kept);
    writeWhole(this.#history, JSON.stringify(versions));
    this.versions = versions;
    this.#publish();
  }
  restore(revision: number): boolean {
    const old = this.versions.find(({ site }) => site.revision === revision);
    if (!old || old === this.versions[0]) return false;
    this.change(old.site, `Went back to version ${revision}`);
    return true;
  }
}
