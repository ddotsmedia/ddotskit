import { assemblePdf, PdfError, readPdf } from "@ddotskit/codecs/pdf";
import { picturesToPdf, PictureError } from "@ddotskit/codecs/picture-pdf";
import { probeFile } from "../runtime/probe-file.ts";
import { Refusal, send, serve } from "../runtime/serve.ts";

serve({
  async inspect({ input: { file, password }, inspection, limits }) {
    if (inspection === "image") {
      const image = await probeFile(file);
      return image ? { image } : "damaged";
    }
    try {
      return { pdf: await readPdf(file, limits.maxPagesPerFile ?? Infinity, password) };
    } catch (error) {
      if (error instanceof PdfError) return error.code;
      throw error;
    }
  },
  async make({ inputs, tasks }) {
    for (const { id, task } of tasks) {
      if (task.kind !== "pdf" && task.kind !== "pictures") throw new Refusal("process");
      try {
        const content = task.kind === "pictures" ? await picturesToPdf(inputs.map(({ file }) => file), task.layout) : await assemblePdf(inputs, task.pages, task);
        send({ type: "output", id, result: { content } });
      } catch (error) {
        send({ type: "output-failed", id, code: error instanceof PictureError ? "decode" : error instanceof PdfError ? "verification" : "process" });
      }
    }
  },
});
