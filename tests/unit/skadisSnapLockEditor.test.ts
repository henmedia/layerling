// @vitest-environment jsdom
import manifoldModule from "manifold-3d";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import { patchWithResizeAnchor, resizeAnchorPointForFrame, resizeShapeFromFrameHandle, resizeSignsForHandle, type TransformDragState } from "@/components/workplane/viewportResize";
import { createShapeObject, selectionFrameForShapes, shapeGeometrySignature, tapeShapeTopologyKey } from "@/components/workplane/viewportShapeObjects";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { mcpSkadisSnapLockPatch } from "@/lib/mcpShapeSettings";
import { MESSAGES_EN } from "@/lib/messages.en";
import { heightPatchKeepingBase } from "@/lib/rotationPivot";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { MIN_SKADIS_SNAP_HEIGHT, MIN_SKADIS_SNAP_PLATE, MIN_SKADIS_SNAP_WIDTH, skadisDepthForHolder, skadisDepthForPlate, skadisHolderDepth } from "@/lib/skadisGeometry";
import { worldBoxOfShapes } from "@/lib/scaleByPercent";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape, resizedShapeSize, shapeDepth, shapeWidth, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// The Nordic Hook's snap lock (Discussion #2921) in the editor: its switch, the size handles, the drawing and MCP.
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

function inspector(shape: WorkplaneShape) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  const onUpdate = vi.fn();
  act(() => root!.render(createElement(ShapeInspector, { shape, snap: 1, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: vi.fn(), onSnapOpenChange: vi.fn() })));
  return { host, onUpdate };
}

/** The switch or list whose label starts with this text. */
function field(container: HTMLElement, label: string) {
  const row = [...container.querySelectorAll("label")].find((entry) => entry.querySelector("span")?.textContent?.startsWith(label));
  return row!.querySelector<HTMLElement>("input, select")!;
}

function drag(shape: WorkplaneShape, handleKey: string) {
  const frame = selectionFrameForShapes([shape], [shape.id])!;
  const signs = resizeSignsForHandle(handleKey);
  const start = frame.center.clone().add(new THREE.Vector3((signs.x * frame.width) / 2, 0, (signs.z * frame.depth) / 2));
  const transform = {
    startShape: shape,
    items: [{ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: new THREE.Quaternion() }],
    selectionFrame: frame,
    scaleStartPoint: start,
    scaleSigns: signs,
    scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
  } as unknown as TransformDragState;
  return { transform, start };
}

function pull(shape: WorkplaneShape, handleKey: string, by: [number, number, number]) {
  const { transform, start } = drag(shape, handleKey);
  return canonicalizeShape({ ...shape, ...resizeShapeFromFrameHandle(transform, start.clone().add(new THREE.Vector3(...by)), handleKey, false, false, 0, 1000) } as WorkplaneShape);
}

describe("the Nordic Hook's snap lock in the editor (Discussion #2921)", () => {
  it("a size handle stops at the least size and leaves the other side where it is", () => {
    for (const skadisSnapLock of [true, undefined]) {
      const shape = hook({ skadisSnapLock });
      const left = shape.x - shapeWidth(shape) / 2;
      const back = shape.z - shapeDepth(shape) / 2;
      const front = shape.z + shapeDepth(shape) / 2;
      const narrow = pull(shape, "right", [-24, 0, 0]);
      expect(narrow.x - shapeWidth(narrow) / 2).toBeCloseTo(left, 6);
      expect(shapeWidth(narrow)).toBeCloseTo(skadisSnapLock ? MIN_SKADIS_SNAP_WIDTH : 6, 6);
      expect(pull(shape, "left", [24, 0, 0]).x + shapeWidth(narrow) / 2).toBeCloseTo(-left, 6);
      const near = pull(shape, "near", [0, 0, -7]);
      expect(near.z - shapeDepth(near) / 2).toBeCloseTo(back, 6);
      const far = pull(shape, "far", [0, 0, 7]);
      expect(far.z + shapeDepth(far) / 2).toBeCloseTo(front, 6);
      if (skadisSnapLock) expect(shapeDepth(near)).toBeCloseTo(shapeDepth(shape), 6);
      else expect(shapeDepth(near)).toBeLessThan(shapeDepth(shape) - 1);
      // Larger is as free as ever.
      const wide = pull(shape, "right", [20, 0, 0]);
      expect(shapeWidth(wide)).toBeCloseTo(shapeWidth(shape) + 20, 6);
      expect(wide.x - shapeWidth(wide) / 2).toBeCloseTo(left, 6);
    }
  });

  it("the drawing, the tape and the comparison tell a hook with the lock from one without", async () => {
    // The plain hook has no lock to remake once the kernel is there; a rounded one waits for it with and without.
    for (const base of [hook(), hook({ skadisRound: 1 })]) {
      const locked = { ...base, skadisSnapLock: true };
      expect(shapeGeometrySignature(locked)).not.toBe(shapeGeometrySignature(base));
      expect(tapeShapeTopologyKey(locked)).not.toBe(tapeShapeTopologyKey(base));
      expect(workplaneShapesEqual(locked, base)).toBe(false);
      expect(workplaneShapesEqual(locked, { ...locked })).toBe(true);
    }
    const shape = hook({ skadisSnapLock: true });
    const before = [shapeGeometrySignature(shape), tapeShapeTopologyKey(shape)];
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    // The kernel came: the hook made without it is made anew, and the drawn body has the tongue.
    expect(shapeGeometrySignature(shape)).not.toBe(before[0]);
    expect(tapeShapeTopologyKey(shape)).not.toBe(before[1]);
    const corners = (drawn: WorkplaneShape) => {
      let count = 0;
      createShapeObject(drawn, false).traverse((child) => {
        if (child instanceof THREE.Mesh) count = Math.max(count, child.geometry.getAttribute("position").count);
      });
      return count;
    };
    expect(corners(shape)).toBeGreaterThan(corners(hook()) * 1.2);
  });

  it("the switch grows a plate that is too small, and switched off it keeps its size", () => {
    const plate = 1;
    const small = hook({ width: 6, height: 14, depth: skadisDepthForPlate(plate, 0.2), size: 14 });
    const on = inspector(small);
    act(() => field(on.host, MESSAGES_EN["prop.skadisSnapLock"]).click());
    const depth = skadisDepthForPlate(MIN_SKADIS_SNAP_PLATE, 0.2);
    expect(on.onUpdate).toHaveBeenCalledTimes(1);
    expect(on.onUpdate.mock.calls[0][0]).toStrictEqual({ skadisSnapLock: true, width: MIN_SKADIS_SNAP_WIDTH, height: MIN_SKADIS_SNAP_HEIGHT, depth, size: resizedShapeSize(MIN_SKADIS_SNAP_WIDTH, depth) });
    act(() => root!.unmount());
    host!.remove();
    const off = inspector(hook({ skadisSnapLock: true }));
    act(() => field(off.host, MESSAGES_EN["prop.skadisSnapLock"]).click());
    expect(off.onUpdate.mock.calls[0][0]).toStrictEqual({ skadisSnapLock: undefined });
  });

  it("the box and the cup keep the lock, a part without hooks does not", () => {
    for (const [part, kept] of [["bin", true], ["cup", true], ["board", undefined]] as const) {
      const { host: container, onUpdate } = inspector(hook({ skadisSnapLock: true }));
      const select = field(container, MESSAGES_EN["prop.skadisPart"]);
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, part);
        select.dispatchEvent(new Event("change", { bubbles: true }));
      });
      expect(onUpdate.mock.calls[0][0]).toMatchObject({ skadisPart: part });
      expect("skadisSnapLock" in onUpdate.mock.calls[0][0]).toBe(true);
      expect(onUpdate.mock.calls[0][0].skadisSnapLock).toBe(kept);
      act(() => root!.unmount());
      host!.remove();
    }
  });

  it("the box's switch grows only a box too small for the tongue, and a handle stops at that size", () => {
    const depth = skadisDepthForHolder(50, 0.2);
    const box = (patch: Partial<WorkplaneShape>) => hook({ skadisPart: "bin", skadisWall: 2, skadisFloor: 2, depth, ...patch });
    const small = inspector(box({ width: 8, height: 15 }));
    act(() => field(small.host, MESSAGES_EN["prop.skadisSnapLock"]).click());
    expect(small.onUpdate.mock.calls[0][0]).toStrictEqual({ skadisSnapLock: true, width: MIN_SKADIS_SNAP_WIDTH, height: MIN_SKADIS_SNAP_HEIGHT, depth, size: resizedShapeSize(MIN_SKADIS_SNAP_WIDTH, depth) });
    act(() => root!.unmount());
    host!.remove();
    const usual = inspector(box({ width: 60, height: 50 }));
    act(() => field(usual.host, MESSAGES_EN["prop.skadisSnapLock"]).click());
    expect(usual.onUpdate.mock.calls[0][0]).toMatchObject({ skadisSnapLock: true, width: 60, height: 50, depth });
    const locked = box({ width: 60, height: 50, skadisSnapLock: true });
    const narrow = pull(locked, "right", [-58, 0, 0]);
    expect(shapeWidth(narrow)).toBeCloseTo(MIN_SKADIS_SNAP_WIDTH, 6);
    expect(narrow.x - shapeWidth(narrow) / 2).toBeCloseTo(-30, 6);
  });

  it("a shallow box with a label holder grows with the switch, and a handle stops at that depth", () => {
    const box = (patch: Partial<WorkplaneShape>) => hook({ skadisPart: "bin", skadisWall: 1, skadisFloor: 2, width: 60, height: 40, depth: skadisDepthForHolder(5, 0.2), skadisLabel: true, ...patch });
    const least = skadisDepthForHolder(6.6, 0.2);
    const { host: container, onUpdate } = inspector(box({}));
    act(() => field(container, MESSAGES_EN["prop.skadisSnapLock"]).click());
    expect(onUpdate.mock.calls[0][0].depth).toBeCloseTo(least, 9);
    const deep = box({ depth: skadisDepthForHolder(40, 0.2), skadisSnapLock: true });
    for (const [side, by, sign] of [["near", -40, 1], ["far", 40, -1]] as const) {
      const near = pull(deep, side, [0, 0, by]);
      expect(shapeDepth(near), side).toBeCloseTo(least, 6);
      // The side that is not pulled stays where it was.
      expect(near.z - (sign * shapeDepth(near)) / 2, side).toBeCloseTo((-sign * shapeDepth(deep)) / 2, 6);
    }
  });

  it("the depth field of a shallow locked box or cup shows and takes its real depth", () => {
    const slider = (container: HTMLElement, label: string) => [...container.querySelectorAll<HTMLElement>("*")].filter((entry) => entry.textContent?.startsWith(label) && entry.querySelector("input[type=range]")).at(-1)!.querySelector<HTMLInputElement>("input[type=range]")!;
    for (const [skadisPart, label, holder, extra, least] of [
      ["bin", "prop.skadisBinDepth", 6, {}, 5],
      ["bin", "prop.skadisBinDepth", 7, { skadisLabel: true }, 6.6],
      ["bin", "prop.skadisBinDepth", 9, { skadisLabel: true, skadisLabelThickness: 3 }, 8.6],
      ["bin", "prop.skadisBinDepth", 6, { skadisWall: 8 }, 5],
      ["cup", "prop.skadisCupDepth", 6, {}, 5],
    ] as const) {
      const shape = hook({ skadisPart, skadisWall: 1, skadisFloor: 2, width: 60, height: 40, depth: skadisDepthForHolder(holder, 0.2), skadisSnapLock: true, ...extra });
      const { host: container, onUpdate } = inspector(shape);
      const input = slider(container, MESSAGES_EN[label]);
      expect(Number(input.min), `${skadisPart} ${least}`).toBeCloseTo(least, 6);
      expect(Number(input.value), `${skadisPart} ${holder}`).toBeCloseTo(holder, 1);
      const set = (value: number) => act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, String(value));
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
      });
      set(holder + 1);
      const sent = onUpdate.mock.calls.at(-1)![0].depth as number;
      expect(skadisHolderDepth(sent, 0.2)).toBeGreaterThan(holder + 0.4);
      expect(skadisHolderDepth(sent, 0.2)).toBeLessThan(10.5);
      expect(shapeDepth(canonicalizeShape({ ...shape, depth: sent }))).toBeCloseTo(sent, 9);
      act(() => root!.unmount());
      host!.remove();
    }
    // Without the lock the field is as it was: the room for the walls.
    const plain = inspector(hook({ skadisPart: "bin", skadisWall: 4, width: 60, height: 40, depth: skadisDepthForHolder(20, 0.2) }));
    expect(Number(slider(plain.host, MESSAGES_EN["prop.skadisBinDepth"]).min)).toBe(9);
  });

  it("a lying box or hook that the lock or a label holder makes deeper in the panel keeps its lowest point", () => {
    // The panel's way: WorkplaneViewport's patchFromInspector places the patch, the editor then builds the shape from it.
    const fromPanel = (shape: WorkplaneShape, patch: Partial<WorkplaneShape>) =>
      canonicalizeShape({ ...shape, ...heightPatchKeepingBase(shape, patchWithResizeAnchor(shape, patch, undefined, null)) } as WorkplaneShape);
    const bottom = (shape: WorkplaneShape) => worldBoxOfShapes([shape])!.min.y;
    const least = skadisDepthForHolder(6.6, 0.2);
    for (const turned of [{ rotationX: 90 }, { rotationX: -90 }, { rotationX: 60, rotationZ: 20 }]) {
      const box = hook({ skadisPart: "bin", skadisWall: 1, skadisFloor: 2, width: 60, height: 40, depth: skadisDepthForHolder(5, 0.2), ...turned });
      const locked = { ...box, skadisSnapLock: true } as WorkplaneShape;
      const label = { skadisLabel: true } as Partial<WorkplaneShape>;
      const withLabel = fromPanel(locked, label);
      expect(shapeDepth(withLabel)).toBeCloseTo(least, 9);
      expect(bottom(withLabel)).toBeCloseTo(bottom(locked), 5);
      const thick = fromPanel(withLabel, { skadisLabelThickness: 3 });
      expect(shapeDepth(thick)).toBeCloseTo(skadisDepthForHolder(8.6, 0.2), 9);
      expect(bottom(thick)).toBeCloseTo(bottom(locked), 5);
      // The switches send the sizes along.
      const { host: container, onUpdate } = inspector({ ...box, ...label } as WorkplaneShape);
      act(() => field(container, MESSAGES_EN["prop.skadisSnapLock"]).click());
      const switched = fromPanel({ ...box, ...label } as WorkplaneShape, onUpdate.mock.calls[0][0]);
      expect(shapeDepth(switched)).toBeCloseTo(least, 9);
      expect(bottom(switched)).toBeCloseTo(bottom(box), 5);
      act(() => root!.unmount());
      host!.remove();
      const thin = hook({ height: 14, depth: skadisDepthForPlate(1, 0.2), ...turned });
      const plate = inspector(thin);
      act(() => field(plate.host, MESSAGES_EN["prop.skadisSnapLock"]).click());
      expect(bottom(fromPanel(thin, plate.onUpdate.mock.calls[0][0]))).toBeCloseTo(bottom(thin), 5);
      act(() => root!.unmount());
      host!.remove();
    }
  });

  it("over MCP the lock takes the size it needs along, and a lying hook keeps its lowest point", () => {
    const least = { width: MIN_SKADIS_SNAP_WIDTH, height: MIN_SKADIS_SNAP_HEIGHT, depth: skadisDepthForPlate(MIN_SKADIS_SNAP_PLATE, 0.2) };
    const small = hook({ width: 6, height: 14, depth: skadisDepthForPlate(1, 0.2), size: 14 });
    expect(mcpSkadisSnapLockPatch(small, { skadisSnapLock: true })).toStrictEqual({ ...least, size: resizedShapeSize(least.width, least.depth) });
    // Nothing without the lock, for a hook large enough, or for another part.
    expect(mcpSkadisSnapLockPatch(small, { height: 20 })).toStrictEqual({});
    expect(mcpSkadisSnapLockPatch(hook(), { skadisSnapLock: true })).toStrictEqual({});
    expect(mcpSkadisSnapLockPatch(hook({ skadisSnapLock: true }), { skadisSnapLock: undefined, height: 14 })).toStrictEqual({});
    const lying = hook({ height: 14, rotationX: 90 });
    const bottom = (shape: WorkplaneShape) => worldBoxOfShapes([shape])!.min.y;
    const patch: Partial<WorkplaneShape> = { skadisSnapLock: true };
    Object.assign(patch, mcpSkadisSnapLockPatch(lying, patch));
    const locked = canonicalizeShape({ ...lying, ...heightPatchKeepingBase(lying, patch) } as WorkplaneShape);
    expect(locked.height).toBe(MIN_SKADIS_SNAP_HEIGHT);
    expect(bottom(locked)).toBeCloseTo(bottom(lying), 6);
  });
});

describe("a snap peg changed over MCP", () => {
  it("brings its new box into the patch, so a turned peg keeps its lowest point (#2955)", () => {
    const peg = { kind: "skadis", skadisPart: "snapPeg", width: 29, depth: 52.7, height: 4.6, skadisClearance: 0.2 } as unknown as Parameters<typeof mcpSkadisSnapLockPatch>[0];
    const patch = mcpSkadisSnapLockPatch(peg, { skadisClearance: 1 });
    expect(patch.height).toBeCloseTo(3, 6);
    expect(patch.width).toBeGreaterThan(0);
    expect(mcpSkadisSnapLockPatch(peg, { color: "#ff0000" })).toStrictEqual({});
  });
});
