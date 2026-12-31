import type { Slug } from "../components/tool-cards.ts";
import { CreateZipPanel, ExtractZipPanel, RenamePanel } from "./settings/file-tools.tsx";
import { CompressPanel, ConvertPanel, CropPanel, ResizePanel } from "./settings/image-tools.tsx";
import { WebsitePackSettings } from "./settings/website-pack.tsx";
import { toolUi, type ToolUi } from "./ui.ts";
import { CropView } from "./views/crop.tsx";
import { CreateZipView, DuplicatesView, ExtractView, RenameView } from "./views/files.tsx";
import { PicturesView } from "./views/pictures.tsx";

const pictures = { kind: "images", opens: "photographs", samples: ["dunes-dawn.jpg", "dunes-noon.jpg", "three-dots-clear.png"] } as const;
const files = { kind: "files", opens: "files", samples: ["opening-hours.txt", "opening-hours-copy.txt", "prices.csv", "dunes-dawn.jpg"] } as const;

export const toolUis: Record<Slug, ToolUi> = {
  "website-image-pack": toolUi({ ...pictures, View: PicturesView, Settings: WebsitePackSettings, archiveName: "website-images.zip", alwaysZip: true }),
  "resize-images": toolUi({ ...pictures, View: PicturesView, Settings: ResizePanel, archiveName: "resized-images.zip" }),
  "crop-images": toolUi({ ...pictures, View: CropView, Settings: CropPanel, archiveName: "cropped-images.zip" }),
  "convert-images": toolUi({ ...pictures, View: PicturesView, Settings: ConvertPanel, archiveName: "converted-images.zip" }),
  "compress-images": toolUi({ ...pictures, View: PicturesView, Settings: CompressPanel, archiveName: "compressed-images.zip" }),
  "rename-files": toolUi({ ...files, View: RenameView, Settings: RenamePanel, archiveName: "renamed-files.zip" }),
  "find-duplicate-files": toolUi({ ...files, View: DuplicatesView, archiveName: "files-without-duplicates.zip" }),
  "create-zip": toolUi({ ...files, View: CreateZipView, Settings: CreateZipPanel, archiveName: "files.zip", alwaysZip: true }),
  "extract-zip": toolUi({ ...files, opens: "archives", samples: ["sample.zip"], View: ExtractView, Settings: ExtractZipPanel, archiveName: "extracted-files.zip" }),
};
