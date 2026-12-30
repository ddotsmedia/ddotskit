import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { DotMatrix, type DotMatrixProps, type DotStatus } from "./dot-matrix.tsx";
import { websitePack } from "./website-pack.ts";

const english: Record<DotStatus, string> = {
  waiting: "waiting",
  running: "in progress",
  checked: "made and checked",
  failed: "failed",
  cancelled: "cancelled",
};

function Selectable(props: DotMatrixProps) {
  const [selected, setSelected] = useState(props.selectedId);
  return <DotMatrix {...props} {...(selected !== undefined && { selectedId: selected })} onSelect={setSelected} />;
}

const meta: Meta<typeof DotMatrix> = {
  title: "Dot matrix",
  component: DotMatrix,
  args: { label: "Website image pack, 46 outputs", statusLabels: english, onSelect: () => {} },
  render: (args) => <Selectable {...args} />,
};
export default meta;
type Story = StoryObj<typeof DotMatrix>;

export const Planned: Story = { args: { rows: websitePack(() => "waiting") } };
export const Working: Story = { args: { rows: websitePack((photo) => (photo < 12 ? "checked" : photo === 12 ? "running" : "waiting")) } };
export const OneFailure: Story = { args: { rows: websitePack((photo) => (photo === 4 ? "failed" : "checked")) } };
export const Cancelled: Story = { args: { rows: websitePack((photo) => (photo < 8 ? "checked" : "cancelled")) } };
export const Arabic: Story = {
  args: {
    label: "حزمة صور الموقع",
    statusLabels: { waiting: "في الانتظار", running: "قيد التنفيذ", checked: "أُنشئ وتم التحقق منه", failed: "فشل", cancelled: "أُلغي" },
    rows: websitePack((photo) => (photo < 12 ? "checked" : "waiting")).map((row) => ({ ...row, label: `عرض ${row.id} بكسل` })),
  },
  globals: { direction: "rtl" },
};
