// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { threadNaturalFootprint, threadNaturalHeight, threadSettings, type ThreadShapeFields } from "@/lib/threadGeometry";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/* The list "Bit or key" of a screw's drive (#1052), checked in the whole-project pass GP33, package 18. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) HTMLElement.prototype.scrollTo = () => {};

let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const screw: ThreadShapeFields = { threadRole: "screw", threadDiameter: 4, threadPitch: 0.7, threadHead: "cylinder", threadDrive: "torx" };

function render(fields: ThreadShapeFields, saved: ThreadShapeFields) {
  const settings = threadSettings(fields);
  const footprint = threadNaturalFootprint(settings);
  const shape = {
    id: "screw", kind: "thread", name: "Screw", color: "#3b82f6", x: 0, z: 0, elevation: 0, rotation: 0,
    width: footprint.width, depth: footprint.depth, height: threadNaturalHeight(settings), ...fields,
  } as WorkplaneShape;
  const onUpdate = vi.fn();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(ShapeInspector, {
    shape, snap: 1, snapOpen: false, workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, shapeCustomizations: { thread: { ...saved } } }, onUpdate, onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(),
  })));
  /** The arrow beside a row's name. */
  const arrow = (label: string) => [...host!.querySelectorAll("span")].find((entry) => entry.textContent?.startsWith(label) && entry.querySelector(":scope > .property-reset"))?.querySelector<HTMLElement>(".property-reset") ?? null;
  const list = [...host.querySelectorAll("select")].find((entry) => [...entry.options].some((option) => option.value === "T10"))!;
  return { arrow, list, onUpdate };
}

describe("the reset arrow of a screw saved as the default", () => {
  it("is not beside the list, where it did nothing; the size below has its own and takes the bit back", () => {
    const { arrow, list, onUpdate } = render({ ...screw, threadDriveSize: 4.15 }, screw);
    expect(list.value).toBe("T20");
    expect(arrow("Bit or key")).toBeNull();
    act(() => arrow("Drive size")!.click());
    const patch = onUpdate.mock.calls[0][0] as Partial<WorkplaneShape>;
    expect("threadDriveSize" in patch).toBe(true);
    expect(patch.threadDriveSize).toBeUndefined();
  });
});
