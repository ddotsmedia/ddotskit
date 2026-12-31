import { uniqueFileNames } from "@ddotskit/engine";

type PickFolder = (options: { mode: "readwrite" }) => Promise<FileSystemDirectoryHandle>;
const picker = () => (typeof window === "undefined" ? undefined : (window as unknown as { showDirectoryPicker?: PickFolder }).showDirectoryPicker);

export const canSaveToFolder = () => picker() !== undefined;

export interface SavedToFolder {
  folder: string;
  count: number;
  failed: boolean;
}

/** Writes files with their folders. A name that is already taken gets a number, so nothing is overwritten. */
export async function saveToFolder(files: readonly { name: string; content: Blob }[]): Promise<SavedToFolder | undefined> {
  let root: FileSystemDirectoryHandle;
  try {
    root = await picker()!.call(window, { mode: "readwrite" });
  } catch {
    // The person closed the window without choosing.
    return undefined;
  }
  let count = 0;
  try {
    for (const { name, content } of files) {
      const parts = name.split("/");
      const last = parts.pop()!;
      let folder = root;
      for (const part of parts) folder = await folder.getDirectoryHandle(part, { create: true });
      const handle = await folder.getFileHandle(await freeName(folder, last), { create: true });
      await content.stream().pipeTo(await handle.createWritable());
      count++;
    }
    return { folder: root.name, count, failed: false };
  } catch {
    return { folder: root.name, count, failed: true };
  }
}

async function freeName(folder: FileSystemDirectoryHandle, name: string): Promise<string> {
  const taken: string[] = [];
  for (let candidate = name; ; candidate = uniqueFileNames([...taken, name]).at(-1)!) {
    try {
      await folder.getFileHandle(candidate);
    } catch (error) {
      // TypeMismatchError means a folder has this name.
      if ((error as DOMException).name === "NotFoundError") return candidate;
    }
    taken.push(candidate);
  }
}
