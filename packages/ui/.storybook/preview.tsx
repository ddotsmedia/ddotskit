import type { Preview } from "@storybook/react-vite";
import "../src/tokens.css";

const preview: Preview = {
  globalTypes: {
    theme: { toolbar: { title: "Theme", items: ["light", "dark"], dynamicTitle: true } },
    direction: { toolbar: { title: "Direction", items: ["ltr", "rtl"], dynamicTitle: true } },
  },
  initialGlobals: { theme: "light", direction: "ltr" },
  decorators: [
    (Story, { globals }) => {
      document.documentElement.dataset.theme = globals.theme as string;
      document.dir = globals.direction as string;
      document.body.style.background = "var(--canvas)";
      return <Story />;
    },
  ],
};
export default preview;
