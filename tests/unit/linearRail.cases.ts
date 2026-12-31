import { existsSync } from "node:fs";
import { describe, expect, vi } from "vitest";
import { itOfPart } from "./partOfTests";
import { besideLinearParts, carriagePutOn, carriageTakenOff, carriagesOn, linearCarriageOf, linearCarriageShape, linearRailOf, linearRailShape, linearSlideRange, nearestFreeCarriage, nearestRailFor, newCarriageOn, railUnder, withLinearRailsFollowing } from "@/lib/editorLinearRail";
import { DEFAULT_LINEAR_CARRIAGE, LINEAR_RAILS, linearSolidsExtent, MAX_LINEAR_SLOT_GAP, MIN_LINEAR_SLOT_GAP, normalizeLinearCarriageSettings, linearCarriageSolids, linearRailHoles, linearRailSolids, type LinearSolid } from "@/lib/linearRails";
import { meshAabb, meshForShape } from "@/lib/editorMeshCore";
import { shapeFromCadMesh } from "@/lib/editorSketchCad";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { edgeTreatmentAppliedFrame, restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { withTurnOf } from "@/lib/keptTurn";
import { withPartsFollowing, withPartsFollowingOne } from "@/lib/followingParts";
import { mcpSceneSummary } from "@/lib/editorMcpSummary";
import { groupMarksOf, partsUntouched } from "@/lib/groupMarks";
import { ungroupedParts } from "@/lib/ungroupAllLevels";
import { linearRailAsset, stepperMotorAsset } from "@/lib/shapeCatalog";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibrarySections";
import { canonicalizeShape, cloneWorkplaneShapesWithFreshIds, hasFixedSize, withHoleMode } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// Many bodies are made here: on a busy computer a test needs more than the usual five seconds.
vi.setConfig({ testTimeout: 30_000 });
const it = itOfPart([1, 41, 49, 57]);

const at = (shape: WorkplaneShape, patch: Partial<WorkplaneShape>) => canonicalizeShape({ ...shape, ...patch });
const place = (carriage: WorkplaneShape | undefined) => linearCarriageOf(carriage)?.rail?.at;
const step = (before: WorkplaneShape[], change: (shape: WorkplaneShape) => Partial<WorkplaneShape> | null) =>
  withLinearRailsFollowing(before, before.map((shape) => { const patch = change(shape); return patch ? at(shape, patch) : shape; }));
const size = (shape: WorkplaneShape) => { const box = meshAabb(shape); return [box.maxX - box.minX, box.maxY - box.minY, box.maxZ - box.minZ]; };
const close = (got: number[], wanted: number[]) => got.forEach((value, index) => expect(value).toBeCloseTo(wanted[index], 3));

// HIWIN's table for the MGN type: L max (with the screw heads), H-H1 (what the carriage's own body measures), W; HR, WR.
describe("linear rail and carriage sizes", () => {
  it.each([["mgn9", "c", 29.9, 8, 20], ["mgn9", "h", 40.9, 8, 20], ["mgn12", "c", 35.1, 10, 27], ["mgn12", "h", 45.8, 10, 27]] as const)("%s%s", (rail, type, length, height, width) => {
    const body = linearCarriageShape({ size: rail, type, clearance: 0 });
    close(size(body), [length, height, width]);
    expect(meshAabb(body).minY).toBeCloseTo(0, 6);
  });
  it.each([["mgn9", 6.5, 9], ["mgn12", 8, 12]] as const)("%s rail", (rail, height, width) => {
    close(size(linearRailShape({ size: rail, length: 300, clearance: 0 })), [300, height, width]);
  });
  it("lays the holes out as the makers do", () => {
    expect(linearRailHoles({ size: "mgn9", length: 300 })).toHaveLength(15);
    expect(linearRailHoles({ size: "mgn9", length: 300 })[0]).toBe(10);
    expect(linearRailHoles({ size: "mgn12", length: 300 })).toHaveLength(12);
    expect(linearRailHoles({ size: "mgn12", length: 300 })[0]).toBe(12.5);
    expect(linearRailHoles({ size: "mgn9", length: 150, firstHole: 15 })).toEqual([15, 35, 55, 75, 95, 115, 135]);
  });
});

// The outlines of the MGN12H and MGN9H in the Voron Trident's CAD assembly, measured there.
describe("linear carriage outlines", () => {
  const across = (solids: LinearSolid[], x: number, y: number) => {
    const spans = solids.filter((solid) => !solid.cut && solid.x0 < x && x < solid.x1 && solid.y0 < y && y < solid.y1).map((solid) => {
      if (solid.form !== "wedge") return [solid.z0, solid.z1];
      const up = (y - solid.y0) / (solid.y1 - solid.y0);
      const width = (solid.corner!.y > 0 ? up : 1 - up) * (solid.z1 - solid.z0);
      return solid.corner!.z > 0 ? [solid.z1 - width, solid.z1] : [solid.z0, solid.z0 + width];
    });
    return { from: Math.min(...spans.map((span) => span[0])), to: Math.max(...spans.map((span) => span[1])), inner: Math.min(...spans.filter((span) => span[0] > 0).map((span) => span[0])) };
  };
  it.each([
    ["mgn12", 0.1, 3.3, 13.2], ["mgn12", 0.1, 12.7, 13.2], ["mgn12", 18, 5, 13.2], ["mgn12", 18, 12, 12.6], ["mgn12", 22, 3.3, 12.9],
    ["mgn9", 0.1, 5, 10], ["mgn9", 0.1, 9.85, 9.85], ["mgn9", 16, 5, 10], ["mgn9", 16, 9.2, 9.5],
  ] as const)("%s at x %d, y %d is %d wide each side", (size, x, y, half) => {
    expect(-across(linearCarriageSolids({ size, type: "h", clearance: 0 }), x, y).from).toBeCloseTo(half, 6);
  });
  it.each([["mgn12", 5.48, 4.5, 0.8], ["mgn9", 4.7, 3.15, 0.6]] as const)("%s: a wedge all along sits in the groove, 0.2 mm clear", (size, y, groove, depth) => {
    const rail = linearRailSolids({ size, length: 100, clearance: 0 });
    const half = LINEAR_RAILS[size].width / 2;
    expect(across(rail, 1, y).to).toBeCloseTo(groove, 6);
    for (const type of ["c", "h"] as const) {
      const carriage = linearCarriageSolids({ size, type, clearance: 0 });
      const { length } = LINEAR_RAILS[size].types[type];
      for (const x of [0.1, length / 2 - 3, length / 2 - 0.5, -length / 2 + 0.5]) {
        expect(across(carriage, x, y).inner).toBeCloseTo(half - depth, 6);
        for (let at = LINEAR_RAILS[size].under + 0.05; at < LINEAR_RAILS[size].height - 0.05; at += 0.1) expect(across(carriage, x, at).inner - across(rail, 1, at).to).toBeGreaterThan(0.19);
      }
    }
  });
  it("leaves exactly the gap that is set all round the rail, and the outside as it is", () => {
    type P = [number, number];
    const toEdge = ([x, y]: P, [ax, ay]: P, [bx, by]: P) => {
      const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
      return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay));
    };
    const nearest = (a: P[], b: P[]) => Math.min(...[[a, b], [b, a]].flatMap(([from, to]) => from.flatMap((point) => to.map((start, i) => toEdge(point, start, to[(i + 1) % to.length])))));
    for (const size of ["mgn9", "mgn12"] as const) {
      const rail = linearRailSolids({ size, length: 100, clearance: 0 })[0].section!.outline;
      const usual = linearSolidsExtent(linearCarriageSolids({ size, type: "h", clearance: 0 }));
      for (const slotGap of [MIN_LINEAR_SLOT_GAP, 0.1, 0.2, 0.35, MAX_LINEAR_SLOT_GAP]) {
        const settings = { size, type: "h" as const, clearance: 0, slotGap };
        const solids = linearCarriageSolids(settings);
        for (const { section, name } of solids) if (section && name !== "Cap screw") expect(nearest(section.outline, rail)).toBeCloseTo(slotGap, 2);
        expect(linearSolidsExtent(solids)).toEqual(usual);
        // Cutting, it is the room it needs, whatever it slides with.
        expect(linearCarriageSolids({ ...settings, cut: true })).toEqual(linearCarriageSolids({ size, type: "h", clearance: 0, cut: true }));
      }
    }
    expect(normalizeLinearCarriageSettings({ ...DEFAULT_LINEAR_CARRIAGE, slotGap: 0.2 })).toEqual(DEFAULT_LINEAR_CARRIAGE);
    expect(normalizeLinearCarriageSettings({ ...DEFAULT_LINEAR_CARRIAGE, slotGap: 9 })?.slotGap).toBe(MAX_LINEAR_SLOT_GAP);
  });
});

describe("a carriage on its rail", () => {
  let cachedDefaultScene: WorkplaneShape[] | null = null;
  const scene = (turn: Partial<WorkplaneShape> = {}) => {
    if (Object.keys(turn).length === 0) {
      return (cachedDefaultScene ??= (() => {
        const rail = at(linearRailShape({ size: "mgn12", length: 200, clearance: 0 }), {});
        return [rail, newCarriageOn(rail, [rail], { type: "h" })!];
      })());
    }
    const rail = at(linearRailShape({ size: "mgn12", length: 200, clearance: 0 }), turn);
    return [rail, newCarriageOn(rail, [rail], { type: "h" })!];
  };
  it("sits at the table's height in the middle", () => {
    const [rail, carriage] = scene({ elevation: 7 });
    const box = meshAabb(carriage);
    expect(box.maxY).toBeCloseTo(7 + LINEAR_RAILS.mgn12.top, 4);
    expect(box.minY).toBeCloseTo(7 + LINEAR_RAILS.mgn12.under, 4);
    expect(carriage.x).toBeCloseTo(rail.x, 6);
  });
  it.each([{}, { rotation: 30 }, { rotationX: 90 }, { rotationZ: 90 }, { rotation: 40, rotationX: 25, rotationZ: 60 }, { mirrorX: true, rotation: 20 }])("slides along %o and stops at the ends", (turn) => {
    const shapes = scene({ ...turn, elevation: 50, x: 12, z: -9 });
    const far = step(shapes, (shape) => (shape.linearCarriage ? { x: shape.x + 500, z: shape.z + 500, elevation: (shape.elevation ?? 0) + 500 } : null));
    expect([0, 154.2]).toContain(place(far[1]));
    const [rail, carriage] = far;
    // Its middle lies as far across the rail as in the table: the rail's frame, not the program's own sum.
    const reach = Math.hypot(carriage.x - rail.x, carriage.z - rail.z, (carriage.elevation ?? 0) + carriage.height / 2 - (rail.elevation ?? 0) - rail.height / 2);
    expect(reach).toBeCloseTo(Math.hypot(77.1, 8 - 4), 3);
  });
  it("goes along when the rail is moved, turned, stretched or changed", () => {
    const shapes = scene();
    const moved = step(shapes, (shape) => (shape.linearRail ? { x: 40, rotation: 90, elevation: 5 } : null));
    expect(moved[1].x).toBeCloseTo(40, 4);
    expect(moved[1].rotation).toBe(90);
    const shorter = step(moved, (shape) => (shape.linearRail ? { linearRail: { ...shape.linearRail, length: 60 } } : null));
    expect(shorter[0].width).toBeCloseTo(60, 6);
    expect(place(shorter[1])).toBeCloseTo(7.1, 3);
    const other = step(shorter, (shape) => (shape.linearRail ? { linearRail: { ...shape.linearRail, size: "mgn9" } } : null));
    expect(linearCarriageOf(other[1])!.size).toBe("mgn9");
    expect(other[1].name).toBe("MGN9H carriage");
    expect(meshAabb(other[1]).maxY).toBeCloseTo(5 + 10, 4);
    expect(other[1].x).toBeCloseTo(40, 3);
  });
  it("stays where it is while its rail grows from the middle", () => {
    const shapes = step(scene(), (shape) => (shape.linearCarriage ? { x: shape.x + 30 } : null));
    const longer = step(shapes, (shape) => (shape.linearRail ? { linearRail: { ...shape.linearRail, length: 400 } } : null));
    expect(longer[1].x).toBeCloseTo(shapes[1].x, 4);
  });
  it("keeps its middle as C and H", () => {
    const shapes = scene();
    const short = step(shapes, (shape) => (shape.linearCarriage ? { linearCarriage: { ...shape.linearCarriage, type: "c" } } : null));
    expect(short[1].x).toBeCloseTo(shapes[1].x, 4);
    close(size(short[1]), [35.1, 10, 27]);
  });
  it("turns into its room as a hole, its face staying", () => {
    const shapes = scene({ elevation: 20 });
    const cut = step(shapes, (shape) => (shape.linearCarriage ? { hole: true, linearCarriage: { ...shape.linearCarriage, clearance: 0.5, holeReach: 6 } } : { hole: true, linearRail: { ...shape.linearRail!, clearance: 0.4, holeReach: 9 } }));
    const [rail, carriage] = cut.map((shape) => meshAabb({ ...shape, hole: false }));
    expect([rail.minY, rail.maxY]).toEqual([expect.closeTo(11, 4), expect.closeTo(28.4, 4)]);
    expect(rail.maxX - rail.minX).toBeCloseTo(200.8, 3);
    expect([carriage.minY, carriage.maxY]).toEqual([expect.closeTo(22.5, 4), expect.closeTo(39, 4)]);
    const back = step(cut, () => ({ hole: false }));
    close(size(back[1]), [45.8, 16, 27]);
    expect(back[1].x).toBeCloseTo(shapes[1].x, 4);
  });
  it("is free without its rail, and is taken off beside it on the plate", () => {
    const shapes = scene({ rotationX: 90, elevation: 60 });
    expect(linearCarriageOf(withLinearRailsFollowing(shapes, [shapes[1]])[0])!.rail).toBeUndefined();
    const off = carriageTakenOff(shapes[1], shapes[0], shapes);
    expect(meshAabb(off).minY).toBeCloseTo(0, 4);
    expect(railUnder(off, [shapes[0], off])).toBeNull();
    expect(nearestRailFor(off, [shapes[0], off])?.id).toBe(shapes[0].id);
    expect(nearestFreeCarriage(shapes[0], [shapes[0], off])?.id).toBe(off.id);
    const on = carriagePutOn(off, shapes[0], [shapes[0], off])!;
    // A place told, as over MCP, is taken as it is, also by a carriage that is new in the design.
    const told = carriagePutOn(off, shapes[0], [shapes[0], off], 20)!;
    expect(linearCarriageOf(withLinearRailsFollowing([shapes[0]], [shapes[0], told])[1])!.rail!.at).toBeCloseTo(20, 3);
    expect(on.rotationX).toBe(90);
  });
  it("shares its rail with others without running into them", () => {
    const [rail, one] = scene();
    const two = newCarriageOn(rail, [rail, one], { type: "c" })!;
    const shapes = [rail, one, two];
    const pushed = step(shapes, (shape) => (shape.id === one.id ? { x: shape.x + (two.x > one.x ? 300 : -300) } : null));
    const spans = carriagesOn(pushed[0], pushed).map((shape) => [shape.x - shape.width! / 2, shape.x + shape.width! / 2]).sort((a, b) => a[0] - b[0]);
    expect(spans[0][1]).toBeLessThanOrEqual(spans[1][0] + 1e-3);
    const range = linearSlideRange(rail, one, shapes)!;
    expect(range.max - range.min).toBeLessThan(200 - 45.8);
  });
  it("keeps a free carriage on the plate at another size with clearance", () => {
    const free = linearCarriageShape({ size: "mgn12", type: "h", clearance: 0 });
    const cut = step([free], () => ({ hole: true, linearCarriage: { ...free.linearCarriage!, clearance: 1 } }));
    expect(meshAabb({ ...cut[0], hole: false }).maxY).toBeCloseTo(10, 4);
    const small = step(cut, (shape) => ({ linearCarriage: { ...shape.linearCarriage!, size: "mgn9" } }));
    expect(meshAabb({ ...small[0], hole: false }).minY).toBeCloseTo(-1, 4);
  });
  it("puts a new one clear of what lies in the middle already", () => {
    const [rail, carriage] = scene();
    const [fresh] = besideLinearParts([linearCarriageShape({ size: "mgn12", type: "h", clearance: 0 })], [rail, carriage]);
    expect(meshAabb(fresh).minZ).toBeGreaterThanOrEqual(meshAabb(carriage).maxZ - 1e-6);
  });
  it("makes the same body of the same change, and settles what is settled", () => {
    const shapes = scene();
    const change = () => step(shapes, (shape) => (shape.linearRail ? { linearRail: { ...shape.linearRail, length: 120 }, x: 5 } : null));
    expect(change()).toEqual(change());
    expect(withLinearRailsFollowing(shapes, change())).toEqual(change());
  });
  it("stays where its group was taken, off its rail", () => {
    const shapes = scene();
    const carriage = shapes.find((shape) => shape.linearCarriage)!;
    const grouped = shapes.filter((shape) => shape !== carriage);
    // Ungrouped where it was grouped, it still is on its rail; taken elsewhere in its group, it is a body of its own there.
    expect(place(withLinearRailsFollowing(grouped, [...grouped, carriage]).at(-1))).toBeCloseTo(place(carriage)!, 6);
    for (const away of [{ x: 100, z: 150, elevation: 60 }, { rotation: 20 }, { elevation: carriage.elevation! + 1 }]) {
      const taken = at(carriage, away);
      const loose = withLinearRailsFollowing(grouped, [...grouped, taken]).at(-1)!;
      expect(loose.linearCarriage!.rail).toBeUndefined();
      expect([loose.x, loose.z, loose.elevation, loose.rotation]).toEqual([taken.x, taken.z, taken.elevation, taken.rotation]);
    }
  });
  it("is an ordinary group once its parts were edited, and keeps the edit", () => {
    const edits: ((parts: WorkplaneShape[]) => WorkplaneShape[])[] = [
      (parts) => [...parts, { ...parts[0], id: "own", kind: "box", width: 20, depth: 40, height: 30, groupedShapes: undefined, importedMesh: undefined }],
      (parts) => parts.slice(1),
      (parts) => parts.map((part, index) => (index === 1 ? { ...part, elevation: (part.elevation ?? 0) + 3 } : part)),
      (parts) => parts.map((part, index) => (index === 1 ? { ...part, rotation: 30 } : part)),
      ...[{ rotation: 30 }, { rotationX: 180 }, { hidden: true }, { color: "#123456" }].map((edit) => (parts: WorkplaneShape[]) => parts.map((part, index) => (index === 0 ? { ...part, ...edit } : part))),
      (parts) => parts.map((part, index) => (index === 0 ? { ...part, mirrorX: !part.mirrorX } : part)),
    ];
    const solid = scene();
    const holes = withLinearRailsFollowing(solid, solid.map((shape) => withHoleMode(shape, true)));
    for (const made of [...solid, ...holes].filter((each) => each.linearRail || each.linearCarriage)) {
      for (const pose of [{}, { rotation: 90 }, { rotation: 35, rotationX: 20, x: 12, elevation: 4 }, { rotationZ: 180, mirrorX: true }, { hidden: true }]) {
        const shape = at(made, pose);
        const opened = ungroupedParts({ ...shape, hidden: false }).map((part) => canonicalizeShape({ ...part, id: `${part.id}-again`, locked: false }));
        expect(partsUntouched(shape, opened)).toBe(true);
        expect(partsUntouched(shape, [...opened].reverse())).toBe(true);
        expect(edits.map((edit) => partsUntouched(shape, edit(opened)))).toEqual(edits.map(() => false));
      }
      expect(groupMarksOf(made)).toEqual({});
    }
  });
  it("is on no rail for MCP while its rail is not in the scene", () => {
    const shapes = scene();
    const carriage = shapes.find((shape) => shape.linearCarriage)!;
    expect(mcpSceneSummary(carriage, shapes).linearCarriage?.rail).toBeDefined();
    const alone = mcpSceneSummary(carriage, [carriage]);
    expect(alone.linearCarriage).toBeDefined();
    expect(alone.linearCarriage?.rail).toBeUndefined();
  });
  it("cuts its room and goes back, switched as the panel does", () => {
    const shapes = scene();
    for (const reach of [0, 6]) {
      const long = step(shapes, (shape) => (shape.linearRail ? { linearRail: { ...shape.linearRail, holeReach: reach } } : shape.linearCarriage ? { linearCarriage: { ...shape.linearCarriage, holeReach: reach } } : null));
      const cut = withLinearRailsFollowing(long, long.map((shape) => (shape.linearRail || shape.linearCarriage ? withHoleMode(shape, true) : shape)));
      for (const shape of cut.filter((each) => each.linearCarriage)) {
        expect(linearCarriageOf(shape)!.cut).toBe(true);
        expect(place(shape)).toBeCloseTo(place(long.find((each) => each.id === shape.id))!, 6);
      }
      expect(cut.filter((shape) => linearRailOf(shape)?.cut)).toHaveLength(1);
      const back = withLinearRailsFollowing(cut, cut.map((shape) => (shape.linearRail || shape.linearCarriage ? withHoleMode(shape, false) : shape)));
      expect(back.map((shape) => [shape.width, shape.height, shape.depth, shape.x, shape.elevation])).toEqual(long.map((shape) => [shape.width, shape.height, shape.depth, shape.x, shape.elevation]));
    }
  });
  it("waits for a rail opened as a group, and is free once it is deleted", () => {
    const shapes = scene();
    const rail = shapes.find((shape) => shape.linearRail)!;
    const rest = shapes.filter((shape) => shape !== rail);
    const open = withLinearRailsFollowing(shapes, [...rest, ...rail.groupedShapes!]);
    const on = (list: WorkplaneShape[]) => list.find((shape) => shape.linearCarriage)!.linearCarriage!.rail;
    expect(on(open)?.of).toBe(rail.id);
    expect(on(withLinearRailsFollowing(open, [...open.filter((shape) => !rail.groupedShapes!.includes(shape)), rail]))).toEqual(on(shapes));
    // Taken elsewhere meanwhile, one of the two has left the other.
    const away = open.map((shape) => (shape.linearCarriage ? at(shape, { x: shape.x + 7, z: shape.z + 50 }) : shape));
    const left = withLinearRailsFollowing(open, away);
    expect(on(withLinearRailsFollowing(left, [...left.filter((shape) => !rail.groupedShapes!.includes(shape)), rail]))).toBeUndefined();
    expect(on(withLinearRailsFollowing(shapes, rest))).toBeUndefined();
  });
  it("goes back to where it was when its rail is dragged short and long again", () => {
    const rail = linearRailShape({ size: "mgn12", length: 300, clearance: 0 });
    const one = newCarriageOn(rail, [rail], { type: "h" })!;
    const first = carriagePutOn(one, rail, [rail], 10)!;
    const second = carriagePutOn(linearCarriageShape({ size: "mgn12", type: "c", clearance: 0 }), rail, [rail, first], 200)!;
    const start = withLinearRailsFollowing([], [rail, first, second]);
    let now = start;
    for (const length of [250, 120, 60, 50, 90, 200, 300]) {
      const asked = now.map((shape) => (shape.linearRail ? at(shape, { linearRail: { ...shape.linearRail, length } }) : shape));
      now = withPartsFollowingOne(now, asked, rail.id, start);
      expect(now.find((shape) => shape.linearRail)!.width).toBe(length);
      for (const carriage of now.filter((shape) => place(shape) !== undefined)) expect(place(carriage)!).toBeLessThanOrEqual(length);
    }
    expect(now.filter((shape) => shape.linearCarriage).map(place).map((value) => Math.round(value! * 1000) / 1000)).toEqual([10, 200]);
    expect(withPartsFollowing(start, now).map((shape) => [shape.x, shape.z, shape.width])).toEqual(start.map((shape) => [shape.x, shape.z, shape.width]));
  });
  it("stays a rail and a carriage with worked edges, plain again when made anew", () => {
    const worked = (shape: WorkplaneShape): WorkplaneShape => ({ ...shape, width: shape.width - 0.4, groupedShapes: undefined, edgeTreatments: [{ id: "e", kind: "chamfer" } as unknown as NonNullable<WorkplaneShape["edgeTreatments"]>[number]] });
    const plain = scene();
    const shapes = withLinearRailsFollowing(plain, plain.map((shape) => (shape.linearRail || shape.linearCarriage ? worked(shape) : shape)));
    for (const [index, shape] of shapes.entries()) {
      expect(shape.edgeTreatments).toHaveLength(1);
      expect(shape.width).toBeCloseTo(plain[index].width - 0.4, 6);
    }
    expect(place(shapes.find((shape) => shape.linearCarriage))).toBeCloseTo(place(plain.find((shape) => shape.linearCarriage))!, 6);
    const moved = step(shapes, (shape) => (shape.linearRail ? { x: shape.x + 30, rotation: 90 } : null));
    expect(moved.every((shape) => shape.edgeTreatments?.length === 1)).toBe(true);
    expect(linearCarriageOf(moved.find((shape) => shape.linearCarriage))!.rail!.of).toBe(moved.find((shape) => shape.linearRail)!.id);
    const longer = step(shapes, (shape) => (shape.linearRail ? { linearRail: { ...shape.linearRail, length: 250 } } : null)).find((shape) => shape.linearRail)!;
    expect([longer.width, longer.edgeTreatments, longer.groupedShapes!.length > 1]).toEqual([250, undefined, true]);
  });
  // What the edge tool makes of a body: its mesh as it stands in the scene, one body along the plate's axes.
  const edgeToolOn = (shape: WorkplaneShape, inParts = false): WorkplaneShape => {
    const mesh = meshForShape(shape);
    const positions = Float32Array.from(mesh.faces.flatMap((face) => face.flatMap((index) => [...mesh.vertices[index]])));
    const treatments = [{ kind: "chamfer", amount: 0.3, edgeCount: 1, edgeIds: [1] }] as NonNullable<WorkplaneShape["edgeTreatments"]>;
    const baked = shapeFromCadMesh(shape, positions, new Float32Array(positions.length).fill(0.5), Uint32Array.from({ length: positions.length / 3 }, (_, index) => index), "brep")!;
    const bottom = baked.elevation ?? 0;
    const made = inParts
      ? { ...baked, groupedBaseWidth: baked.width, groupedBaseDepth: baked.depth, groupedBaseHeight: baked.height, groupedShapes: ungroupedParts(shape).map((part, index) => ({ ...part, x: part.x - baked.x, z: part.z - baked.z, elevation: (part.elevation ?? 0) - bottom, ...(index ? {} : { edgeTreatments: treatments }) })) }
      : { ...baked, groupedShapes: undefined, edgeTreatments: treatments, edgeTreatmentHistory: [{ id: "h", createdAt: 1, feature: treatments[0], before: shape, appliedFrame: edgeTreatmentAppliedFrame(baked) }] };
    return withTurnOf(made, shape);
  };
  const POSES: Partial<WorkplaneShape>[] = [{}, { rotation: 30 }, { rotation: 90, elevation: 12 }, { rotation: 20, rotationX: 35, rotationZ: 50, x: 7, z: -4 }, { rotation: 25, mirrorX: true }, { rotationX: 180, mirrorZ: true }];
  const corners = (shape: WorkplaneShape) => meshAabb(shape);
  it.each(POSES.flatMap((pose) => [{ pose, inParts: false }, { pose, inParts: true }]))("lies as it did with worked edges, and where it was: %o", { timeout: 30_000 }, ({ pose, inParts }) => {
    const shapes = scene();
    const put = step(shapes, (shape) => (shape.linearRail ? pose : null));
    for (const which of ["linearRail", "linearCarriage"] as const) {
      const worked = withLinearRailsFollowing(put, put.map((shape) => (shape[which] ? edgeToolOn(shape, inParts) : shape)));
      for (const [index, shape] of worked.entries()) {
        for (const key of ["rotation", "rotationX", "rotationZ"] as const) expect(shape[key] ?? 0).toBeCloseTo(put[index][key] ?? 0, 4);
        for (const key of ["mirrorX", "mirrorY", "mirrorZ"] as const) expect(Boolean(shape[key])).toBe(Boolean(put[index][key]));
        expect([shape.width, shape.height, shape.depth]).toEqual([put[index].width, put[index].height, put[index].depth]);
        const [now, was] = [corners(shape), corners(put[index])];
        for (const key of ["minX", "maxX", "minY", "maxY", "minZ", "maxZ"] as const) expect(now[key]).toBeCloseTo(was[key], 2);
        if (inParts && shape[which]) {
          const [parts, own] = [ungroupedParts(shape), ungroupedParts(put[index])];
          parts.forEach((part, at) => { const [a, b] = [meshAabb(part), meshAabb(own[at])]; for (const key of ["minX", "maxX", "minY", "maxY", "minZ", "maxZ"] as const) expect(a[key]).toBeCloseTo(b[key], 2); });
        }
        if (!inParts && shape[which]) {
          const back = restoreShapeBeforeEdgeTreatment(shape, shape.edgeTreatmentHistory![0]);
          for (const key of ["x", "z", "elevation", "width", "height", "depth", "rotation", "rotationX", "rotationZ"] as const) expect(back[key] ?? 0).toBeCloseTo(put[index][key] ?? 0, 3);
        }
      }
      const carriage = worked.find((shape) => shape.linearCarriage)!;
      expect(place(carriage)).toBeCloseTo(place(put.find((shape) => shape.linearCarriage))!, 3);
      // Moved, the two stay together.
      const [rail0] = worked.filter((shape) => shape.linearRail);
      const moved = step(worked, (shape) => (shape.linearRail ? { x: shape.x + 11, z: shape.z + 3 } : null));
      const after = moved.find((shape) => shape.linearCarriage)!;
      expect([after.x - carriage.x, after.z - carriage.z, after.elevation! - carriage.elevation!].map((value) => Math.round(value * 100) / 100 + 0)).toEqual([11, 3, 0]);
      expect(rail0.linearRail).toBeDefined();
    }
  });
  it.each(POSES.flatMap((pose) => [{ pose, inParts: false }, { pose, inParts: true }]))("has its worked edges again after having been a hole: %o", { timeout: 30_000 }, ({ pose, inParts }) => {
    const put = step(scene(), (shape) => (shape.linearRail ? pose : null));
    const worked = withLinearRailsFollowing(put, put.map((shape) => edgeToolOn(shape, inParts)));
    const turned = (list: WorkplaneShape[], hole: boolean) => withLinearRailsFollowing(list, list.map((shape) => withHoleMode(shape, hole)));
    const same = (now: WorkplaneShape[]) => now.forEach((shape, index) => {
      const was = worked[index];
      expect(inParts ? shape.groupedShapes![0].edgeTreatments : shape.edgeTreatments).toHaveLength(1);
      expect(shape.groupedShapes?.length).toBe(was.groupedShapes?.length);
      expect([shape.width, shape.height, shape.depth, shape.importedMesh]).toEqual([was.width, was.height, was.depth, was.importedMesh]);
      for (const key of ["x", "z", "elevation", "rotation"] as const) expect(shape[key] ?? 0).toBeCloseTo(was[key] ?? 0, 3);
      expect([shape.hidden, Boolean(shape.hole), shape.edgeTreatmentHistory?.length]).toEqual([was.hidden, false, was.edgeTreatmentHistory?.length]);
    });
    const hole = turned(worked, true);
    for (const [index, shape] of hole.entries()) {
      const plain = turned(put, true)[index];
      expect(shape.edgeTreatments).toBeUndefined();
      expect([shape.width, shape.height, shape.depth]).toEqual([plain.width, plain.height, plain.depth]);
      expect(ungroupedParts(shape).every((part) => !part.hidden && part.hole)).toBe(true);
      expect(ungroupedParts(shape)).toHaveLength(plain.groupedShapes!.length);
      expect(restoreGroupedChildren(shape).every((part) => part.hole)).toBe(true);
      expect(corners(shape)).toEqual(corners({ ...shape, groupedShapes: shape.groupedShapes!.filter((part) => !part.hidden) }));
    }
    same(turned(hole, false));
    // The room of the hole set, copied, and moved meanwhile.
    const wider = step(hole, (shape) => (shape.linearRail ? { linearRail: { ...shape.linearRail, clearance: 0.5 } } : { linearCarriage: { ...shape.linearCarriage!, clearance: 0.5 } }));
    expect(wider[0].height).toBeGreaterThan(hole[0].height);
    same(turned(wider, false));
    const copies = withLinearRailsFollowing(hole, [...hole, ...cloneWorkplaneShapesWithFreshIds(hole, "copy")]).slice(hole.length);
    same(turned(copies, false));
    const away = turned(step(hole, (shape) => (shape.linearRail ? { x: shape.x + 9 } : null)), false);
    away.forEach((shape, index) => expect(shape.x).toBeCloseTo(worked[index].x + 9, 3));
    // Another body than the one worked on has plain edges.
    const other = turned(step(hole, (shape) => (shape.linearRail ? { linearRail: { ...shape.linearRail, length: 260 } } : { linearCarriage: { ...shape.linearCarriage!, type: "c" as const } })), false);
    for (const shape of other) expect([shape.edgeTreatments, shape.groupedShapes!.some((part) => part.hidden || part.edgeTreatments?.length)]).toEqual([undefined, false]);
  });
  it("comes out the same when a step goes by twice, as over MCP", () => {
    for (const inParts of [false, true]) {
      const put = scene();
      const worked = withLinearRailsFollowing(put, put.map((shape) => edgeToolOn(shape, inParts)));
      const twice = (list: WorkplaneShape[], hole: boolean) => {
        const once = withLinearRailsFollowing(list, list.map((shape) => withHoleMode(shape, hole)));
        const again = withLinearRailsFollowing(list, once);
        const look = (shapes: WorkplaneShape[]) => shapes.map((shape) => [shape.width, shape.height, shape.x, shape.elevation, shape.edgeTreatments?.length, shape.groupedShapes?.map((part) => [part.kind, Boolean(part.hidden), part.edgeTreatments?.length])]);
        expect(look(again)).toEqual(look(once));
        return again;
      };
      const hole = twice(worked, true);
      for (const shape of hole) expect([shape.edgeTreatments, shape.groupedShapes!.filter((part) => part.hidden).length, ungroupedParts(shape).length]).toEqual([undefined, 1, 2]);
      for (const shape of twice(hole, false)) expect([shape.edgeTreatments?.length ?? shape.groupedShapes![0].edgeTreatments?.length, shape.groupedShapes?.some((part) => part.hidden) ?? false]).toEqual([1, false]);
    }
  });
  it("keeps its worked edges when its length is dragged away and back", () => {
    const put = scene();
    const start = withLinearRailsFollowing(put, put.map((shape) => (shape.linearRail ? edgeToolOn(shape) : shape)));
    const id = start.find((shape) => shape.linearRail)!.id;
    let now = start;
    const drag = (length: number) => { now = withPartsFollowingOne(now, now.map((shape) => (shape.id === id ? at(shape, { linearRail: { ...shape.linearRail!, length } }) : shape)), id, start); };
    [150, 100].forEach(drag);
    expect(now.find((shape) => shape.id === id)!.edgeTreatments).toBeUndefined();
    drag(200);
    expect(withPartsFollowing(start, now)).toEqual(start);
    // Moved on in the same drag, it is not set back.
    const moved = withPartsFollowingOne(now, now.map((shape) => (shape.id === id ? at(shape, { x: 40 }) : shape)), id, start);
    expect(moved.find((shape) => shape.id === id)!.x).toBe(40);
  });
  it("is a closed body with real holes, as deep as in the table", () => {
    const round = (d: number) => 24 * Math.sin((2 * Math.PI) / 48) * d * d / 4;
    const measure = (shape: WorkplaneShape) => {
      const p = shape.importedMesh!.positions;
      const edges = new Map<string, number>();
      let volume = 0;
      for (let i = 0; i < p.length; i += 9) {
        const [a, b, c] = [0, 3, 6].map((k) => p.slice(i + k, i + k + 3));
        volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
        const keys = [a, b, c].map((point) => point.map((value) => value.toFixed(4)).join());
        keys.forEach((key, k) => edges.set(`${key}|${keys[(k + 1) % 3]}`, (edges.get(`${key}|${keys[(k + 1) % 3]}`) ?? 0) + 1));
      }
      const open = [...edges].filter(([edge, count]) => count !== 1 || edges.get(edge.split("|").reverse().join("|")) !== 1);
      return { volume, open: open.length };
    };
    const layersOf = (solids: LinearSolid[], body: string) => solids.filter((solid) => solid.body === body && !solid.cut)
      .reduce((sum, { form, x0, x1, y0, y1, z0, z1 }) => sum + (x1 - x0) * (y1 - y0) * (z1 - z0) * (form === "wedge" ? 0.5 : 1), 0);
    for (const [size, sunk, deep, height] of [["mgn9", 3.5, 3, 6.5], ["mgn12", 4.5, 3.5, 8]] as const) {
      const settings = { size, length: 150, clearance: 0 };
      const solids = linearRailSolids(settings);
      const rail = measure(linearRailShape(settings));
      expect(rail.open).toBe(0);
      expect(rail.volume).toBeCloseTo(layersOf(solids, solids[0].body!) - linearRailHoles(settings).length * (round(6) * sunk + round(3.5) * (height - sunk)), 3);
      for (const type of ["c", "h"] as const) {
        for (const slotGap of [MIN_LINEAR_SLOT_GAP, MAX_LINEAR_SLOT_GAP]) {
          const other = { size, type, clearance: 0, slotGap };
          const blocks = linearCarriageShape(other).groupedShapes!.filter((part) => part.importedMesh);
          for (const part of blocks) expect(measure(part).open).toBe(0);
          const layered = linearCarriageSolids(other);
          expect(measure(blocks.find((part) => part.name === "Block")!).volume).toBeCloseTo(layersOf(layered, layered[0].body!) - 4 * round(2.5) * deep, 3);
        }
        const parts = linearCarriageShape({ size, type, clearance: 0 }).groupedShapes!.filter((part) => part.importedMesh);
        expect(parts.map((part) => part.name).sort()).toEqual(["Block", "Cap screw", "Cap screw", "Cap screw", "Cap screw", "End cap", "End cap", "End seal", "End seal"]);
        for (const part of parts) expect(measure(part).open).toBe(0);
        const carriage = linearCarriageSolids({ size, type, clearance: 0 });
        expect(measure(parts.find((part) => part.name === "Block")!).volume).toBeCloseTo(layersOf(carriage, carriage[0].body!) - 4 * round(2.5) * deep, 3);
      }
    }
  });
  it("only changes what has to", () => {
    const shapes = scene();
    expect(withLinearRailsFollowing(shapes, shapes)).toBe(shapes);
    expect(linearRailOf(shapes[0])!.length).toBe(200);
  });
});

describe("the library", () => {
  it("lists the machine parts in a section of their own, each with a picture in its own colours", () => {
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "machineParts")!.shapes).toEqual(["stepperMotor", "linearRail"]);
    for (const asset of [stepperMotorAsset, linearRailAsset]) {
      for (const picture of [asset.menuIcon, asset.colorIcon!]) expect(existsSync(`apps/web/public/${picture}`), picture).toBe(true);
    }
  });
});

describe("the carriage in a group with its rail (cross-body links)", () => {
  it("names its own rail inside the group and after it is taken apart, with a copy of both beside it", () => {
    const rail = canonicalizeShape(linearRailShape({ size: "mgn12", length: 200, clearance: 0, centred: true } as never));
    const carriage = carriagePutOn(linearCarriageShape({ size: "mgn12", type: "h", clearance: 0 }), rail, [rail], 60)!;
    const pairs = [rail, carriage, ...cloneWorkplaneShapesWithFreshIds([rail, carriage])];
    const group = groupedShape(pairs)!;
    for (const parts of [group.groupedShapes!, restoreGroupedChildren(group)]) {
      const rails = parts.filter((part) => part.linearRail);
      const carriages = parts.filter((part) => part.linearCarriage);
      expect([rails.length, carriages.length]).toEqual([2, 2]);
      expect(carriages.map((part) => part.linearCarriage!.rail!.of)).toEqual(rails.map((part) => part.id));
      expect(carriages.map((part) => part.linearCarriage!.rail!.at)).toEqual([60, 60]);
    }
  });
});

describe("a rail that is none any more", () => {
  it("has size handles again once it is wrapped or textured, as its card is gone", () => {
    const rail = linearRailShape({ size: "mgn12", length: 100, clearance: 0 });
    expect(hasFixedSize(rail)).toBe(true);
    for (const patch of [{ cylinderWrap: {} }, { surfaceTexture: {} }] as unknown as Partial<WorkplaneShape>[]) {
      const other = { ...rail, ...patch };
      expect(linearRailOf(other)).toBeNull();
      expect(hasFixedSize(other)).toBe(false);
    }
  });
});
