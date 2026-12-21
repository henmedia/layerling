import { describe, expect, it } from "vitest";
import { DEFAULT_GRIDFINITY_SWALLOWTAIL_CLEARANCE, GRIDFINITY_LIP_HEIGHT, GRIDFINITY_SWALLOWTAIL_KEY_THICKNESS, GRIDFINITY_SWALLOWTAIL_LIP_HEIGHT, MAX_GRIDFINITY_SWALLOWTAIL_CLEARANCE, gridfinityClipOutline, gridfinityPlan, gridfinitySwallowtailKeyOutline, gridfinityTriangles } from "@/lib/gridfinityGeometry";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";
import { cadModifierGridfinityForShape } from "@/lib/cadProfileExtrusion";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { cad, runtime, bin, plate, meshVolume, trianglesVolume, meshBounds, overlap, material, expectBuilt } from "./helpers/gridfinityHarness";


/*
 * Gridfinity bins and baseplates as exact bodies, held to the mesh the editor
 * draws, and to each other: a bin stands in the baseplate and on another bin
 * without the two overlapping, and moved a little sideways it would.
 */

describe("exact Gridfinity bodies", () => {
  it("builds bins and baseplates up to a large plate of 16 x 16 units as one valid solid with the mesh's volume and box", () => {
    for (const part of [bin(), bin({ gridfinityLip: false }), bin({ gridfinityMagnets: true }), bin({ width: 41.5, depth: 41.5, height: 7 + GRIDFINITY_LIP_HEIGHT }), bin({ width: 125.5, depth: 125.5, height: 42 + GRIDFINITY_LIP_HEIGHT, gridfinityMagnets: true }), plate(), plate({ width: 126, depth: 126 }), plate({ width: 672, depth: 672, gridfinityLargePlate: true })]) {
      const solid = gridfinityPartSolid(cad, part);
      expect(cad.isValid(solid)).toBe(true);
      const exact = Math.abs(cad.getVolume(solid));
      // The mesh draws the arcs as polygons inside them, so it is a little smaller.
      expect(Math.abs(exact - meshVolume(part)) / exact).toBeLessThan(0.002);
      const box = cad.getBoundingBox(solid);
      const { min, max } = meshBounds(part);
      [box.xmin - min[0], box.ymin - min[1], box.zmin - min[2], box.xmax - max[0], box.ymax - max[1], box.zmax - max[2]].forEach((d) => expect(Math.abs(d)).toBeLessThan(0.01));
    }
  });

  it("builds Swallowtail plates on their floor with their pockets as one valid solid with the mesh's volume and box", () => {
    for (const part of [plate({ gridfinitySwallowtail: true }), plate({ width: 42, gridfinitySwallowtail: true }), plate({ width: 136, depth: 84, gridfinityPaddingRight: 10, gridfinitySwallowtail: true }), plate({ gridfinityCornerRadius: 0, gridfinitySwallowtail: true })]) expectBuilt(part);
  });

  it("builds a Swallowtail plate of 12 x 12 units, its 48 pockets in the same cut as its sockets", () => {
    expectBuilt(plate({ width: 504, depth: 504, gridfinityLargePlate: true, gridfinitySwallowtail: true }));
  });

  it("builds plates with magnet holes as one valid solid with the mesh's volume and box (Discussion #2236)", () => {
    const magnets = (fields: Record<string, unknown> = {}) => plate({ height: 8.6, gridfinityMagnets: true, ...fields });
    for (const part of [
      magnets({ width: 42, depth: 42 }),
      magnets(),
      magnets({ width: 126, depth: 84 }),
      magnets({ gridfinitySwallowtail: true }),
      magnets({ gridfinityClipNotches: true }),
      magnets({ width: 104, depth: 62, gridfinityPaddingBack: 10, gridfinityPaddingFront: 10, gridfinityPaddingLeft: 10, gridfinityPaddingRight: 10, gridfinityCornerRadius: 0 }),
      magnets({ width: 126, depth: 126, gridfinityPaddingBack: 21, gridfinityPaddingFront: 21, gridfinityPaddingLeft: 21, gridfinityPaddingRight: 21, gridfinityHalfCells: true }),
    ]) expectBuilt(part);
    // Each hole lies where the plan has it, as the mesh draws it, on a plate that is not the same front and back: open from
    // 1.3 mm up to the socket.
    const halfRow = magnets({ depth: 63, gridfinityPaddingBack: 21, gridfinityHalfCells: true });
    const solid = expectBuilt(halfRow);
    gridfinityPlan(halfRow).magnetHoles.forEach((hole) => expect(material(solid, hole.x, hole.z, 1.3, 3.5), `${hole.x} ${hole.z}`).toBeLessThan(1e-4));
    // 84 x 42 with arcs of 4 mm on the 3.6 mm floor, less 8 round holes of 6.5 x 2.4 mm.
    const added = Math.abs(cad.getVolume(gridfinityPartSolid(cad, magnets()))) - Math.abs(cad.getVolume(gridfinityPartSolid(cad, plate())));
    expect(added).toBeCloseTo((84 * 42 - (4 - Math.PI) * 16) * 3.6 - 8 * Math.PI * 3.25 ** 2 * 2.4, 1);
  });

  it("builds a plate of 16 x 16 units with its 1024 magnet holes in the same cut as its sockets", () => {
    expectBuilt(plate({ width: 672, depth: 672, height: 8.6, gridfinityLargePlate: true, gridfinityMagnets: true }));
  });

  it("seats a bin with magnets in a plate with magnets as in a plain one, 0.25 mm up on its floor", () => {
    const b = gridfinityPartSolid(cad, bin({ gridfinityMagnets: true }));
    const p = gridfinityPartSolid(cad, plate({ height: 8.6, gridfinityMagnets: true }));
    const seated = cad.translate(b, 0, 3.6 + 0.25, 0);
    expect(overlap(seated, p)).toBeLessThan(0.01);
    expect(overlap(cad.translate(seated, 0.3, 0, 0), p)).toBeGreaterThan(1);
  });

  it("builds Swallowtail plates with Corner pockets only as one valid solid, the pockets left only at the corners", () => {
    const corners = { gridfinitySwallowtail: true, gridfinitySwallowtailCorners: true };
    expectBuilt(plate({ width: 229.5, depth: 229.5, gridfinityPaddingLeft: 19.5, gridfinityPaddingFront: 19.5, ...corners }));
    // With half cells in 25 mm of padding at the back (Discussion #2078): 6 pockets at the corners of the other sides.
    expectBuilt(plate({ width: 168, depth: 151, gridfinityPaddingBack: 25, gridfinityHalfCells: true, ...corners }));
    // A pocket half is 56 x 1.4 + 55.1 x 0.6 = 111.46 mm3. 3 x 2 units keep 8 of their 10 pockets, 5 x 5 units 8 of their 20.
    const volume = (part: Parameters<typeof expectBuilt>[0]) => Math.abs(cad.getVolume(expectBuilt(part)));
    for (const [fields, fewer] of [[{ width: 126, depth: 84 }, 2], [{ width: 210, depth: 210 }, 12]] as const) {
      expect(volume(plate({ ...fields, ...corners })) - volume(plate({ ...fields, gridfinitySwallowtail: true })), JSON.stringify(fields)).toBeCloseTo(fewer * 111.46, 4);
    }
  });

  it("builds padding strips as one valid solid with the mesh's volume and box, square where they meet the next part (Discussion #2236)", () => {
    const cells = [-105, -63, -21, 21, 63, 105];
    for (const fields of [
      { gridfinityStrip: { back: cells } },
      { gridfinityStrip: { back: cells, left: [0], right: [0] }, gridfinitySwallowtail: true },
      { gridfinityStrip: { back: cells, left: [0], right: [0] }, gridfinityClipNotches: true, gridfinityClipCount: 7 },
      { gridfinityStrip: { back: cells, right: [0] }, gridfinitySwallowtail: true, gridfinityMagnets: true },
      { gridfinityStrip: { back: cells }, gridfinityClipNotches: true, gridfinitySwallowtail: true, gridfinityCornerRadius: 1 },
    ]) {
      expectBuilt(plate({ width: 252, depth: 20, ...fields }));
    }
    // A side strip, 20 mm wide and 230 deep, joined to its plates along its right and to the next strip across its end.
    expectBuilt(plate({ width: 20, depth: 230, gridfinitySwallowtail: true, gridfinityStrip: { back: [0], right: [-94, -52, -10, 32, 74, 105] } }));
  });

  it("builds plates with the GridFlock puzzle as one valid solid with the mesh's volume and box, set off as the mesh is", () => {
    const sides = ["back", "front", "left", "right"] as const;
    for (const fields of [
      { width: 85.77, depth: 43.77, gridfinityPuzzleSides: [...sides], gridfinityPuzzleFit: 1 },
      { width: 43.19, depth: 84, gridfinityPuzzleSides: ["right" as const] },
      { width: 42.26, depth: 84, gridfinityPuzzleSides: ["left" as const], gridfinityPuzzleFit: 0 },
      { width: 137.19, depth: 94.48, gridfinityPaddingLeft: 10, gridfinityPaddingBack: 10, gridfinityPuzzleSides: [...sides] },
      { width: 85.19, depth: 85.19, gridfinityPuzzleSides: ["back" as const, "right" as const], gridfinitySwallowtail: true },
      { width: 85.67, depth: 85.67, gridfinityPuzzleSides: [...sides], gridfinityClipNotches: true },
      // Half cells along the left (Discussion #2078): the end of the front's puzzle reaches into that padding beside one.
      { width: 109, depth: 42.48, gridfinityPaddingLeft: 25, gridfinityPuzzleSides: ["front" as const], gridfinityHalfCells: true },
    ]) {
      const part = plate({ gridfinityPuzzle: true, ...fields });
      const context = JSON.stringify(part);
      const plan = gridfinityPlan(part);
      expect(plan.box, context).toEqual({ width: part.width, depth: part.depth });
      const solid = gridfinityPartSolid(cad, part);
      expect(cad.isValid(solid), context).toBe(true);
      expect(cad.isSolid(solid) ? 1 : cad.getSubShapes(solid, "solid").length, context).toBe(1);
      const exact = Math.abs(cad.getVolume(solid));
      expect(Math.abs(exact - meshVolume(part)) / exact, context).toBeLessThan(0.002);
      // The mesh is drawn round the body's middle and set off in the box by the plan's offset, as the body is built.
      const box = cad.getBoundingBox(solid);
      const { min, max } = meshBounds(part);
      [box.xmin - min[0] - plan.offset.x, box.ymin - min[1], box.zmin - min[2] - plan.offset.z, box.xmax - max[0] - plan.offset.x, box.ymax - max[1], box.zmax - max[2] - plan.offset.z].forEach((d) => expect(Math.abs(d), context).toBeLessThan(0.01));
      [box.xmin + part.width / 2, box.xmax - part.width / 2, box.zmin + part.depth / 2, box.zmax - part.depth / 2].forEach((d) => expect(Math.abs(d), context).toBeLessThan(0.02));
    }
    // Two plates side by side: the tabs of the left one stand in the sockets of the right one, touching at most in slivers.
    const left = gridfinityPartSolid(cad, plate({ gridfinityPuzzle: true, width: 43.19, depth: 84, gridfinityPuzzleSides: ["right"] }));
    const right = gridfinityPartSolid(cad, plate({ gridfinityPuzzle: true, width: 42.48, depth: 84, gridfinityPuzzleSides: ["left"] }));
    const leftBody = cad.translate(left, -21 + 0.595, 0, 0);
    const rightBody = cad.translate(right, 21 - 0.24, 0, 0);
    expect(overlap(leftBody, rightBody)).toBeLessThan(0.15);
    expect(cad.getBoundingBox(leftBody).xmax).toBeCloseTo(1.18, 2);
    // As the editor places it (Discussion #2232): 4 x 4 units with the puzzle on the right are 168 + 1.18 mm wide in a box
    // of 169.19, not stretched by 169.19 / 168 to 170.378 mm. The puzzle is in the part only once Manifold has loaded.
    rememberManifoldRuntime(runtime);
    const piece = cadModifierGridfinityForShape(canonicalizeShape({ id: "p", name: "plate", kind: "gridfinity", x: 0, z: 0, elevation: 0, size: 168, rotation: 0, color: "#4f7fa8", ...plate({ width: 169.19, depth: 168, gridfinityPuzzle: true, gridfinityPuzzleSides: ["right"] }) } as WorkplaneShape))!;
    const placed = cad.getBoundingBox(applyCadTransform(cad, gridfinityPartSolid(cad, piece), piece.transform));
    expect(placed.xmax - placed.xmin).toBeCloseTo(169.18, 2);
  });

  it("builds plates with clip notches as one valid solid with the mesh's volume and box, and leaves the clip's wall and room", () => {
    for (const part of [plate({ gridfinityClipNotches: true }), plate({ width: 42, gridfinityClipNotches: true }), plate({ width: 136, depth: 84, gridfinityPaddingRight: 10, gridfinityClipNotches: true }), plate({ gridfinityClipNotches: true, gridfinitySwallowtail: true })]) expectBuilt(part);
    // One cell, its right side at x = 21: the wall kept at the side is whole, 1 x 1.5 x 10.2 mm from the clip's seat at
    // 1 mm, and nothing is left where the clip goes, behind the wall and over it.
    const solid = gridfinityPartSolid(cad, plate({ width: 42, gridfinityClipNotches: true }));
    const box = (x0: number, x1: number, y0: number, y1: number) => cad.translate(cad.makeBox(x1 - x0, y1 - y0, 10.2), x0, y0, -5.1);
    expect(overlap(box(20, 21, 1, 2.5), solid)).toBeCloseTo(15.3, 3);
    expect(overlap(box(15.9, 20, 1, 5), solid)).toBeLessThan(1e-6);
    expect(overlap(box(20, 21, 2.5, 5), solid)).toBeLessThan(1e-6);
    // Under the seat the rim is as it was.
    expect(overlap(box(18.2, 21, 0, 0.3), solid)).toBeGreaterThan(8);
    // Two plates side by side take Gridfinity Extended's clip across the seam at x = 21: a block of 10 x 10 mm from where
    // the socket's wall turns upright, 3.2 mm tall, with a slot of 2.1 x 1.7 mm for the two kept walls. All of it is free.
    const next = cad.translate(solid, 42, 0, 0);
    const clip = cad.cut(cad.translate(cad.makeBox(10, 3.2, 10), 16, 1.05, -5), cad.translate(cad.makeBox(2.1, 1.7, 10), 19.95, 1.05, -5));
    expect(overlap(clip, solid) + overlap(clip, next)).toBeLessThan(1e-6);
    // The clip laid out for the plate, its section standing across the seam on its seat, 10 mm long: free as well, and
    // 0.1 mm clear of each end of the notch.
    const section = gridfinityClipOutline().map((p) => ({ x: 21 + p.x, y: 1.05 + p.z, z: -5 }));
    const made = cad.extrude(cad.makeFace(cad.makeWire(section.map((p, i) => cad.makeLineEdge(p, section[(i + 1) % section.length])))), 0, 0, 10);
    expect(Math.abs(cad.getVolume(made))).toBeGreaterThan(60);
    expect(overlap(made, solid) + overlap(made, next)).toBeLessThan(1e-6);
    expect(overlap(made, clip)).toBeCloseTo(Math.abs(cad.getVolume(made)), 4);
    // The kept walls fill the slot but for the tolerance: 2 x 1.45 of its 2.1 x 1.7 mm2 over the clip's 10 mm.
    const slot = cad.translate(cad.makeBox(2.1, 1.7, 10), 19.95, 1.05, -5);
    expect(overlap(slot, solid) + overlap(slot, next)).toBeCloseTo(2 * 1.45 * 10, 3);
  });

  it("builds plates with half cells in their padding as one valid solid with the mesh's volume and box (Discussion #2078)", () => {
    for (const part of [
      plate({ depth: 67, gridfinityPaddingBack: 25, gridfinityHalfCells: true }),
      plate({ depth: 63, gridfinityPaddingBack: 21, gridfinityHalfCells: true }),
      plate({ width: 114, depth: 67, gridfinityPaddingBack: 25, gridfinityPaddingLeft: 30, gridfinityHalfCells: true }),
      plate({ width: 84, depth: 84, gridfinityPaddingBack: 21, gridfinityPaddingFront: 21, gridfinityPaddingLeft: 21, gridfinityPaddingRight: 21, gridfinityHalfCells: true }),
      plate({ width: 105, depth: 63, gridfinityPaddingBack: 21, gridfinityPaddingLeft: 21, gridfinityCornerRadius: 0, gridfinityHalfCells: true }),
      plate({ depth: 67, gridfinityPaddingBack: 25, gridfinitySwallowtail: true, gridfinityHalfCells: true }),
      plate({ depth: 67, gridfinityPaddingBack: 25, gridfinityClipNotches: true, gridfinityHalfCells: true }),
    ]) {
      const solid = expectBuilt(part);
      // Each half cell takes its socket out of the exact body as well: 1506.94 mm3, from its section with true arcs.
      const without = Math.abs(cad.getVolume(gridfinityPartSolid(cad, { ...part, gridfinityHalfCells: false })));
      const taken = (without - Math.abs(cad.getVolume(solid))) / (gridfinityPlan(part).halfCells.length * 1506.94);
      expect(taken, JSON.stringify(part)).toBeGreaterThan(0.999);
      expect(taken, JSON.stringify(part)).toBeLessThan(1.001);
    }
    // A side whose half cells reach it is cut for its pockets and notches as well (Discussion #2236): two of each at the
    // back of 2 x 1 units, about 111 and 100 mm3 each, against the same plate 0.01 mm deeper there, whose side has none.
    const joining = { gridfinitySwallowtail: true, gridfinityClipNotches: true, gridfinityHalfCells: true };
    const reaching = expectBuilt(plate({ depth: 63, gridfinityPaddingBack: 21, ...joining }));
    const deeper = gridfinityPartSolid(cad, plate({ depth: 63.01, gridfinityPaddingBack: 21.01, ...joining }));
    expect(Math.abs(cad.getVolume(deeper)) - Math.abs(cad.getVolume(reaching))).toBeGreaterThan(400);
    expectBuilt(plate({ width: 84, depth: 84, gridfinityPaddingBack: 21, gridfinityPaddingFront: 21, gridfinityPaddingLeft: 21, gridfinityPaddingRight: 21, ...joining }));
    // 0.01 mm left outside a row: a border that thin has edges shorter than 0.01 mm at the corners, as a padding of
    // 0.01 mm has, but the plate is still one valid solid with the mesh's volume.
    for (const thin of [
      plate({ depth: 63.01, gridfinityPaddingBack: 21.01, gridfinityHalfCells: true }),
      plate({ width: 105.01, depth: 65.38, gridfinityPaddingBack: 23.37, gridfinityPaddingFront: 0.01, gridfinityPaddingLeft: 21.01, gridfinityHalfCells: true }),
    ]) {
      const solid = gridfinityPartSolid(cad, thin);
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.isSolid(solid) ? 1 : cad.getSubShapes(solid, "solid").length).toBe(1);
      expect(Math.abs(Math.abs(cad.getVolume(solid)) - meshVolume(thin)) / Math.abs(cad.getVolume(solid))).toBeLessThan(0.002);
    }
  });

  it("seats a half-size bin in a half cell, and one reaching from it into a whole socket, as a bin in a whole socket", () => {
    // 2 units and 21 mm on the left: the row's cells are at x = -42, z = -10.5 and 10.5, the grid from x = -31.5.
    const row = gridfinityPartSolid(cad, plate({ width: 105, gridfinityPaddingLeft: 21, gridfinityHalfCells: true }));
    for (const [width, x] of [[20.5, -42], [62.5, -21]]) {
      const seated = cad.translate(gridfinityPartSolid(cad, bin({ gridfinityHalfGrid: true, width, depth: 20.5 })), x, 0.25, 10.5);
      expect(overlap(seated, row)).toBeLessThan(0.01);
      expect(overlap(cad.translate(seated, -0.3, 0, 0), row)).toBeGreaterThan(0.5);
    }
  });

  it("holds a key across the seam of two Swallowtail plates: clear above the lip, caught by it below up to the most clearance", () => {
    const left = gridfinityPartSolid(cad, plate({ gridfinitySwallowtail: true }));
    const right = cad.translate(left, 84, 0, 0);
    // The key's outline lying flat at the seam (x = 42, z = 0), 1.4 mm thick from y0 up, in the plates' own frame (y up).
    const key = (y0: number, clearance = DEFAULT_GRIDFINITY_SWALLOWTAIL_CLEARANCE) => {
      const points = gridfinitySwallowtailKeyOutline(clearance).map((p) => ({ x: 42 + p.x, y: y0, z: p.z }));
      const face = cad.makeFace(cad.makeWire(points.map((p, i) => cad.makeLineEdge(p, points[(i + 1) % points.length]))));
      return cad.extrude(face, 0, GRIDFINITY_SWALLOWTAIL_KEY_THICKNESS, 0);
    };
    const pressedIn = key(GRIDFINITY_SWALLOWTAIL_LIP_HEIGHT);
    expect(overlap(pressedIn, left) + overlap(pressedIn, right)).toBeLessThan(1e-6);
    // Below, only the slotted ends meet the lip, which grows to 0.2 mm at the pocket's end: the most clearance, 0.15 mm,
    // still leaves a little of it to catch. The key's sides close in on the pocket's towards its ends (5/7 of the clearance
    // there), so only at about 0.26 mm would nothing be caught.
    const caught = (clearance: number) => { const atTheLip = key(0, clearance); return overlap(atTheLip, left) + overlap(atTheLip, right); };
    // The key's middle, up to its slots 2.45 mm either side of the seam, meets nothing on the way in: the seam is open.
    const middle = cad.intersect(key(0), cad.translate(cad.makeBox(4.9, 3, 12), 42 - 2.45, -1, -6));
    expect(overlap(middle, left) + overlap(middle, right)).toBeLessThan(1e-6);
    expect(caught(DEFAULT_GRIDFINITY_SWALLOWTAIL_CLEARANCE)).toBeGreaterThan(0.5);
    expect(caught(MAX_GRIDFINITY_SWALLOWTAIL_CLEARANCE)).toBeGreaterThan(0.02);
    expect(caught(0.3)).toBeLessThan(1e-6);
  });

  it("fits bins in baseplates 0.25 mm up, where a bigger bin rests on the ridges, and 0.3 mm sideways they overlap", () => {
    for (const [binSize, plateSize] of [[41.5, 42], [83.5, 84]]) {
      const b = gridfinityPartSolid(cad, bin({ width: binSize, depth: binSize }));
      const p = gridfinityPartSolid(cad, plate({ width: plateSize, depth: plateSize }));
      const seated = cad.translate(b, 0, 0.25, 0);
      expect(overlap(seated, p)).toBeLessThan(0.01);
      expect(overlap(cad.translate(seated, 0.3, 0, 0), p)).toBeGreaterThan(1);
    }
    // On the plate's floor a bin of 2 x 2 units would stand in the ridges between its feet.
    expect(overlap(gridfinityPartSolid(cad, bin({ width: 83.5, depth: 83.5 })), gridfinityPartSolid(cad, plate({ width: 84, depth: 84 })))).toBeGreaterThan(1);
  });

  it("stacks a bin on another: it sinks 0.35 mm into the lip until the slopes meet", () => {
    const lower = gridfinityPartSolid(cad, bin({ width: 41.5, depth: 41.5 }));
    const upper = gridfinityPartSolid(cad, bin({ width: 41.5, depth: 41.5 }));
    expect(overlap(lower, cad.translate(upper, 0, 21, 0))).toBeLessThan(0.01);
    expect(overlap(lower, cad.translate(upper, 0, 21 - 0.34, 0))).toBeLessThan(0.01);
    expect(overlap(lower, cad.translate(upper, 0, 21 - 0.5, 0))).toBeGreaterThan(1);
  });

  it("takes a fillet and a chamfer on the sharp top of the lip", () => {
    const solid = gridfinityPartSolid(cad, bin());
    const top = cad.getBoundingBox(solid).ymax;
    const edges = cad.getSubShapes(solid, "edge").filter((edge) => {
      const box = cad.getBoundingBox(edge);
      return box.ymin > top - 1e-6;
    });
    expect(edges.length).toBeGreaterThan(0);
    const filleted = cad.fillet(solid, edges, 0.5);
    expect(cad.isValid(filleted)).toBe(true);
    expect(Math.abs(cad.getVolume(filleted))).toBeLessThan(Math.abs(cad.getVolume(solid)));
    expect(cad.isValid(cad.chamfer(solid, edges, 0.5))).toBe(true);
  });

  it("joins label shelves to a bin as one valid solid with the mesh's volume and box", () => {
    const big = { width: 125.5, depth: 83.5, height: 42 + GRIDFINITY_LIP_HEIGHT };
    for (const part of [
      bin({ gridfinityLabelBack: true }),
      bin({ gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelRight: true }),
      bin({ gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelRight: true, gridfinityLabelCorner: "chamfer", gridfinityLabelCornerSize: 2 }),
      bin({ gridfinityLabelFront: true, gridfinityLabelFrontLength: 36, gridfinityLabelFrontOffset: -10 }),
      bin({ gridfinityLabelFront: true, gridfinityLabelFrontLength: 36, gridfinityLabelFrontOffset: -10, gridfinityLabelCorner: "chamfer" }),
      bin({ gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelBackWidth: 6, gridfinityLabelLeftWidth: 16 }),
      bin({ gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelBackWidth: 6, gridfinityLabelLeftWidth: 16, gridfinityLabelCorner: "chamfer" }),
      bin({ gridfinityLabelBack: true, gridfinityLabelCornerSize: 0, gridfinityLip: false }),
      bin({ ...big, gridfinityLabelBack: true, gridfinityLabelFront: true, gridfinityLabelLeft: true, gridfinityLabelRight: true, gridfinityLabelCornerSize: 2, gridfinityMagnets: true }),
    ]) {
      const solid = gridfinityPartSolid(cad, part);
      expect(cad.isValid(solid)).toBe(true);
      const exact = Math.abs(cad.getVolume(solid));
      expect(exact).toBeGreaterThan(Math.abs(cad.getVolume(gridfinityPartSolid(cad, { ...part, gridfinityLabelBack: false, gridfinityLabelFront: false, gridfinityLabelLeft: false, gridfinityLabelRight: false }))));
      expect(Math.abs(exact - meshVolume(part)) / exact).toBeLessThan(0.002);
      const box = cad.getBoundingBox(solid);
      const { min, max } = meshBounds(part);
      [box.xmin - min[0], box.ymin - min[1], box.zmin - min[2], box.xmax - max[0], box.ymax - max[1], box.zmax - max[2]].forEach((d) => expect(Math.abs(d)).toBeLessThan(0.01));
      // No sliver edges that the STEP file would carry: the mesh's nudge stays out of the exact body. The floor's rounding
      // (Discussion #2766) ends each corner in an edge of no length, on the corner's centre, as expectBuilt allows.
      expect(cad.getSubShapes(solid, "edge").filter((edge) => cad.getLength(edge) > 1e-9 && cad.getLength(edge) < 0.01)).toHaveLength(0);
    }
  });

  it("has the corner pieces and rounded ends in the exact body, kept to the 1.2 mm strip", () => {
    // A bin of 2 x 1 x 3 units: the top at 21 - 0.85 = 20.15, the strip down to 18.95. Columns 0.4 mm out from both faces.
    for (const [fields, x, z] of [
      [{ gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelRight: true }, -26.4, -5.4],
      [{ gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelRight: true, gridfinityLabelCorner: "chamfer" }, 26.4, -5.4],
      [{ gridfinityLabelBack: true, gridfinityLabelLeft: true, gridfinityLabelBackWidth: 6, gridfinityLabelLeftWidth: 16 }, -24.4, -13.4],
    ] as const) {
      const solid = gridfinityPartSolid(cad, bin(fields));
      expect(material(solid, x, z, 19.05, 20.05)).toBeCloseTo(0.09, 3);
      expect(material(solid, x, z, 15.9, 18.9)).toBe(0);
    }
    // A 36 mm front shelf from x -28 to 8: its front corner at x 8 is rounded away, the piece beside its end is there.
    const short = gridfinityPartSolid(cad, bin({ gridfinityLabelFront: true, gridfinityLabelFrontLength: 36, gridfinityLabelFrontOffset: -10 }));
    expect(material(short, 7.6, 6.2, 19.05, 20.05)).toBe(0);
    expect(material(short, 8.4, 19.4, 19.05, 20.05)).toBeCloseTo(0.09, 3);
  });

  it("joins finger scoops to a bin as one valid solid with the mesh's volume and box", () => {
    for (const part of [
      bin({ gridfinityScoopFront: true }),
      bin({ gridfinityScoopLeft: true, gridfinityLip: false }),
      bin({ gridfinityScoopFront: true, gridfinityScoopBack: true, gridfinityScoopLeft: true, gridfinityScoopRight: true }),
      bin({ gridfinityScoopFront: true, gridfinityScoopRadius: 5.9, height: 14 + GRIDFINITY_LIP_HEIGHT }),
      // At the smallest radius, 3.5 mm.
      bin({ gridfinityScoopFront: true, height: 14 + GRIDFINITY_LIP_HEIGHT }),
      bin({ gridfinityScoopFront: true, gridfinityLabelBack: true, gridfinityLabelFront: true, gridfinityLabelLeft: true }),
      bin({ width: 125.5, depth: 83.5, height: 42 + GRIDFINITY_LIP_HEIGHT, gridfinityScoopFront: true, gridfinityScoopRight: true, gridfinityMagnets: true }),
      // 9.628 mm runs the circle within 0.0001 mm of the corner of the floor's rounding, where the kernel's cut left the scoop out.
      bin({ height: 28 + GRIDFINITY_LIP_HEIGHT, gridfinityScoopBack: true, gridfinityScoopRadius: 9.628 }),
      // Three scoops and two shelves, which the kernel could not join into one solid.
      bin({ gridfinityMagnets: true, gridfinityScoopFront: true, gridfinityScoopLeft: true, gridfinityScoopRight: true, gridfinityScoopRadius: 8.311816090345383, gridfinityLabelBack: true, gridfinityLabelBackWidth: 6.03737735748291, gridfinityLabelRight: true, gridfinityLabelRightWidth: 19.5444598197937, gridfinityLabelRightOffset: 17.949329614639282, gridfinityLabelCorner: "chamfer" }),
    ]) {
      const solid = gridfinityPartSolid(cad, part);
      expect(cad.isValid(solid)).toBe(true);
      const exact = Math.abs(cad.getVolume(solid));
      // Over the bin's own mesh, floor rounding included, the scoops add at least half as much to the exact body as to the mesh;
      // the next line holds the two within 0.2 %.
      const plain = trianglesVolume(gridfinityTriangles(part));
      expect(exact - plain).toBeGreaterThan((meshVolume(part) - plain) / 2);
      expect(Math.abs(exact - meshVolume(part)) / exact).toBeLessThan(0.002);
      const box = cad.getBoundingBox(solid);
      const { min, max } = meshBounds(part);
      [box.xmin - min[0], box.ymin - min[1], box.zmin - min[2], box.xmax - max[0], box.ymax - max[1], box.zmax - max[2]].forEach((d) => expect(Math.abs(d)).toBeLessThan(0.01));
      // No sliver edges; the floor's rounded corners are spheres, whose poles are edges of no length in any exact body.
      expect(cad.getSubShapes(solid, "edge").filter((edge) => cad.getLength(edge) > 1e-9 && cad.getLength(edge) < 0.01)).toHaveLength(0);
    }
  });

  it("rounds the floor into the wall along the scoop's quarter circle", () => {
    // The front wall of a 2 x 1 x 3 bin with the lip: inside at z = 19.8, floor at 5.95, r 6.7 (centre 6.68 out and
    // 12.63 up). A column 1.35 to 1.65 mm out from the wall is full up to the circle at 1.65 mm, 12.63 - sqrt(6.7^2 - 5.03^2)
    // = 8.20, and empty above it at 1.35 mm, 12.63 - sqrt(6.7^2 - 5.33^2) = 8.57.
    const solid = gridfinityPartSolid(cad, bin({ gridfinityScoopFront: true }));
    expect(material(solid, 0, 18.3, 6, 8.1)).toBeCloseTo(0.09 * 2.1, 3);
    expect(material(solid, 0, 18.3, 8.7, 12)).toBe(0);
  });

  it("builds half-size bins as one valid solid with the mesh's volume, and four of their feet stand in one socket", () => {
    for (const part of [
      bin({ gridfinityHalfGrid: true, width: 20.5, depth: 20.5 }),
      bin({ gridfinityHalfGrid: true, width: 62.5, depth: 41.5, gridfinityMagnets: true }),
      bin({ gridfinityHalfGrid: true, width: 41.5, depth: 20.5, gridfinityLip: false, gridfinityMagnets: true, gridfinityScoopFront: true }),
    ]) {
      const solid = gridfinityPartSolid(cad, part);
      expect(cad.isValid(solid)).toBe(true);
      const exact = Math.abs(cad.getVolume(solid));
      expect(Math.abs(exact - meshVolume(part)) / exact).toBeLessThan(0.002);
    }
    // A bin of 2 x 2 half units in a baseplate of one unit: seated 0.25 mm up it touches nothing; 0.3 mm sideways it would.
    const quarters = cad.translate(gridfinityPartSolid(cad, bin({ gridfinityHalfGrid: true, width: 41.5, depth: 41.5 })), 0, 0.25, 0);
    const socket = gridfinityPartSolid(cad, plate({ width: 42, depth: 42 }));
    expect(overlap(quarters, socket)).toBeLessThan(0.01);
    expect(overlap(cad.translate(quarters, 0.3, 0, 0), socket)).toBeGreaterThan(1);
  });

  it("raises the floor as one valid solid with the mesh's volume and box, up to a solid block", () => {
    for (const part of [
      bin({ gridfinityFloorHeight: 10 }),
      // The highest with the lip, 21 - 1.65, and just under it, which is raised onto it.
      bin({ gridfinityFloorHeight: 19.35, gridfinityMagnets: true }),
      bin({ gridfinityFloorHeight: 19.33 }),
      // Without the lip up to the top: no inside at all.
      bin({ gridfinityLip: false, height: 21, gridfinityFloorHeight: 21 }),
      bin({ gridfinityLip: false, height: 21, gridfinityFloorHeight: 20.99 }),
      bin({ height: 42 + GRIDFINITY_LIP_HEIGHT, gridfinityFloorHeight: 20, gridfinityScoopFront: true, gridfinityScoopRight: true, gridfinityLabelBack: true }),
      bin({ gridfinityHalfGrid: true, width: 20.5, depth: 41.5, gridfinityFloorHeight: 12 }),
      // With the lip filled too (#1126): from its top, 21 + 4.4, up.
      bin({ gridfinityFloorHeight: 25.4 }),
      bin({ gridfinityFloorHeight: 30, gridfinityMagnets: true, gridfinityLipChamfer: 0.5 }),
      bin({ gridfinityFloorHeight: 25.4, gridfinityScoopFront: true, gridfinityLabelBack: true, gridfinityOpenLeft: true, gridfinityCompartmentsX: 2, gridfinityBinCornerRadius: 1 }),
      bin({ width: 41.5, depth: 41.5, height: 7 + GRIDFINITY_LIP_HEIGHT, gridfinityFloorHeight: 7 + GRIDFINITY_LIP_HEIGHT }),
    ]) {
      const solid = gridfinityPartSolid(cad, part);
      expect(cad.isValid(solid)).toBe(true);
      const exact = Math.abs(cad.getVolume(solid));
      expect(Math.abs(exact - meshVolume(part)) / exact).toBeLessThan(0.002);
      const box = cad.getBoundingBox(solid);
      const { min, max } = meshBounds(part);
      [box.xmin - min[0], box.ymin - min[1], box.zmin - min[2], box.xmax - max[0], box.ymax - max[1], box.zmax - max[2]].forEach((d) => expect(Math.abs(d)).toBeLessThan(0.01));
      expect(cad.getSubShapes(solid, "edge").filter((edge) => cad.getLength(edge) > 1e-9 && cad.getLength(edge) < 0.01)).toHaveLength(0);
    }
    // The solid block has one flat top, with no seam where an inside would have been cut.
    const block = gridfinityPartSolid(cad, bin({ gridfinityLip: false, height: 21, gridfinityFloorHeight: 21 }));
    const tops = cad.getSubShapes(block, "face").filter((face) => { const b = cad.getBoundingBox(face); return Math.abs(b.ymin - 21) < 1e-6 && Math.abs(b.ymax - 21) < 1e-6; });
    expect(tops).toHaveLength(1);
    // Filled to the lip's top, one flat top too, where the lip's slopes and the ledge would have been.
    const filled = gridfinityPartSolid(cad, bin({ gridfinityFloorHeight: 25.4 }));
    expect(cad.getSubShapes(filled, "face").filter((face) => { const b = cad.getBoundingBox(face); return Math.abs(b.ymin - 25.4) < 1e-6 && Math.abs(b.ymax - 25.4) < 1e-6; })).toHaveLength(1);
    expect(cad.getBoundingBox(filled).ymax).toBeCloseTo(25.4, 6);
    // A bin stacked on one raised to the highest sits as on a plain one, its feet 1.3 mm above the floor: pushed 1.25 mm
    // further down they cut into the lip only, as much as on a plain bin; 1.35 mm down they reach the floor.
    const plain = gridfinityPartSolid(cad, bin({ width: 41.5, depth: 41.5 }));
    const raised = gridfinityPartSolid(cad, bin({ width: 41.5, depth: 41.5, gridfinityFloorHeight: 19.35 }));
    expect(overlap(raised, cad.translate(plain, 0, 21 - 0.34, 0))).toBeLessThan(0.01);
    const clear = cad.translate(plain, 0, 21 - 0.35 - 1.25, 0);
    expect(overlap(raised, clear)).toBeCloseTo(overlap(plain, clear), 2);
    const sunk = cad.translate(plain, 0, 21 - 0.35 - 1.35, 0);
    expect(overlap(raised, sunk)).toBeGreaterThan(overlap(plain, sunk) + 1);
  });

  it("keeps a label shelf 0.5 mm under the feet of a bin stacked on it", () => {
    const plain = gridfinityPartSolid(cad, bin({ width: 41.5, depth: 41.5 }));
    const shelved = gridfinityPartSolid(cad, bin({ width: 41.5, depth: 41.5, gridfinityLabelBack: true, gridfinityLabelLeft: true }));
    expect(overlap(shelved, cad.translate(plain, 0, 21 - 0.34, 0))).toBeLessThan(0.01);
    // Pushed 0.45 mm further down the feet cut into the lip only, as much as without shelves; 0.55 mm down they reach the shelves.
    const clear = cad.translate(plain, 0, 21 - 0.35 - 0.45, 0);
    expect(overlap(shelved, clear)).toBeCloseTo(overlap(plain, clear), 2);
    const sunk = cad.translate(plain, 0, 21 - 0.35 - 0.55, 0);
    expect(overlap(shelved, sunk)).toBeGreaterThan(overlap(plain, sunk) + 1);
  });
});
