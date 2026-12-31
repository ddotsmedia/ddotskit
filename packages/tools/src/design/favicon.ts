import { z } from "zod";
import { colour, imageManifest, white } from "../image/shared.ts";
import { defineTool, type PlannedOutput, type Task } from "../runtime/workflow.ts";

const settingsSchema = z.strictObject({ name: z.string().trim().min(1).max(60), background: colour, theme: colour, padding: z.number().int().min(0).max(30) });
export type FaviconSettings = z.infer<typeof settingsSchema>;

/** Android may cut a maskable icon to a circle of 80% of its width. */
export const maskablePadding = 10;
export const icoSizes = [16, 32, 48];

export const manifestText = ({ name, background, theme }: FaviconSettings) =>
  `${JSON.stringify(
    {
      name,
      short_name: name.length > 12 ? name.split(" ")[0]!.slice(0, 12) : name,
      icons: [
        { src: "/icon-192.png", type: "image/png", sizes: "192x192" },
        { src: "/icon-512.png", type: "image/png", sizes: "512x512" },
        { src: "/icon-maskable-512.png", type: "image/png", sizes: "512x512", purpose: "maskable" },
      ],
      start_url: "/",
      display: "standalone",
      background_color: background,
      theme_color: theme,
    },
    null,
    2,
  )}\n`;

export const headText = ({ theme }: FaviconSettings) =>
  `<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">
<link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<meta name="theme-color" content="${theme}">
`;

export const faviconTool = defineTool<FaviconSettings>({
  ...imageManifest,
  id: "G03",
  slug: "favicon-generator",
  studio: "design",
  limits: { ...imageManifest.limits, maxFiles: 1 },
  outputTypes: ["image/x-icon", "image/png", "application/manifest+json", "text/html"],
  capabilities: ["preview", "undo"],
  settingsSchema,
  defaults: { name: "My website", background: white, theme: white, padding: 0 },
  plan([source], settings) {
    if (!source) return { outputs: [] };
    const { background, padding } = settings;
    const output = (name: string, type: string, task: Task, size?: number): PlannedOutput => ({ id: `${source.id}:${name}:${JSON.stringify(task)}`, sourceId: source.id, name, type, task, ...(size && { width: size, height: size }) });
    const icon = (name: string, size: number, padding: number, fill: string | null) => output(name, "image/png", { kind: "icon", sizes: [size], padding, fill, format: "image/png" }, size);
    const text = (name: string, type: string, text: string) => output(name, type, { kind: "text", text, type });
    return {
      outputs: [
        output("favicon.ico", "image/x-icon", { kind: "icon", sizes: icoSizes, padding, fill: null, format: "image/x-icon" }),
        icon("icon-192.png", 192, padding, null),
        icon("icon-512.png", 512, padding, null),
        // Phones put these on the home screen, where see-through parts would turn black.
        icon("icon-maskable-512.png", 512, Math.max(maskablePadding, padding), background),
        icon("apple-touch-icon.png", 180, padding, background),
        text("manifest.webmanifest", "application/manifest+json", manifestText(settings)),
        text("head.html", "text/html", headText(settings)),
      ],
    };
  },
});
