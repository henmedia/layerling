// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector, type ShapeInspectorUpdateOptions } from "@/components/workplane/ShapeInspector";
import { builtDraft, patchWithResizeAnchor, patchWithUniformHeightScale, selectionWorldYBounds } from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { keepsProportionsForUpdate } from "@/lib/keepProportions";
import { MESSAGES_EN } from "@/lib/messages.en";
import { heightPatchKeepingBase } from "@/lib/rotationPivot";
import { scaledHorizontalShapePatch, worldBoxOfShapes } from "@/lib/scaleByPercent";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { MIN_SKADIS_SNAP_HEIGHT, MIN_SKADIS_SNAP_PLATE, MIN_SKADIS_SNAP_WIDTH, skadisDepthForPlate, snapPegSize } from "@/lib/skadisGeometry";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape, resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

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

function hook(patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "skadis")!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "hook", x: 0, z: 0, elevation: 0, ...patch } as WorkplaneShape);
}

function snapPeg(patch: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.id === "skadisSnapPeg")!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "peg", x: 0, z: 0, elevation: 0, ...patch } as WorkplaneShape);
}

function renderInspector(shape: WorkplaneShape) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  const calls: Array<{ patch: Partial<WorkplaneShape>; options?: ShapeInspectorUpdateOptions }> = [];
  const onUpdate = vi.fn((patch: Partial<WorkplaneShape>, options?: ShapeInspectorUpdateOptions) => {
    calls.push({ patch, options });
  });
  act(() => root!.render(createElement(ShapeInspector, { shape, snap: 1, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: vi.fn(), onSnapOpenChange: vi.fn() })));
  return { host, onUpdate, calls };
}

function fieldInput(container: HTMLElement, label: string) {
  const row = [...container.querySelectorAll("label")].find((entry) => entry.querySelector("span")?.textContent?.startsWith(label));
  return row!.querySelector<HTMLInputElement | HTMLSelectElement>('input[type="text"], input[type="checkbox"], select')!;
}

function typeAndCommit(input: HTMLInputElement, value: number) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => input.focus());
  act(() => {
    setter.call(input, String(value));
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => input.blur());
}

const bottom = (shape: WorkplaneShape) => worldBoxOfShapes([shape])!.min.y;

describe("Audit gp31-03: Wall-System hook & snapPeg inspector sizing and tilted lowest point", () => {
  it("updates size alongside depth on hook plate, arm and clearance edits", () => {
    const shape = hook({ skadisSnapLock: true, skadisHookStyle: "j", skadisArm: 40, depth: skadisDepthForPlate(4, 0.2, 40, true) });
    const ins = renderInspector(shape);

    typeAndCommit(fieldInput(ins.host, MESSAGES_EN["prop.skadisArm"]) as HTMLInputElement, 60);
    const armPatch = ins.calls[0].patch;
    const armDepth = skadisDepthForPlate(4, 0.2, 60, true);
    expect(armPatch.depth).toBeCloseTo(armDepth, 6);
    expect(armPatch.size).toBeCloseTo(resizedShapeSize(shape.width, armDepth), 6);

    typeAndCommit(fieldInput(ins.host, MESSAGES_EN["prop.skadisClearance"]) as HTMLInputElement, 0.5);
    const clrPatch = ins.calls[1].patch;
    const clrDepth = skadisDepthForPlate(4, 0.5, 40, true);
    expect(clrPatch.depth).toBeCloseTo(clrDepth, 6);
    expect(clrPatch.size).toBeCloseTo(resizedShapeSize(shape.width, clrDepth), 6);

    typeAndCommit(fieldInput(ins.host, MESSAGES_EN["prop.skadisPlate"]) as HTMLInputElement, 8);
    const platePatch = ins.calls[2].patch;
    const plateDepth = skadisDepthForPlate(8, 0.2, 40, true);
    expect(platePatch.depth).toBeCloseTo(plateDepth, 6);
    expect(platePatch.size).toBeCloseTo(resizedShapeSize(shape.width, plateDepth), 6);
  });

  it("does not trigger proportional scaling on fixed-size snapPeg edits and keeps tilted lowest point", () => {
    const peg = snapPeg({ rotationZ: 90 });
    const ins = renderInspector(peg);
    typeAndCommit(fieldInput(ins.host, MESSAGES_EN["prop.skadisArm"]) as HTMLInputElement, 60);
    const call = ins.calls[0];
    // Keep proportions / Shift+Enter must not inflate a fixed-size snapPeg; Alt+Enter (round the middle) still needs the axis.
    expect(keepsProportionsForUpdate(peg, call.options)).toBe(false);
    expect(call.options?.resizeAxis).toBe("depth");

    // Even when patchWithUniformHeightScale runs directly on a tilted clamped snapPeg, builtDraft keeps bottom put.
    for (const rot of [{ rotationZ: 90 }, { rotationX: 45, rotationZ: 30 }]) {
      const tilted = snapPeg(rot);
      const box = snapPegSize({ ...tilted, skadisArm: 60 });
      const raw: Partial<WorkplaneShape> = { skadisArm: 60, ...box, size: resizedShapeSize(box.width, box.depth) };
      const factor = box.depth / shapeDepth(tilted);
      const horizontal = { ...raw, ...scaledHorizontalShapePatch({ ...tilted, ...raw } as WorkplaneShape, (factor * shapeWidth(tilted)) / box.width, 1) };
      const startBottom = selectionWorldYBounds(selectionFrameForShapes([tilted], [tilted.id])!).min;
      const scaled = patchWithUniformHeightScale(tilted, horizontal, factor, startBottom, startBottom);
      const after = canonicalizeShape({ ...tilted, ...scaled } as WorkplaneShape);
      expect(bottom(after), JSON.stringify(rot)).toBeCloseTo(bottom(tilted), 3);
    }
  });

  it("canonicalizes draft in builtDraft when enabling snapLock or switching a tilted hook to snapPeg", () => {
    // Direct builtDraft when enabling skadisSnapLock on a small plain hook.
    const smallHook = hook({ width: 6, height: 14, depth: skadisDepthForPlate(1, 0.2), size: 14, rotationX: 45, rotationZ: 30 });
    const lockDraft = builtDraft(smallHook, { skadisSnapLock: true });
    expect(lockDraft.width).toBeCloseTo(MIN_SKADIS_SNAP_WIDTH, 6);
    expect(lockDraft.height).toBeCloseTo(MIN_SKADIS_SNAP_HEIGHT, 6);
    expect(lockDraft.depth).toBeCloseTo(skadisDepthForPlate(MIN_SKADIS_SNAP_PLATE, 0.2), 6);
    const anchoredLock = patchWithResizeAnchor(smallHook, { skadisSnapLock: true }, undefined, null);
    const locked = canonicalizeShape({ ...smallHook, ...heightPatchKeepingBase(smallHook, anchoredLock) } as WorkplaneShape);
    expect(bottom(locked)).toBeCloseTo(bottom(smallHook), 3);

    // Switching a lying hook carrying custom arm/board settings to snapPeg in ShapeInspector keeps its lowest point.
    const lyingHook = hook({ skadisArm: 60, skadisBoard: 8, rotationX: 90 });
    const ins = renderInspector(lyingHook);
    const select = fieldInput(ins.host, MESSAGES_EN["prop.skadisPart"]) as HTMLSelectElement;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, "snapPeg");
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    const swPatch = ins.calls[0].patch;
    const expectedBox = snapPegSize({ skadisArm: 60, skadisBoard: 8, skadisClearance: 0.2 });
    expect(swPatch.depth).toBeCloseTo(expectedBox.depth, 6);
    const anchored = patchWithResizeAnchor(lyingHook, swPatch, ins.calls[0].options?.resizeAxis, null);
    const switched = canonicalizeShape({ ...lyingHook, ...heightPatchKeepingBase(lyingHook, anchored) } as WorkplaneShape);
    expect(bottom(switched)).toBeCloseTo(bottom(lyingHook), 3);
  });
});
