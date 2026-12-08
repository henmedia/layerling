// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { CutOutPanel } from "@/components/workplane/CutOutPanel";
import { buildGroupedShapeFromSelection, buildIntersectionShapeFromSelection, exportSolidVolume } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { cloneWorkplaneShapeTreeWithFreshIds, withHoleMode } from "@/lib/workplaneShapes";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Cut out with Keep both pieces (Facebook group, 30.11.2026): a cutting shape cuts a body in two in place, the body
 * with the cavity and the piece that lay inside the cutting shape, instead of six steps with copies and an intersection.
 * The editor builds the piece as the intersection of copies of the two and the rest as the body grouped with the
 * cutting shape as a hole; together they must be the body again.
 */
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

beforeAll(async () => {
  Element.prototype.scrollTo ??= () => {};
  kernel.runtime = manifoldModule().then((runtime) => {
    runtime.setup();
    rememberManifoldRuntime(runtime);
    return runtime;
  });
  await kernel.runtime;
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function body(id: string, kind: "box" | "cylinder", x: number, elevation: number, width: number, height: number, depth = width): WorkplaneShape {
  return { id, name: id, kind, color: "#d41721", x, z: 0, elevation, size: Math.max(width, depth), width, depth, height, rotation: 0 } as WorkplaneShape;
}

describe("the Keep both pieces switch", () => {
  function mount(keepBoth: boolean, onKeepBothChange: (value: boolean) => void = () => {}) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root!.render(createElement(CutOutPanel, {
        partName: "Cutter", hostName: "Fuselage", partColor: "#22aa44", hostColor: "#d41721", clearance: 0, keepBoth, workspace: DEFAULT_WORKPLANE_WORKSPACE, busy: false, error: null,
        onClearanceChange: () => {}, onKeepBothChange, onSwap: () => {}, onApply: () => {}, onCancel: () => {},
      }));
    });
    return container;
  }
  const checkbox = (panel: HTMLElement) =>
    [...panel.querySelectorAll<HTMLLabelElement>("label")].find((label) => label.textContent === "Keep both pieces")!.querySelector<HTMLInputElement>("input")!;

  it("is off at first and names the body that stays", () => {
    const panel = mount(false);
    expect(checkbox(panel).checked).toBe(false);
    expect(panel.textContent).toContain("Stays as it is: Cutter");
    expect(panel.textContent).toContain("Gets the cavity: Fuselage");
    const swatches = panel.querySelectorAll<HTMLSpanElement>(".tool-roles .outliner-swatch");
    expect(swatches).toHaveLength(2);
    const swapButton = panel.querySelector<HTMLButtonElement>(".tool-roles button.secondary");
    expect(swapButton?.textContent?.trim()).toBe("Swap");
    expect(swapButton?.title).toBe("Swap which body stays and which gets the cavity");
  });

  it("hands its state on and names the cutting shape when it is on", () => {
    const changes: boolean[] = [];
    const off = mount(false, (value) => changes.push(value));
    act(() => checkbox(off).click());
    expect(changes).toEqual([true]);
    act(() => root?.unmount());
    container?.remove();
    const on = mount(true);
    expect(checkbox(on).checked).toBe(true);
    expect(on.textContent).toContain("Cutting shape: Cutter");
    expect(on.textContent).toContain("The cutting shape is deleted.");
  });
});

describe("the two pieces", () => {
  it("are the body again, the cavity and the piece without anything lost", async () => {
    // A box 40 x 20 x 20 and a cylinder 10 across standing through it: the piece is a cylinder 20 tall.
    const host = body("fuselage", "box", 0, 0, 40, 20, 20);
    const cutter = body("cutter", "cylinder", 5, -5, 10, 30);
    const shared = await buildIntersectionShapeFromSelection(
      [cloneWorkplaneShapeTreeWithFreshIds(host, "cutpiece"), cloneWorkplaneShapeTreeWithFreshIds(cutter, "cutpiece")],
      1_000_000,
    );
    expect(shared.empty).toBe(false);
    const piece = shared.group!;
    const { group: rest } = await buildGroupedShapeFromSelection([host, withHoleMode(cloneWorkplaneShapeTreeWithFreshIds(cutter, "cutout"), true)], 1_000_000);
    const hostVolume = (await exportSolidVolume([host])).volumeMm3;
    const pieceVolume = (await exportSolidVolume([piece])).volumeMm3;
    const restVolume = (await exportSolidVolume([rest!])).volumeMm3;
    expect(hostVolume).toBeCloseTo(16000, 0);
    // The cylinder is a polygon round, so its share is a little under pi r^2 h.
    expect(pieceVolume).toBeGreaterThan(Math.PI * 25 * 20 * 0.97);
    expect(pieceVolume).toBeLessThan(Math.PI * 25 * 20 * 1.001);
    // Within a hundredth of a percent: the two round walls are cut from the same polygon, give or take the kernel's rounding.
    expect(Math.abs(pieceVolume + restVolume - hostVolume)).toBeLessThan(hostVolume * 1e-4);
    // No id stands in both: the piece is built from copies.
    const ids = (shape: WorkplaneShape): string[] => [shape.id, ...(shape.groupedShapes ?? []).flatMap(ids)];
    expect(ids(piece).filter((id) => ids(rest!).includes(id))).toEqual([]);
  });

  it("finds nothing to keep when the cutting shape misses the body", async () => {
    const host = body("fuselage", "box", 0, 0, 40, 20, 20);
    const cutter = body("cutter", "cylinder", 80, 0, 10, 30);
    const shared = await buildIntersectionShapeFromSelection([host, cutter], 1_000_000);
    expect(shared.empty).toBe(true);
  });
});
