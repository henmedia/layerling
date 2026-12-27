// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { t } from "@/lib/i18n";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) {
  HTMLElement.prototype.scrollTo = () => {};
}

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});


function shown(kind: WorkplaneShape["kind"], fields: Partial<WorkplaneShape>) {
  const shape = { ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === kind)!, 0), ...fields } as WorkplaneShape;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: 1, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate: vi.fn(), onSnapChange: vi.fn(), onSnapOpenChange: vi.fn() }));
  });
  return host.textContent ?? "";
}

describe("sliders that change nothing are not shown (gp40)", () => {
  it.each([["bevel", true], ["flat", false]] as const)("a picture frame's depth of the face, %s", (profile, there) => {
    const text = shown("pictureFrame", { pictureFrame: { profile } });
    expect(text).toContain(t("pictureFrame.profileHeight"));
    expect(text.includes(t("pictureFrame.relief"))).toBe(there);
  });

  it.each([["both", true], ["clip", true], ["pins", false]] as const)("a latch's grip, %s", (latchPart, there) => {
    const text = shown("latch", { latchPart });
    expect(text).toContain(t("lid.latchWidth"));
    expect(text.includes(t("lid.latchGrip"))).toBe(there);
  });
});
