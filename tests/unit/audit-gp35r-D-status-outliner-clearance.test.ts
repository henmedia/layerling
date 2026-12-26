// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { ObjectListPanel } from "@/components/workplane/ObjectListPanel";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function makeBox(id: string): WorkplaneShape {
  return {
    id,
    kind: "box",
    name: "",
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    dimensions: { width: 20, depth: 20, height: 20 },
    color: "#3b82f6",
    mode: "solid",
  } as WorkplaneShape;
}

function rectOf(left: number, top: number, width: number, height: number): DOMRect {
  return {
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    toJSON() { return this; },
  } as DOMRect;
}

describe("Audit gp35r-D (4): docked .outliner-panel stays below multi-line floating .editor-status", () => {
  it("defines .outliner-panel top and max-height from --editor-status-clearance in globals.css", () => {
    const css = readFileSync(path.resolve(process.cwd(), "apps/web/src/app/globals.css"), "utf8").replace(/\r\n/g, "\n");
    const start = css.indexOf("\n.outliner-panel {");
    expect(start).toBeGreaterThan(-1);
    const block = css.slice(start, css.indexOf("}", start));
    expect(block).toContain("var(--editor-status-clearance");
    expect(block).toContain("max(64px");
    expect(block).toContain("max-height: calc(100% - var(--outliner-dock-top)");
  });

  it("sets --editor-status-clearance when a multi-line .editor-status overlaps the docked column and clears it when removed", async () => {
    const editor = document.createElement("div");
    editor.className = "layerling-editor";
    const stage = document.createElement("div");
    stage.className = "workplane-stage";
    // Simulate toolbar height 121px -> stage starts at y=121, height=849
    stage.getBoundingClientRect = () => rectOf(0, 121, 1600, 849);
    editor.appendChild(stage);
    document.body.appendChild(editor);

    const root = createRoot(stage);
    act(() => {
      root.render(createElement(ObjectListPanel, {
        shapes: [makeBox("b1")],
        selectedIds: ["b1"],
        onSelectShape: () => {},
        onToggleLock: () => {},
        onToggleHidden: () => {},
        onClose: () => {},
      }));
    });
    cleanups.push(() => {
      act(() => root.unmount());
      editor.remove();
    });

    const panel = stage.querySelector<HTMLElement>(".outliner-panel")!;
    expect(panel).not.toBeNull();
    panel.getBoundingClientRect = () => rectOf(104, 185, 300, 200);

    // Without any status notice, clearance is unset or 0px
    expect(panel.style.getPropertyValue("--editor-status-clearance")).toMatch(/^$|^0px$/);

    // Add a 2-line .editor-status (top=143, height=52 => bottom=195, overlapping docked top=185)
    const status = document.createElement("p");
    status.className = "editor-status";
    status.textContent = "History view: a multi-line floating notice above the object list.";
    status.getBoundingClientRect = () => rectOf(104, 143, 520, 52);
    await act(async () => {
      editor.appendChild(status);
      await Promise.resolve();
    });

    // Required offset inside stage: status.bottom (195) - stage.top (121) + 8 = 82px (> 64px)
    const twoLine = Number.parseFloat(panel.style.getPropertyValue("--editor-status-clearance"));
    expect(twoLine).toBeGreaterThanOrEqual(82);

    // Grow to a 3-line notice or Focus Mode over-panels (top=177, height=70 => bottom=247)
    status.getBoundingClientRect = () => rectOf(104, 177, 520, 70);
    await act(async () => {
      window.dispatchEvent(new Event("resize"));
      await Promise.resolve();
    });
    const threeLine = Number.parseFloat(panel.style.getPropertyValue("--editor-status-clearance"));
    expect(threeLine).toBeGreaterThanOrEqual(134);

    // Remove status notice -> clearance resets cleanly so panel returns to top: 64px
    await act(async () => {
      status.remove();
      await Promise.resolve();
    });
    expect(panel.style.getPropertyValue("--editor-status-clearance")).toMatch(/^$|^0px$/);
  });
});
