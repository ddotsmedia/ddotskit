"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useLanguage } from "../components/language.tsx";
import { studios, type Studio } from "../components/tool-cards.ts";
import { canWorkOffline, installedStudios, installStudio, readList, removeStudio, type OfflineList } from "./studios.ts";

const never = () => () => undefined;

/** Lets a person keep a whole studio on the device. `cleared` changes when all data was deleted. */
export function OfflineStudios({ cleared }: { cleared: number }) {
  const { t, say, bytes } = useLanguage();
  const possible = useSyncExternalStore(never, canWorkOffline, () => true);
  const [list, setList] = useState<OfflineList>();
  const [installed, setInstalled] = useState<Studio[]>();
  const [busy, setBusy] = useState<{ studio: Studio; share: number }>();
  const [failed, setFailed] = useState<Studio>();
  useEffect(() => {
    if (!canWorkOffline()) return;
    void installedStudios().then(setInstalled, () => setInstalled([]));
    void readList().then(setList, () => undefined);
  }, [cleared]);

  async function change(studio: Studio, task: (list: OfflineList) => Promise<void>) {
    setFailed(undefined);
    setBusy({ studio, share: 0 });
    try {
      // The website may have been updated since this page was opened.
      const latest = await readList().catch(() => list);
      if (!latest) throw new Error("The list is missing");
      setList(latest);
      await task(latest);
    } catch {
      setFailed(studio);
    }
    setInstalled(await installedStudios().catch(() => []));
    setBusy(undefined);
  }
  return (
    <section id="offline" className="offline">
      <h2>{t.offline.title}</h2>
      <p>{possible ? t.offline.text : t.offline.unsupported}</p>
      {possible && (
        <ul>
          {studios.map((studio) => {
            const ready = installed?.includes(studio);
            const name = t.catalog.studios[studio];
            const now = busy?.studio === studio ? busy : undefined;
            const size = list && list.studios[studio].bytes + (installed?.length ? 0 : list.shared.bytes);
            return (
              <li key={studio} data-ready={ready || undefined}>
                <i aria-hidden="true" />
                <div>
                  <h3>{name}</h3>
                  <p role="status">{now && !ready ? say(t.offline.progress, { percent: Math.round(now.share * 100) }) : failed === studio ? t.offline.failed : ready ? t.offline.ready : size ? bytes(size) : ""}</p>
                </div>
                {ready ? (
                  <button type="button" disabled={busy !== undefined || !list} aria-label={say(t.offline.removeName, { studio: name })} onClick={() => void change(studio, (own) => removeStudio(own, studio))}>{t.offline.remove}</button>
                ) : (
                  <button type="button" disabled={busy !== undefined || !list} aria-label={say(t.offline.downloadName, { studio: name })} onClick={() => void change(studio, (own) => installStudio(own, studio, (share) => setBusy({ studio, share })))}>{t.offline.download}</button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {possible && <p className="hint">{t.offline.app}</p>}
    </section>
  );
}
