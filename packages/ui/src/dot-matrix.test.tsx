// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DotMatrix } from "./dot-matrix.tsx";
import { websitePack } from "./website-pack.ts";

const statusLabels = { waiting: "waiting", running: "in progress", checked: "checked", failed: "failed", cancelled: "cancelled" };
const show = (onSelect = vi.fn()) =>
  render(<DotMatrix label="Pack" rows={websitePack((photo) => (photo === 0 ? "failed" : "checked"))} statusLabels={statusLabels} onSelect={onSelect} />);
const dot = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name},`) });

afterEach(() => {
  cleanup();
  document.dir = "";
});

describe("DotMatrix", () => {
  it("shows the 46 outputs of Demonstration A and says each status in words", () => {
    show();
    expect(screen.getAllByRole("button")).toHaveLength(46);
    expect(dot("Photo 1, 480 px").getAttribute("aria-label")).toBe("Photo 1, 480 px, failed");
  });

  it("is a single tab stop with arrow keys inside", () => {
    show();
    expect(screen.getAllByRole("button").filter((button) => button.tabIndex === 0)).toHaveLength(1);
    dot("Photo 1, 480 px").focus();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expect(document.activeElement).toBe(dot("Photo 2, 480 px"));
    expect(dot("Photo 2, 480 px").tabIndex).toBe(0);
    fireEvent.keyDown(document.activeElement!, { key: "End" });
    fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
    expect(document.activeElement).toBe(dot("Photo 16, 960 px"));
  });

  it("follows the reading direction in Arabic", () => {
    document.dir = "rtl";
    show();
    dot("Photo 1, 480 px").focus();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(dot("Photo 2, 480 px"));
  });

  it("reports the selected output", () => {
    const onSelect = vi.fn();
    show(onSelect);
    fireEvent.click(dot("Photo 3, 1600 px"));
    expect(onSelect).toHaveBeenCalledWith("2-1600");
  });
});
