import encode, { init } from "@jsquash/webp/encode.js";
import { degrees, PDFDocument } from "@cantoo/pdf-lib";
import readExcelFile from "read-excel-file/universal-single-thread";
import writeExcelFile from "write-excel-file/universal-single-thread";
import { textCells } from "../reconciliation.ts";

async function outcome(attempt: () => unknown): Promise<string> {
  try {
    await attempt();
    return "allowed";
  } catch {
    return "blocked";
  }
}

const tasks = {
  async webp({ wasm, image }: { wasm: WebAssembly.Module; image: ImageData }) {
    await init(wasm);
    return encode(image, { quality: 82 });
  },
  async excel() {
    const file = await writeExcelFile(textCells.map((value) => [{ value, type: String }])).toArrayBuffer();
    return readExcelFile(file, { trim: false });
  },
  async pdf() {
    const source = await PDFDocument.create();
    for (const width of [100, 200, 300]) source.addPage([width, 400]);
    source.encrypt({ userPassword: "open-me", ownerPassword: "owner" });
    const opened = await PDFDocument.load(await source.save(), { password: "open-me" });
    const result = await PDFDocument.create();
    for (const page of await result.copyPages(opened, [2, 0, 1])) result.addPage(page);
    result.getPage(2).setRotation(degrees(90));
    const reread = await PDFDocument.load(await result.save());
    return reread.getPages().map((page) => [page.getWidth(), page.getRotation().angle]);
  },
  async network() {
    const url = new URL("/leak", self.location.origin);
    const eventually = (listen: (done: () => void, refuse: () => void) => void) =>
      outcome(() => new Promise<void>((resolve, reject) => listen(resolve, reject)));
    return {
      fetch: await outcome(() => fetch(url)),
      xhr: await eventually((done, refuse) => {
        const request = new XMLHttpRequest();
        request.onload = done;
        request.onerror = refuse;
        request.open("GET", url);
        request.send();
      }),
      eventSource: await eventually((done, refuse) => {
        const source = new EventSource(url);
        source.onopen = done;
        source.onerror = refuse;
      }),
      socket: await eventually((done, refuse) => {
        const socket = new WebSocket(`ws://${self.location.host}/leak`);
        socket.onopen = done;
        socket.onerror = refuse;
      }),
      importScripts: await outcome(() => {
        (self as unknown as { importScripts(url: string): void }).importScripts("/leak");
      }),
      eval: await outcome(() => (0, eval)("1")),
    };
  },
};

self.onmessage = async ({ data }: MessageEvent<{ task: keyof typeof tasks; input: never }>) => {
  try {
    self.postMessage({ value: await tasks[data.task](data.input) });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
