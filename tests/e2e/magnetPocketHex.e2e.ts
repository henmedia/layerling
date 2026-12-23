// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import { LidPanel } from "@/components/workplane/LidPanel";
import { MagnetPocketPanel } from "@/components/workplane/MagnetPocketPanel";
import { buildGroupedShapeFromSelection, shapeToManifoldSolid } from "@/lib/editorBooleans";
import { readHolePatternFace } from "@/lib/holePatternShapes";
import { groupedWithMagnets, LID_DEFAULTS, lidForShapes, lidForSolid, normalizeLidOptions, type LidOptions } from "@/lib/lidTool";
import { MAGNET_POCKET_DEFAULTS, magnetPocketMeasures, normalizeMagnetPocketSpec, type MagnetPocketSpec } from "@/lib/magnetPocket";
import { magnetInsertSpec, makeMagnetPocketHole, makeMagnetPocketHoles } from "@/lib/magnetPocketGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { ManifoldSolid } from "@/lib/manifoldSplit";
import { measureThreadInsert } from "@/lib/threadInsertGeometry";
import { magnetsGridLeastSize, magnetsMeetGridCells } from "@/lib/shellGridMagnets";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/*
 * Six-sided magnet pockets (Discussion #2963): as wide across the flat sides as the round pocket, so the round magnet
 * goes in just as tight, and with room for glue in the corners. Cut in the kernel, by the Magnet pocket tool and in the
 * corners of a box and its lid.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

let runtime: ManifoldToplevel;
const created: { delete?: () => void }[] = [];
let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeAll(async () => {
  kernel.runtime = manifoldModule().then((loaded) => {
    loaded.setup();
    rememberManifoldRuntime(loaded);
    return loaded;
  });
  runtime = (await kernel.runtime) as ManifoldToplevel;
});

afterEach(() => {
  new Set(created.splice(0)).forEach((value) => value.delete?.());
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

const keep = <T extends { delete?: () => void }>(value: T): T => {
  created.push(value);
  return value;
};
const solidOf = (shape: WorkplaneShape) => shapeToManifoldSolid(runtime, { ...shape, hole: false }, created as ManifoldSolid[])!;
const body = (id: string, extra: Partial<WorkplaneShape>) => ({ id, name: id, kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 30, width: 30, depth: 30, height: 10, rotation: 0, ...extra }) as WorkplaneShape;
const hexArea = (acrossFlats: number) => (Math.sqrt(3) / 2) * acrossFlats ** 2;
/** A magnet standing at (x, z) with its bottom at `bottom`. */
const magnet = (x: number, bottom: number, z: number, diameter: number, height: number) => keep(keep(runtime.Manifold.cylinder(height, diameter / 2, diameter / 2, 96)).transform([1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, x, bottom, z, 1]));

const spec = normalizeMagnetPocketSpec({ shape: "hex", diameter: 6, height: 2, gap: 0.1, well: true });
const measures = magnetPocketMeasures(spec);

function faceOnTop() {
  const geometry = new THREE.BoxGeometry(30, 10, 30).toNonIndexed();
  geometry.translate(0, 5, 0);
  const read = readHolePatternFace(Array.from(geometry.getAttribute("position").array as Float32Array), { x: 4, y: 10, z: -3 }, { x: 0, y: 1, z: 0 });
  if (!read.ok) throw new Error("no face");
  return read.face;
}

describe("the magnet pocket tool with a six-sided pocket", () => {
  it("cuts a hexagon with a round glue well below it, in which the magnet sits clear of the part", async () => {
    const holes = makeMagnetPocketHoles(faceOnTop(), spec);
    expect(holes.map((hole) => [hole.kind, hole.hole])).toEqual([["polygon", true], ["cylinder", true]]);
    expect(holes[0].sides).toBe(6);
    const result = await buildGroupedShapeFromSelection([body("block", {}), ...holes], 500_000);
    const cut = solidOf(result.group!);
    const removed = 30 * 30 * 10 - cut.volume();
    expect(removed).toBeCloseTo(hexArea(measures.pocketDiameter) * measures.pocketDepth + Math.PI * (measures.wellDiameter / 2) ** 2 * measures.wellDepth, 0);
    // More room than the round pocket has, all of it for glue.
    expect(removed).toBeGreaterThan(Math.PI * (measures.pocketDiameter / 2) ** 2 * measures.pocketDepth + Math.PI * (measures.wellDiameter / 2) ** 2 * measures.wellDepth + 5);
    expect(keep(cut.intersect(magnet(4, 10 - measures.pocketDepth + 0.01, -3, 6, 2))).volume()).toBeLessThan(1e-3);
    // The flat sides hold it: a magnet a little wider than the pocket does not go in.
    expect(keep(cut.intersect(magnet(4, 10 - measures.pocketDepth + 0.01, -3, 6.5, 2))).volume()).toBeGreaterThan(0.1);
  });

  it("is one hole without a glue well, and a round pocket stays the one shape it was", () => {
    expect(makeMagnetPocketHoles(faceOnTop(), { ...spec, well: false }).map((hole) => hole.kind)).toEqual(["polygon"]);
    const round = makeMagnetPocketHoles(faceOnTop(), { ...spec, shape: "round" });
    expect(round.map(({ id: _id, ...hole }) => hole)).toEqual([makeMagnetPocketHole(faceOnTop(), { ...spec, shape: "round" })].map(({ id: _id, ...hole }) => hole));
  });

  it("wants the wall beside its corners", () => {
    const face = faceOnTop();
    // From the spot the nearest edge of the block is 11 mm away: 1 mm of wall beside a round pocket of 19.6 mm, not beside
    // the corners of a six-sided one.
    const wide = { ...spec, diameter: 19.6, gap: 0 };
    expect(measureThreadInsert(face, magnetInsertSpec({ ...wide, shape: "round" })).wallShort).toBe(false);
    expect(measureThreadInsert(face, magnetInsertSpec(wide)).wallShort).toBe(true);
  });
});

describe("a lid with six-sided magnet pockets", () => {
  const openBox = (rotation: number) => [
    body("outer", { rotation, size: 60, width: 60, depth: 40, height: 30 }),
    body("inner", { rotation, size: 60, width: 56, depth: 36, height: 30, elevation: 2, hole: true }),
  ];
  const options = (shape: "round" | "hex", extra: Partial<LidOptions> = {}) => normalizeLidOptions({ type: "plug", thickness: 2.8, magnets: true, magnetShape: shape, ...extra });

  it("cuts them into the box and its lid, turned with the box, with a wall round the corners", async () => {
    for (const rotation of [0, 30]) {
      const targets = openBox(rotation);
      const result = await lidForShapes(targets, options("hex"));
      if (!result.lid) throw new Error(result.error);
      const { pockets, posts } = result.magnets!;
      expect(pockets.map((pocket) => pocket.kind)).toEqual(["polygon", "polygon", "polygon", "polygon"]);
      const walls = keep(solidOf(targets[0]).subtract(solidOf(targets[1])));
      const held = keep(runtime.Manifold.union([walls, ...posts.map(solidOf)]));
      for (const pocket of pockets) {
        expect(pocket.width).toBeCloseTo(6.2, 6);
        expect(((((pocket.rotation - rotation) % 60) + 60) % 60)).toBeCloseTo(0, 6);
        // The wall stands beside the corners too: the prism grown by 1 mm each way still lies in the box and its posts.
        const around = solidOf({ ...pocket, width: pocket.width + 2, depth: pocket.depth + 2 / Math.cos(Math.PI / 6), height: pocket.height - 1.01 });
        expect(keep(held.intersect(around)).volume()).toBeCloseTo(around.volume(), 0);
      }
      const grouped = await groupedWithMagnets(targets, result.magnets!, (shapes) => buildGroupedShapeFromSelection(shapes, 250_000));
      const cut = solidOf(grouped.group!);
      const drill = keep(runtime.Manifold.union(pockets.map(solidOf)));
      expect(keep(held.intersect(drill)).volume()).toBeCloseTo(4 * hexArea(6.2) * 2.2, 1);
      expect(keep(cut.intersect(drill)).volume()).toBeLessThan(1e-3);
      for (const pocket of pockets) expect(keep(cut.intersect(magnet(pocket.x, 30 - 2.2 + 0.01, pocket.z, 6, 2))).volume()).toBeLessThan(1e-3);
    }
  });

  it("says a size for a Gridfinity floor at which its corners stay clear of the cells", async () => {
    const at = async (size: number) => {
      const targets = [
        body("outer", { size, width: size, depth: size, height: 30 }),
        body("inner", { size: size - 4, width: size - 4, depth: size - 4, height: 30, elevation: 2, hole: true }),
      ];
      const result = await lidForShapes(targets, options("hex"));
      if (!result.magnets) throw new Error(result.error);
      const shape = { ...targets[0], edgeTreatmentHistory: [{ feature: { kind: "shell", amount: 2, shellGrid: { cells: 999 } } }] } as unknown as WorkplaneShape;
      return { magnets: result.magnets, shape, meets: magnetsMeetGridCells(shape, result.magnets, size, size), pocketsOnly: magnetsMeetGridCells(shape, { ...result.magnets, posts: [] }, size, size) };
    };
    const small = await at(50);
    expect([small.meets, small.pocketsOnly]).toEqual([true, true]);
    const least = magnetsGridLeastSize(small.shape, small.magnets, 50, 50)!;
    const enough = await at(least.width);
    expect([enough.meets, enough.pocketsOnly]).toEqual([false, false]);
    const tight = await at(least.width - 0.4);
    expect([tight.meets, tight.pocketsOnly]).toEqual([true, true]);
  });

  it("cuts the lid's plate as deep and as wide as the box", () => {
    const outer = keep(runtime.Manifold.cube([60, 30, 40], true));
    const inner = keep(keep(runtime.Manifold.cube([56, 30, 36], true)).translate([0, 2, 0]));
    const box = keep(outer.subtract(inner));
    const lidVolume = (given: LidOptions) => {
      const result = lidForSolid(runtime, box, given);
      if ("error" in result) throw new Error(result.error.code);
      keep(result.lid);
      if (result.magnets?.posts) keep(result.magnets.posts);
      return result.lid.volume();
    };
    // A flat lid has no lip to go round the posts, so all that differs is the pockets.
    const plain = lidVolume(options("hex", { type: "flat", magnets: false }));
    expect(plain - lidVolume(options("hex", { type: "flat" }))).toBeCloseTo(4 * hexArea(6.2) * 2.2, 1);
    expect(plain - lidVolume(options("round", { type: "flat" }))).toBeLessThan(4 * Math.PI * 3.1 ** 2 * 2.2 + 0.01);
  });

  it("leaves the holes for screws in the corners round", async () => {
    const result = await lidForShapes(openBox(0), options("hex", { magnets: false, cornerScrews: true, thickness: 4 }));
    expect(result.error).toBeUndefined();
    expect(result.magnets!.pockets.every((pocket) => pocket.kind === "cylinder")).toBe(true);
  });
});

describe("the choice in the windows", () => {
  const show = (element: ReturnType<typeof createElement>) => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root!.render(element));
    return [...container.querySelectorAll<HTMLButtonElement>('[role="radiogroup"][aria-label="Pocket shape"] [role="radio"]')];
  };

  it("is in the Magnet pocket window, round to begin with", () => {
    const given: MagnetPocketSpec[] = [];
    const nothing = () => {};
    const [round, hex] = show(createElement(MagnetPocketPanel, {
      targetName: "Box", spec: MAGNET_POCKET_DEFAULTS, both: true, partner: { state: "none" }, partnerResult: null, result: null, ready: false, busy: false, made: 0,
      coordinates: null, corner: "bottomLeft", allCorners: false, cornersProblem: null, centerAvailable: false, onSpec: (value: MagnetPocketSpec) => given.push(value),
      onBoth: nothing, onCoordinates: nothing, onCorner: nothing, onAllCorners: nothing, onCenter: nothing, onRepick: nothing, onApply: nothing, onCancel: nothing,
    } as Parameters<typeof MagnetPocketPanel>[0]));
    expect([round.getAttribute("aria-checked"), hex.getAttribute("aria-checked")]).toEqual(["true", "false"]);
    act(() => hex.click());
    expect(given).toEqual([{ ...MAGNET_POCKET_DEFAULTS, shape: "hex" }]);
  });

  it("is in the lid's window once magnets are on", () => {
    const changes: Partial<LidOptions>[] = [];
    const panel = (magnets: boolean) => createElement(LidPanel, {
      targetName: "Box", settings: { ...LID_DEFAULTS, magnets }, workspace: DEFAULT_WORKPLANE_WORKSPACE, busy: false, error: null,
      onChange: (patch: Partial<LidOptions>) => changes.push(patch), onApply: () => {}, onCancel: () => {},
    } as Parameters<typeof LidPanel>[0]);
    expect(show(panel(false))).toHaveLength(0);
    act(() => root?.unmount());
    const [, hex] = show(panel(true));
    act(() => hex.click());
    expect(changes).toEqual([{ magnetShape: "hex" }]);
  });
});
