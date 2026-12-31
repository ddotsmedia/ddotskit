import type { AddedFile } from "@ddotskit/tools/runtime";

/** Hidden files such as .DS_Store come along with a folder, but nobody chose them. */
const isHidden = (path: string) => path.split("/").some((part) => part.startsWith("."));

export function chosenFiles(files: FileList | null): AddedFile[] {
  return Array.from(files ?? [], (file) => ({ file, path: file.webkitRelativePath || file.name })).filter(({ file, path }) => !file.webkitRelativePath || !isHidden(path));
}

/** Collects dropped files, including those inside dropped folders. */
export async function droppedFiles(transfer: DataTransfer): Promise<AddedFile[]> {
  // Entries must be read before the first await, because the browser then empties the list.
  const entries = Array.from(transfer.items, (item) => (item.kind === "file" ? item.webkitGetAsEntry() : null));
  if (!entries.some((entry) => entry?.isDirectory)) return Array.from(transfer.files, (file) => ({ file }));
  return (await Promise.all(entries.map((entry) => (entry ? readEntry(entry) : [])))).flat();
}

async function readEntry(entry: FileSystemEntry): Promise<AddedFile[]> {
  if (isHidden(entry.name)) return [];
  if (entry.isFile) return [{ file: await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject)), path: entry.fullPath.replace(/^\//, "") }];
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  const files: AddedFile[] = [];
  for (;;) {
    // Browsers return a folder in portions, ending with an empty one.
    const portion = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
    if (portion.length === 0) return files;
    for (const child of portion) files.push(...(await readEntry(child)));
  }
}

/** Files that visitors can try. They are part of the website and load only when asked for. */
export async function loadSamples(names: readonly string[]): Promise<AddedFile[]> {
  return Promise.all(
    names.map(async (name) => {
      const response = await fetch(`/samples/${name}`);
      if (!response.ok) throw new Error("A sample did not load");
      return { file: new File([await response.blob()], name, { type: response.headers.get("content-type")?.split(";")[0] ?? "", lastModified: Date.UTC(2026, 0, 15) }) };
    }),
  );
}

export const lastPart = (path: string) => path.slice(path.lastIndexOf("/") + 1);

export function download(content: Blob, name: string): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(content);
  link.download = name;
  link.click();
  // Safari starts the download after this call returns.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** Downloads one after another, because browsers drop downloads that start at the same moment. */
export async function downloadAll(files: readonly { name: string; content: Blob }[]): Promise<void> {
  for (const { name, content } of files) {
    download(content, lastPart(name));
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}
