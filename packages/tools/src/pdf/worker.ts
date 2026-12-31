import { assemblePdf, PdfError, readPdf } from "@ddotskit/codecs/pdf";
import { Refusal, send, serve } from "../runtime/serve.ts";

serve({
  async inspect({ input: { file, password }, limits }) {
    try {
      return { pdf: await readPdf(file, limits.maxPagesPerFile ?? Infinity, password) };
    } catch (error) {
      if (error instanceof PdfError) return error.code;
      throw error;
    }
  },
  async make({ inputs, tasks }) {
    for (const { id, task } of tasks) {
      if (task.kind !== "pdf") throw new Refusal("process");
      try {
        send({ type: "output", id, result: { content: await assemblePdf(inputs, task.pages) } });
      } catch (error) {
        send({ type: "output-failed", id, code: error instanceof PdfError ? "verification" : "process" });
      }
    }
  },
});
