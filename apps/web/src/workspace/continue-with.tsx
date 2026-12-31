"use client";
import { tools } from "@ddotskit/tools/catalog";
import { accepts, type AddedFile, type Snapshot, type Workflow } from "@ddotskit/tools/runtime";
import { useRouter } from "next/navigation";
import { useLanguage } from "../components/language.tsx";
import { toolPage, type Slug } from "../components/tool-cards.ts";
import { ToolGlyph } from "../components/tool-glyph.tsx";
import { useSite } from "../site/site.ts";
import { lastPart } from "./files.ts";
import { openInTool } from "./open-in-tool.ts";

export function ContinueWith({ workflow, state }: { workflow: Workflow; state: Snapshot<unknown> }) {
  const { t, to } = useLanguage();
  const { off } = useSite();
  const router = useRouter();
  const ready = state.outputs.flatMap((output) => {
    const result = state.results.get(output.id);
    return result ? [{ output, result }] : [];
  });
  // Create ZIP hands over an archive, not the files on screen.
  if (ready.length === 0 || workflow.archive) return null;
  const next = tools.continuations(workflow).filter((tool) => tool.slug !== workflow.slug && !off.includes(tool.slug) && ready.length <= tool.limits.maxFiles && ready.every(({ output }) => accepts(tool.acceptedTypes, output.type)));
  if (next.length === 0) return null;
  const open = (slug: string) => {
    const modified = new Map(state.sources.map(({ id, file }) => [id, file.lastModified]));
    openInTool(
      slug,
      ready.map(({ output, result }): AddedFile => ({
        file: new File([result.content], lastPart(output.name), { type: output.type, ...(!output.task && { lastModified: modified.get(output.sourceId)! }) }),
        path: output.name,
      })),
    );
    router.push(to(toolPage(slug)));
  };
  return (
    <section className="next-tools" aria-labelledby="next-title">
      <h2 id="next-title">{t.next.title}</h2>
      <p className="hint">{t.next.hint}</p>
      <div>
        {next.map(({ slug }) => <button key={slug} type="button" onClick={() => open(slug)}><ToolGlyph slug={slug as Slug} />{t.tools[slug as Slug].name}</button>)}
      </div>
    </section>
  );
}
