// @vitest-environment jsdom
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToolInsertPanel } from "@/components/workplane/ToolInsertPanel";
import { normalizeToolInsertSettings, TOOL_INSERT_DEFAULTS, type PocketOutline, type ToolInsertSettings } from "@/lib/toolInsert";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const rect = (x0: number, y0: number, x1: number, y1: number) => ({
  nodes: [
    { x: x0, y: y0, corner: true },
    { x: x1, y: y0, corner: true },
    { x: x1, y: y1, corner: true },
    { x: x0, y: y1, corner: true },
  ],
});

const outline: PocketOutline = {
  rings: [rect(10, 10, 30, 50), rect(45, 10, 75, 40)],
  box: { minX: 10, minY: 10, maxX: 75, maxY: 50 },
};

describe("audit gp54-03: ToolInsertPanel test print edge mode hides pocket highlight", () => {
  const cleanups: Array<() => void> = [];
  beforeEach(() => { window.localStorage.clear(); });
  afterEach(() => { while (cleanups.length) cleanups.pop()!(); });

  it("hides the tested-pocket highlight when Print is switched to Outside edge", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const onTest = vi.fn(async () => null);
    const settings: ToolInsertSettings = normalizeToolInsertSettings(TOOL_INSERT_DEFAULTS);
    await act(async () => root.render(createElement(ToolInsertPanel, {
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      projectId: "test",
      onClose: () => {},
      onCreate: async () => "insert-1",
      onTestPrint: onTest,
      editing: { id: "a", record: { settings, pockets: outline } },
    })));
    cleanups.push(() => { act(() => root.unmount()); host.remove(); });
    const find = <T extends HTMLElement>(id: string) => host.querySelector<T>(`[data-testid="tool-insert-${id}"]`);
    const click = (id: string) => act(async () => { find(id)!.click(); await Promise.resolve(); });

    await act(async () => {
      const details = find<HTMLDetailsElement>("test")!;
      details.open = true;
      details.dispatchEvent(new Event("toggle"));
    });
    await click("test-pocket-1");
    expect(find("pocket-tested")).not.toBeNull();
    await click("test-edge");
    expect(find("pocket-tested")).toBeNull();
    await click("test-pockets");
    expect(find("pocket-tested")).not.toBeNull();
  });
});
