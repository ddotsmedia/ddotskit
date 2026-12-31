import { z } from "zod";
import { defineTool, type Edits, type ReadySource } from "../runtime/workflow.ts";
import { imageManifest, planEach, quality, white } from "./shared.ts";

const settingsSchema = z.strictObject({ turn: z.literal([0, 90, 180, 270]), flipX: z.boolean(), flipY: z.boolean(), quality });
export type TurnSettings = z.infer<typeof settingsSchema>;

/** What happens to one picture: the setting for all of them, and the turn it got on its own. */
export function turningOf({ turn, flipX, flipY }: TurnSettings, { turns }: Edits, sourceId: string) {
  return { turn: (turn + (turns?.[sourceId] ?? 0)) % 360, flipX, flipY };
}

export const turnTool = defineTool<TurnSettings>({
  ...imageManifest,
  id: "I05",
  slug: "rotate-images",
  capabilities: ["batch", "preview", "undo"],
  settingsSchema,
  defaults: { turn: 90, flipX: false, flipY: false, quality: 92 },
  plan(sources, settings, edits) {
    const turning = ({ id }: ReadySource) => turningOf(settings, edits, id);
    // A picture that stays the way it is would only become a worse copy.
    const changed = sources.filter((source) => Object.values(turning(source)).some(Boolean));
    return planEach(changed, ({ type, width, height }, source) => {
      const turned = turning(source);
      const size = turned.turn % 180 === 0 ? { width, height } : { width: height, height: width };
      return { ...size, turned, format: type, quality: settings.quality, background: white };
    });
  },
});
