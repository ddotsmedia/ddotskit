import type { AddedFile } from "@ddotskit/tools/runtime";
import { openSession } from "./session.ts";

/** Replaces whatever the tool had open. */
export function openInTool(slug: string, files: readonly AddedFile[]): void {
  const { session } = openSession(slug);
  session.clear();
  void session.add(files);
}
