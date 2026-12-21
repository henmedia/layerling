// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { SecondaryToolbar } from "@/components/workplane/SecondaryToolbar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function buildMinimalToolbarProps(): Parameters<typeof SecondaryToolbar>[0] {
  const noop = () => {};
  const base: Record<string, unknown> = {
    toolbarMode: "geometry",
    projectName: "Test",
    onProjectNameChange: noop,
    onToolbarModeChange: noop,
    selectionFacts: {
      count: 0,
      solids: 0,
      holes: 0,
      locked: 0,
      groups: 0,
      sketches: 0,
      text: 0,
      hasSketch: false,
      hasLocked: false,
      hasHole: false,
      hasGroup: false,
      allGroups: false,
      allSketches: false,
      allHidden: false,
    },
    sketchShapeOptions: { sides: 6, points: 5, innerRatio: 0.5, teeth: 12, module: 2 },
    hiddenShapeCount: 0,
    shapeCount: 0,
    attachmentCount: 0,
    selectionSetNames: [],
    objects: [],
    noteCount: 0,
    overhangAngle: 45,
    canUndo: false,
    canRedo: false,
    onHome: noop,
    onGuide: noop,
    onShortcuts: noop,
    onInteractiveHelp: noop,
    onWhatsNew: noop,
  };
  return new Proxy(base, {
    get(target, prop) {
      if (prop in target) return target[prop as string];
      if (typeof prop === "string" && prop.startsWith("on")) return noop;
      return false;
    },
  }) as unknown as Parameters<typeof SecondaryToolbar>[0];
}

describe("Audit gp19-55: SecondaryToolbar DOM order matches visual top-to-bottom order", () => {
  it("renders .toolbar-title-row before .toolbar-mode-content so Tab moves from top bar to ribbon", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    cleanups.push(() => {
      act(() => root.unmount());
      host.remove();
    });

    act(() => {
      root.render(createElement(SecondaryToolbar, buildMinimalToolbarProps()));
    });

    const titleRow = host.querySelector<HTMLElement>(".toolbar-title-row");
    const ribbon = host.querySelector<HTMLElement>(".toolbar-mode-content");
    expect(titleRow).not.toBeNull();
    expect(ribbon).not.toBeNull();

    // DOCUMENT_POSITION_FOLLOWING means `ribbon` comes AFTER `titleRow` in DOM & Tab order.
    const relation = titleRow!.compareDocumentPosition(ribbon!);
    expect(relation & Node.DOCUMENT_POSITION_FOLLOWING).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});
