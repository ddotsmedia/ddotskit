import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { readJson, writeWhole } from "./files.ts";

const minute = 60_000;
export const shortest = 12;
const longest = 200;
const idle = 60 * minute;
const longestSession = 12 * 60 * minute;
const freeAttempts = 5;

const derive = promisify(scrypt) as (password: string, salt: Buffer, length: number, options: object) => Promise<Buffer>;
const strength = { N: 2 ** 17, r: 8, p: 1, maxmem: 2 ** 28 };
const digest = (text: string) => createHash("sha256").update(text).digest();
const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

export interface Session {
  started: number;
  seen: number;
}
export type SignIn = { token: string } | { wait: number } | { wrong: true };

/** One owner with a password. Only a salted scrypt value of the password is stored. */
export class Account {
  readonly #file: string;
  readonly codeFile: string;
  readonly #now: () => number;
  readonly #sessions = new Map<string, Session>();
  readonly #failures = new Map<string, { count: number; until: number }>();
  /** Passwords are checked one after another, because each check needs 128 MB of memory. */
  #queue: Promise<unknown> = Promise.resolve();
  #waiting = 0;

  constructor(folder: string, now: () => number = Date.now) {
    this.#file = join(folder, "account.json");
    this.codeFile = join(folder, "setup-code.txt");
    this.#now = now;
  }

  get exists() {
    return readJson(this.#file) !== undefined;
  }

  /** Only somebody who can read the files of the server can choose the first password. */
  setupCode(): string {
    const stored = readJson(this.codeFile);
    if (typeof stored === "string") return stored;
    const code = randomBytes(9).toString("base64url");
    writeWhole(this.codeFile, JSON.stringify(code));
    return code;
  }
  async setUp(code: string, password: string): Promise<boolean> {
    if (this.exists || !same(code.trim(), this.setupCode())) return false;
    await this.#save(password);
    rmSync(this.codeFile, { force: true });
    return true;
  }
  reset() {
    rmSync(this.#file, { force: true });
    rmSync(this.codeFile, { force: true });
  }

  static problem(password: string, again: string): string | undefined {
    if ([...password].length < shortest) return `Use at least ${shortest} characters. Three or four random words work well.`;
    if (password.length > longest) return `Use at most ${longest} characters.`;
    if (new Set(password).size < 5) return "This password repeats the same few characters. Choose another one.";
    if (password !== again) return "The two passwords are not the same.";
    return undefined;
  }

  async #save(password: string) {
    const salt = randomBytes(16);
    const key = await derive(password.normalize("NFC"), salt, 32, strength);
    writeWhole(this.#file, JSON.stringify({ salt: salt.toString("base64"), key: key.toString("base64") }));
    this.#sessions.clear();
  }

  async #matches(password: string): Promise<boolean> {
    const { salt, key } = (readJson(this.#file) ?? {}) as { salt?: string; key?: string };
    if (!salt || !key || password.length > longest) return false;
    return timingSafeEqual(await derive(password.normalize("NFC"), Buffer.from(salt, "base64"), 32, strength), Buffer.from(key, "base64"));
  }

  /** `from` is the address of the visitor. After a few wrong passwords, each further one makes it wait longer. */
  async #check(password: string, from: string): Promise<{ wait: number } | boolean> {
    const pause = () => Math.max(0, (this.#failures.get(from)?.until ?? 0) - this.#now());
    if (pause() > 0) return { wait: pause() };
    if (this.#waiting >= 10) return { wait: 5000 };
    this.#waiting++;
    const task = this.#queue.then(async () => {
      // Somebody may have sent many attempts at the same moment.
      if (pause() > 0) return { wait: pause() };
      const right = await this.#matches(password);
      if (right) this.#failures.delete(from);
      else {
        const count = (this.#failures.get(from)?.count ?? 0) + 1;
        this.#failures.delete(from);
        this.#failures.set(from, { count, until: count < freeAttempts ? 0 : this.#now() + Math.min(15 * minute, 1000 * 2 ** (count - freeAttempts + 2)) });
        if (this.#failures.size > 10_000) this.#failures.delete(this.#failures.keys().next().value!);
      }
      return right;
    });
    this.#queue = task.catch(() => undefined);
    try {
      return await task;
    } finally {
      this.#waiting--;
    }
  }

  async signIn(password: string, from: string): Promise<SignIn> {
    const result = await this.#check(password, from);
    if (typeof result === "object") return result;
    if (!result) return { wrong: true };
    for (const [id, session] of this.#sessions) if (this.#ended(session)) this.#sessions.delete(id);
    const token = randomBytes(32).toString("base64url");
    this.#sessions.set(digest(token).toString("hex"), { started: this.#now(), seen: this.#now() });
    return { token };
  }
  #ended = ({ started, seen }: Session) => this.#now() - seen > idle || this.#now() - started > longestSession;

  /** The server keeps only a fingerprint of each token, and keeps it in memory. */
  isSignedIn(token: string | undefined): boolean {
    if (!token) return false;
    const id = digest(token).toString("hex");
    const session = this.#sessions.get(id);
    if (!session) return false;
    if (this.#ended(session) || !this.exists) {
      this.#sessions.delete(id);
      return false;
    }
    session.seen = this.#now();
    return true;
  }
  signOut(token: string | undefined) {
    if (token) this.#sessions.delete(digest(token).toString("hex"));
  }

  /** Ends every session, also those on other devices. */
  async changePassword(current: string, next: string, from: string): Promise<{ wait: number } | boolean> {
    const result = await this.#check(current, from);
    if (result === true) await this.#save(next);
    return result;
  }
}
