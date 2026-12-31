// Serves the studios that a person has downloaded when there is no internet. Runs only after a first download.
/* global caches, clients, fetch, location, Request, Response, self, URL */
const version = "__VERSION__";
const prefix = "offline-";
const current = prefix + version;
/** Lists the downloaded studios inside each cache. */
const marker = "/offline/studios";

const installed = async (name) => {
  const response = await (await caches.open(name)).match(marker);
  return response ? response.json() : [];
};
const offlineCaches = async () => (await caches.keys()).filter((name) => name.startsWith(prefix));

/** Downloads the new version of the same studios first. If that fails, the old version stays in use. */
async function update() {
  const old = (await offlineCaches()).filter((name) => name !== current);
  const studios = [...new Set((await Promise.all(old.map(installed))).flat())];
  if (studios.length === 0 || (await installed(current)).length > 0) return;
  const list = await (await fetch("/offline.json", { cache: "no-store" })).json();
  if (list.version !== version) throw new Error("The website changed while it was updated");
  const cache = await caches.open(current);
  const files = [...new Set([...list.shared.files, ...studios.flatMap((studio) => list.studios[studio]?.files ?? [])])];
  while (files.length > 0) {
    await Promise.all(
      files.splice(0, 8).map(async (file) => {
        // Files with a fingerprint in their name never change.
        const kept = /^\/(engine|_next\/static)\//.test(file) && (await caches.match(file));
        if (kept) await cache.put(file, kept);
        else await cache.add(new Request(file, { cache: "reload" }));
      }),
    );
  }
  await cache.put(marker, Response.json(studios));
}
async function clean() {
  if ((await installed(current)).length > 0) for (const name of await offlineCaches()) if (name !== current) await caches.delete(name);
  await clients.claim();
}
self.addEventListener("install", (event) => event.waitUntil(update()));
self.addEventListener("activate", (event) => event.waitUntil(clean()));

const find = async (request) => (await (await caches.open(current)).match(request, { ignoreSearch: true })) ?? caches.match(request, { ignoreSearch: true });

async function answer(request) {
  const { pathname } = new URL(request.url);
  if (/^\/(engine|_next\/static)\//.test(pathname)) return (await find(request)) ?? fetch(request);
  try {
    const response = await fetch(request);
    // The owner's settings change without a new version, so the last ones are kept.
    if (pathname === "/site.json" && response.ok && (await installed(current)).length > 0) await (await caches.open(current)).put(pathname, response.clone());
    return response;
  } catch (error) {
    const kept = await find(request);
    if (kept) return kept;
    if (request.mode !== "navigate") throw error;
    // An address without its last slash, or a tool that was not downloaded.
    return (await find(`${pathname}/`)) ?? (await find(pathname.startsWith("/ar/") ? "/ar/offline/" : "/offline/")) ?? Response.error();
  }
}
self.addEventListener("fetch", (event) => {
  const { method, url, headers } = event.request;
  if (method === "GET" && new URL(url).origin === location.origin && !headers.has("range")) event.respondWith(answer(event.request));
});
