import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { readSite, type Site } from "@ddotskit/site";
import { Account } from "./account.ts";
import { describe, readDetails, readNotice, readTools, type Problems } from "./forms.ts";
import { detailsPage, historyPage, noticePage, overviewPage, passwordPage, setupPage, signInPage, toolsPage, type Message, type Reach } from "./pages.ts";
import type { Store } from "./store.ts";

export interface Options {
  account: Account;
  store: Store;
  /** The address at which the owner opens the panel, such as https://admin.example.com */
  origin: string;
  /** The address of the public website. */
  website: string;
  /** True behind a web server that adds the visitor's address to X-Forwarded-For. */
  proxy: boolean;
}

const mostBytes = 400_000;
const local = (path: string) => readFileSync(new URL(path, import.meta.url));
const installed = (name: string) => readFileSync(fileURLToPath(import.meta.resolve(name)));
const loadAssets = () =>
  new Map<string, [type: string, content: Buffer]>([
    ["admin.css", ["text/css", local("../assets/admin.css")]],
    ["admin.js", ["text/javascript", local("../assets/admin.js")]],
    ["icon.svg", ["image/svg+xml", local("../../web/public/icon.svg")]],
    ["tokens.css", ["text/css", installed("@ddotskit/ui/tokens.css")]],
    ["latin.woff2", ["font/woff2", installed("@fontsource-variable/anek-latin/files/anek-latin-latin-wdth-normal.woff2")]],
    ["arabic.woff2", ["font/woff2", installed("@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-400-normal.woff2")]],
  ]);

const headers = {
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  // Not "no-referrer", because browsers then leave out the origin that every change is checked against.
  "Referrer-Policy": "same-origin",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "X-Robots-Tag": "noindex",
};

async function readForm(request: IncomingMessage): Promise<URLSearchParams | undefined> {
  if (!request.headers["content-type"]?.startsWith("application/x-www-form-urlencoded")) return undefined;
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    bytes += chunk.length;
    if (bytes > mostBytes) return undefined;
    chunks.push(chunk);
  }
  return new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
}

const waitText = (wait: number) => `Too many wrong passwords. Try again in ${wait > 90_000 ? `${Math.ceil(wait / 60_000)} minutes` : `${Math.ceil(wait / 1000)} seconds`}.`;
const good = (text: string): Message => ({ tone: "good", text });
const bad = (text: string): Message => ({ tone: "bad", text });
const notices: Record<string, Message> = {
  published: good("Published. People see it the next time they open or reload a page."),
  same: good("Nothing had changed, so nothing was published."),
  restored: good("The older settings are published again."),
};
const wrongFields = bad("Nothing was published. Correct the marked fields first.");
const outdated = bad("The settings were changed somewhere else since you opened this page. Nothing was published. Publish again to replace them with what you see here.");

export function createAdmin({ account, store, origin, website, proxy }: Options): Server {
  const assets = loadAssets();
  const secure = origin.startsWith("https:");
  const cookie = secure ? "__Host-ddotskit-admin" : "ddotskit-admin";
  const { host } = new URL(origin);

  const tokenOf = (request: IncomingMessage) => request.headers.cookie?.split(/;\s*/).find((part) => part.startsWith(`${cookie}=`))?.slice(cookie.length + 1);
  const setToken = (token: string) => `${cookie}=${token}; Path=/; HttpOnly; SameSite=Strict${secure ? "; Secure" : ""}${token ? "" : "; Max-Age=0"}`;
  function visitor(request: IncomingMessage) {
    const forwarded = proxy ? String(request.headers["x-forwarded-for"] ?? "").split(",").at(-1)!.trim() : "";
    const address = forwarded || request.socket.remoteAddress || "";
    // One person usually has a whole IPv6 network.
    return address.includes(":") && !address.includes(".") ? address.split(":").slice(0, 4).join(":") : address;
  }
  async function reach(): Promise<Reach> {
    try {
      const response = await fetch(new URL("/site.json", website), { signal: AbortSignal.timeout(2500), cache: "no-store" });
      if (!response.ok) return { state: "silent" };
      const { revision } = readSite(await response.json());
      return revision === store.site.revision ? { state: "same" } : { state: "other", revision };
    } catch {
      return { state: "silent" };
    }
  }

  async function answer(request: IncomingMessage, response: ServerResponse) {
    const { pathname, searchParams } = new URL(request.url ?? "/", origin);
    const { method } = request;
    const send = (status: number, content: string | Buffer, type = "text/html; charset=utf-8", more: Record<string, string> = {}) =>
      void response.writeHead(status, { ...headers, "Content-Type": type, "Cache-Control": "no-store", ...more }).end(method === "HEAD" ? undefined : content);
    const go = (path: string, more: Record<string, string> = {}) => send(303, "", "text/plain", { Location: path, ...more });

    // Only the panel's own address works, so another website cannot point its name at this server.
    if (request.headers.host !== host) return method === "GET" ? send(308, "", "text/plain", { Location: `${origin}/` }) : send(421, "Wrong address", "text/plain");
    if (method !== "GET" && method !== "HEAD" && method !== "POST") return send(405, "Not allowed", "text/plain", { Allow: "GET, HEAD, POST" });

    const asset = method !== "POST" && pathname.startsWith("/assets/") && assets.get(pathname.slice("/assets/".length));
    if (asset) return send(200, asset[1], asset[0], { "Cache-Control": "no-cache" });

    let form = new URLSearchParams();
    if (method === "POST") {
      // Browsers name the page that a form was sent from. Forms of other websites are refused.
      if (request.headers.origin !== origin) return send(403, "This form was not sent from the admin panel.", "text/plain");
      const read = await readForm(request);
      if (!read) return send(413, "This form is too large or has the wrong type.", "text/plain", { Connection: "close" });
      form = read;
    }

    if (!account.exists) {
      const code = account.setupCode();
      if (pathname !== "/setup") return go("/setup");
      if (method !== "POST") return send(200, setupPage(account.codeFile));
      const password = form.get("password") ?? "";
      const problem = Account.problem(password, form.get("again") ?? "");
      const problems: Problems = {};
      if (problem) problems[problem.startsWith("The two") ? "again" : "password"] = problem;
      else if (await account.setUp(form.get("code") ?? "", password)) return go("/sign-in?new=1");
      else if (code) problems.code = "This is not the code in the file.";
      return send(422, setupPage(account.codeFile, problems));
    }

    const token = tokenOf(request);
    if (pathname === "/sign-in" || !account.isSignedIn(token)) {
      if (method === "POST" && pathname === "/sign-in") {
        const result = await account.signIn(form.get("password") ?? "", visitor(request));
        if ("token" in result) {
          account.signOut(token);
          return go("/", { "Set-Cookie": setToken(result.token) });
        }
        return "wait" in result ? send(429, signInPage(bad(waitText(result.wait))), undefined, { "Retry-After": String(Math.ceil(result.wait / 1000)) }) : send(401, signInPage(bad("This password is not right.")));
      }
      if (method === "POST") return send(401, signInPage(bad("You were signed out, so nothing was published. Sign in, then go back in your browser to find what you entered.")));
      if (pathname !== "/sign-in") return go("/sign-in");
      if (account.isSignedIn(token)) return go("/");
      return send(200, signInPage(searchParams.has("new") ? good("The password is set. Sign in with it.") : undefined));
    }

    const { site, versions } = store;
    const message = notices[searchParams.get("done") ?? ""];
    const current = Number(form.get("revision")) === site.revision;
    const publish = (path: string, changes: Partial<Site>) => {
      const what = describe(site, { ...site, ...changes });
      if (what) store.change(changes, what);
      go(`${path}?done=${what ? "published" : "same"}`);
    };
    switch (`${method === "POST" ? "POST" : "GET"} ${pathname}`) {
      case "GET /":
        return send(200, overviewPage(site, versions, website, await reach(), message));
      case "GET /tools":
        return send(200, toolsPage(site, site, {}, website, message));
      case "POST /tools": {
        const { value, problems } = readTools(form);
        const wrong = Object.keys(problems).length > 0;
        if (wrong || !current) return send(wrong ? 422 : 409, toolsPage(site, value, problems, website, wrong ? wrongFields : outdated));
        return publish(pathname, value);
      }
      case "GET /announcement": {
        // The last one is offered again, so a yearly notice need not be typed twice.
        const last = versions.find((version) => version.site.notice)?.site.notice;
        return send(200, noticePage(site, site.notice ?? { tone: "info", en: "", ar: "", link: "", ...last, from: "", until: "" }, {}, website, message));
      }
      case "POST /announcement": {
        const { value: { shown, notice }, problems } = readNotice(form);
        const wrong = shown && Object.keys(problems).length > 0;
        if (wrong || !current) return send(wrong ? 422 : 409, noticePage(site, notice, problems, website, wrong ? wrongFields : outdated));
        return publish(pathname, { notice: shown ? notice : null });
      }
      case "GET /details":
        return send(200, detailsPage(site, site, {}, website, message));
      case "POST /details": {
        const { value, problems } = readDetails(form);
        const wrong = Object.keys(problems).length > 0;
        if (wrong || !current) return send(wrong ? 422 : 409, detailsPage(site, value, problems, website, wrong ? wrongFields : outdated));
        return publish(pathname, value);
      }
      case "GET /history":
        return send(200, historyPage(versions, website, message));
      case "POST /history":
        if (Number(form.get("current")) !== site.revision || !store.restore(Number(form.get("revision")))) return send(409, historyPage(versions, website, bad("The settings changed since you opened this page. Look again, then choose a version.")));
        return go("/history?done=restored");
      case "GET /password":
        return send(200, passwordPage({}, website, undefined));
      case "POST /password": {
        const password = form.get("password") ?? "";
        const problem = Account.problem(password, form.get("again") ?? "");
        if (problem) return send(422, passwordPage({ [problem.startsWith("The two") ? "again" : "password"]: problem }, website, undefined));
        const result = await account.changePassword(form.get("current") ?? "", password, visitor(request));
        if (typeof result === "object") return send(429, passwordPage({}, website, bad(waitText(result.wait))));
        if (!result) return send(422, passwordPage({ current: "This password is not right." }, website, undefined));
        return go("/sign-in?new=1", { "Set-Cookie": setToken("") });
      }
      case "POST /sign-out":
        account.signOut(token);
        return go("/sign-in", { "Set-Cookie": setToken("") });
      default:
        return send(404, "There is no such page.", "text/plain");
    }
  }

  return createServer({ requestTimeout: 30_000, headersTimeout: 10_000 }, (request, response) => {
    answer(request, response).catch((error: unknown) => {
      console.error("The admin panel could not answer:", error);
      if (response.headersSent) response.destroy();
      else response.writeHead(500, { ...headers, "Content-Type": "text/plain" }).end("Something went wrong. The window in which the panel runs says more.");
    });
  });
}
