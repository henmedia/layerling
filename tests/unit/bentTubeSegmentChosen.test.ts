// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector, type BentTubeSegmentPick } from "@/components/workplane/ShapeInspector";
import { bentTubeNaturalDimensions } from "@/lib/bentTubeGeometry";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/* Which segment of a bent tube the panel shows (Discussion #2929): clicked on the tube or chosen in the list, the later counts. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
Element.prototype.scrollIntoView ??= () => {};
Element.prototype.scrollTo ??= () => {};

const fields = { bentTubeSegments: [20, 30, 40].map((length) => ({ length, bendAngle: 20, bendRadius: 15, roll: 0 })) };
const tube = (id: string) => ({ ...fields, ...bentTubeNaturalDimensions(fields), id, name: id, kind: "bentTube", color: "#ffffff", x: 0, z: 0, elevation: 0, rotation: 0 }) as unknown as WorkplaneShape;
const pick = (shapeId: string, index: number, count: number): BentTubeSegmentPick => ({ shapeId, index, selected: true, count });

let root: Root | null = null;
let host: HTMLElement | null = null;
const close = () => { act(() => root?.unmount()); host?.remove(); root = null; };
afterEach(close);
function show(shape: WorkplaneShape, bentTubePick: BentTubeSegmentPick | null) {
  if (!root) {
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
  }
  act(() => root!.render(createElement(ShapeInspector, {
    shape, bentTubePick, snap: 1, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate: vi.fn(), onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(),
  })));
}
const list = () => host!.querySelector<HTMLSelectElement>(".bent-tube-segments select")!;
const choose = (index: number) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(list(), String(index));
  list().dispatchEvent(new Event("change", { bubbles: true }));
});

describe("the bent tube's segment the panel shows", () => {
  it("is kept for each tube while another is looked at", () => {
    show(tube("a"), null);
    choose(2);
    show(tube("b"), pick("b", 1, 1));
    expect(list().value).toBe("1");
    show(tube("a"), pick("b", 1, 1));
    expect(list().value).toBe("2");
  });

  it("does not go back to an old click when the panel opens again", () => {
    const clicked = pick("a", 2, 1);
    show(tube("a"), clicked);
    expect(list().value).toBe("2");
    choose(1);
    close();
    show(tube("a"), clicked);
    expect(list().value).not.toBe("2");
    // A new click counts, also as the panel opens with it.
    close();
    show(tube("a"), pick("a", 2, 2));
    expect(list().value).toBe("2");
  });

  it("does not store an out-of-range pick, so pulling a new end segment keeps the shown segment", () => {
    const endingInBend = {
      ...tube("bent"),
      bentTubeSegments: [
        { length: 20, bendAngle: 90, bendRadius: 15, roll: 0 },
        { length: 15, bendAngle: 90, bendRadius: 15, roll: 0 },
      ],
    } as WorkplaneShape;
    show(endingInBend, null);
    expect(list().value).toBe("0");
    // Out-of-range pick (index 2 on a 2-segment tube) must not be stored.
    const outOfRange = pick("bent", 2, 1);
    show(endingInBend, outOfRange);
    expect(list().value).toBe("0");
    // Once a third segment appears (e.g. pulling tube-end after a bend), the panel stays at segment 0.
    const withAddedEnd = {
      ...endingInBend,
      bentTubeSegments: [...endingInBend.bentTubeSegments!, { length: 30, bendAngle: 0, bendRadius: 15, roll: 0 }],
    } as WorkplaneShape;
    show(withAddedEnd, outOfRange);
    expect(list().value).toBe("0");
  });
});
