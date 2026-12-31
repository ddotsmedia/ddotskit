import type { Studio } from "../components/tool-cards.ts";

const prefix = "offline-";
const marker = "/offline/studios";

interface Part {
  files: string[];
  bytes: number;
}
export interface OfflineList {
  version: string;
  shared: Part;
  studios: Record<Studio, Part>;
}

export const canWorkOffline = () => "serviceWorker" in navigator && "caches" in window;
export async function readList(): Promise<OfflineList> {
  const response = await fetch("/offline.json", { cache: "no-store" });
  if (!response.ok) throw new Error("The list is missing");
  return (await response.json()) as OfflineList;
}

const names = async () => (await caches.keys()).filter((name) => name.startsWith(prefix));
async function studiosIn(name: string): Promise<Studio[]> {
  const response = await (await caches.open(name)).match(marker);
  return response ? ((await response.json()) as Studio[]) : [];
}
export async function installedStudios(): Promise<Studio[]> {
  return [...new Set((await Promise.all((await names()).map(studiosIn))).flat())];
}

/** Downloads one studio. The studio counts as installed only when every file has arrived. */
export async function installStudio(list: OfflineList, studio: Studio, onProgress: (share: number) => void): Promise<void> {
  const cache = await caches.open(prefix + list.version);
  const before = await installedStudios();
  // An update can have changed the website since the other studios were downloaded, so they are completed too.
  const studios = [...new Set([...before, studio])];
  const files = [...new Set([...list.shared.files, ...studios.flatMap((name) => list.studios[name].files)])];
  const missing: string[] = [];
  for (const file of files) if (!(await cache.match(file))) missing.push(file);
  let done = 0;
  const next = missing.values();
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (const file of next) {
        // Asks the host again, so that a page kept by the browser cannot be older than the list.
        await cache.add(new Request(file, { cache: "no-cache" }));
        onProgress(++done / missing.length);
      }
    }),
  );
  await cache.put(marker, Response.json(studios));
  await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
  await navigator.serviceWorker.ready;
  // Asks the browser not to clear the files when space runs low. It may refuse.
  // Firefox asks the person first, and the studio is ready whatever the answer is, so nothing waits for it.
  void navigator.storage?.persist?.().catch(() => false);
}

export async function removeStudio(list: OfflineList, studio: Studio): Promise<void> {
  const left = (await installedStudios()).filter((name) => name !== studio);
  if (left.length === 0) return removeAllStudios();
  const needed = new Set([...list.shared.files, ...left.flatMap((name) => list.studios[name].files)]);
  for (const name of await names()) {
    const cache = await caches.open(name);
    await cache.put(marker, Response.json(left));
    for (const file of list.studios[studio].files) if (!needed.has(file)) await cache.delete(file);
  }
}

export async function removeAllStudios(): Promise<void> {
  if (!canWorkOffline()) return;
  for (const name of await names()) await caches.delete(name);
  for (const registration of await navigator.serviceWorker.getRegistrations()) await registration.unregister();
}
