import { pathToFileURL } from "node:url";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { buildGroupedShapeFromSelection, splitBoreTube } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { makeShapeFromAsset, skadisTClipSeatAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { cutsAsHoleInGroup } from "@/lib/workplaneShapes";
import { DEFAULT_T_CLIP_SEAT_WALL, normalizeTClipSeatWall, T_CLIP_SEAT_DIAMETER, T_CLIP_SEAT_THICKNESS } from "@/lib/skadisGeometry";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #2482: a T-Clip seat cuts its own round hole through the part it is grouped with, as a tube's bore does
 * with "Bore cuts as a hole when grouped". Before, the hole had to be cut and grouped first, and the seat grouped in
 * a second step.
 */

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  // The seat is drawn by the kernel; without it, it would be its plain box.
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function box(id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#ff0000", x: 0, z: 0, elevation: 0, size: 60, width: 60, depth: 10, height: 60, rotation: 0, locked: false, hidden: false, ...extra } as unknown as WorkplaneShape;
}

/** A seat standing as it hangs, its back at z = -5 (the wall's back), its middle 30 mm up. */
function seat(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const radius = T_CLIP_SEAT_DIAMETER / 2;
  return box("seat", {
    kind: "skadis",
    skadisPart: "tClipSeat",
    width: T_CLIP_SEAT_DIAMETER,
    height: T_CLIP_SEAT_DIAMETER,
    depth: T_CLIP_SEAT_THICKNESS,
    size: T_CLIP_SEAT_DIAMETER,
    z: -5 + T_CLIP_SEAT_THICKNESS / 2,
    elevation: 30 - radius,
    ...extra,
  } as Partial<WorkplaneShape>);
}

function volume(shape: WorkplaneShape | null | undefined) {
  if (!shape) return Number.NaN;
  const mesh = meshForShape(shape);
  let total = 0;
  for (const [ia, ib, ic] of mesh.faces) {
    const [a, b, c] = [mesh.vertices[ia], mesh.vertices[ib], mesh.vertices[ic]];
    total += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return Math.abs(total);
}

async function group(parts: WorkplaneShape[]) {
  const built = (await buildGroupedShapeFromSelection(parts, 1_000_000)).group;
  if (!built) throw new Error("no group");
  return built;
}

/** The round hole's cross-section as the seat draws it, a polygon of 128 sides. */
const HOLE_AREA = 64 * (T_CLIP_SEAT_DIAMETER / 2) ** 2 * Math.sin((2 * Math.PI) / 128);

describe("a T-Clip seat that cuts its own hole (Discussion #2482)", () => {
  it("cuts the round hole through the wall and keeps its slot and cone open", async () => {
    const seatVolume = volume(seat());
    const cut = await group([box("wall"), seat({ tubeBoreHole: true })]);
    // The wall less a hole through all its 10 mm, and the seat set in at its back: as if the hole had been cut first.
    // Filled, the slot and cone would add about 1000 mm³; the kernel's rounding stays within a few.
    expect(Math.abs(volume(cut) - (60 * 60 * 10 - HOLE_AREA * 10 + seatVolume))).toBeLessThan(15);
  });

  it("gives the same body as cutting the hole first and grouping the seat after", async () => {
    const hole = box("hole", { kind: "cylinder", hole: true, width: T_CLIP_SEAT_DIAMETER, depth: T_CLIP_SEAT_DIAMETER, size: T_CLIP_SEAT_DIAMETER, height: 10, sides: 128, rotationX: 90, z: 0, elevation: 30 - 5 } as Partial<WorkplaneShape>);
    const byHand = await group([await group([box("wall"), hole]), seat()]);
    const byItself = await group([box("wall"), seat({ tubeBoreHole: true })]);
    expect(Math.abs(volume(byItself) - volume(byHand))).toBeLessThan(15);
  });

  it("reaches only as deep as the wall it is given", async () => {
    const seatVolume = volume(seat());
    // A 16 mm wall, the seat told 10: the hole stops 6 mm before the front, less the 0.2 mm it reaches past a front
    // so as not to end in the front face itself.
    const cut = await group([box("wall", { depth: 16, z: 3 }), seat({ tubeBoreHole: true })]);
    expect(Math.abs(volume(cut) - (60 * 60 * 16 - HOLE_AREA * (DEFAULT_T_CLIP_SEAT_WALL + 0.2) + seatVolume))).toBeLessThan(15);
    const through = await group([box("wall", { depth: 16, z: 3 }), seat({ tubeBoreHole: true, tClipSeatWall: 16 })]);
    expect(Math.abs(volume(through) - (60 * 60 * 16 - HOLE_AREA * 16 + seatVolume))).toBeLessThan(15);
  });

  it("cuts through a wall as thin as the seat, and turned with the seat", async () => {
    const seatVolume = volume(seat());
    // A wall only as thick as the seat: the hole is the seat's own slot and cone.
    const thin = await group([box("wall", { depth: T_CLIP_SEAT_THICKNESS, z: -5 + T_CLIP_SEAT_THICKNESS / 2 }), seat({ tubeBoreHole: true, tClipSeatWall: T_CLIP_SEAT_THICKNESS })]);
    expect(Math.abs(volume(thin) - (60 * 60 * T_CLIP_SEAT_THICKNESS - HOLE_AREA * T_CLIP_SEAT_THICKNESS + seatVolume))).toBeLessThan(15);
    // Both turned a quarter about the vertical: the hole follows the seat through the wall, now along x.
    const turned = await group([box("wall", { rotation: 90 }), seat({ tubeBoreHole: true, rotation: 90, x: -5 + T_CLIP_SEAT_THICKNESS / 2, z: 0 })]);
    expect(Math.abs(volume(turned) - (60 * 60 * 10 - HOLE_AREA * 10 + seatVolume))).toBeLessThan(15);
  });

  it("cuts nothing without the switch", async () => {
    const seatVolume = volume(seat());
    const plain = await group([box("wall"), seat()]);
    // Two solids and no hole: the group keeps both as they are, the wall whole.
    expect(volume(plain)).toBeCloseTo(60 * 60 * 10 + seatVolume, 0);
  });

  it("is a solid and a hole in its group, and only the seat is", () => {
    expect(cutsAsHoleInGroup(seat({ tubeBoreHole: true }))).toBe(true);
    expect(cutsAsHoleInGroup(seat())).toBe(false);
    expect(cutsAsHoleInGroup(seat({ tubeBoreHole: true, skadisPart: "tClip" }))).toBe(false);
    const split = splitBoreTube(seat({ tubeBoreHole: true, tClipSeatWall: 12 }));
    expect(split).toHaveLength(2);
    expect(split[0].tubeBoreHole).toBeUndefined();
    expect(split[1].hole).toBe(true);
    expect(split[1].tClipSeatCut).toBe(12);
    expect(splitBoreTube(seat({ tubeBoreHole: true, skadisPart: "railPeg" }))).toHaveLength(1);
  });

  it("holds the wall to at least the seat and at most 200 mm, also from the AI bridge", () => {
    expect(normalizeTClipSeatWall(undefined)).toBe(DEFAULT_T_CLIP_SEAT_WALL);
    expect(normalizeTClipSeatWall(2)).toBe(T_CLIP_SEAT_THICKNESS);
    expect(normalizeTClipSeatWall(500)).toBe(200);
    const settings = normalizeShapeCustomizations({ skadis: { tubeBoreHole: true, tClipSeatWall: 1 } }).skadis;
    expect(settings?.tubeBoreHole).toBe(true);
    expect(settings?.tClipSeatWall).toBe(T_CLIP_SEAT_THICKNESS);
  });
});

describe("review of #2702: the seat's hole setting survives the library and saved defaults", () => {
  it("makes a seat from the library with its hole switch and wall", () => {
    const seat = makeShapeFromAsset(skadisTClipSeatAsset, { x: 0, z: 0 }, { tubeBoreHole: true, tClipSeatWall: 15 });
    expect(seat.tubeBoreHole).toBe(true);
    expect(seat.tClipSeatWall).toBe(15);
  });

  it("keeps the wall of the seat as a saved default", () => {
    const seat = makeShapeFromAsset(skadisTClipSeatAsset, { x: 0, z: 0 }, { tubeBoreHole: true, tClipSeatWall: 15 });
    const saved = shapeDefaultsFromShape(seat);
    expect(saved?.tClipSeatWall).toBe(15);
    expect(saved?.tubeBoreHole).toBe(true);
  });
});

