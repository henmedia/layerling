import { pathToFileURL } from "node:url";
import path from "node:path";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { splitShapesByPlane, stretchShapeByPlane } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { createHoneycombGeometry } from "@/lib/honeycombGeometry";
import { patternCopies } from "@/lib/stretchPattern";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  runtime = await manifoldModule();
  runtime.setup();
});

const source = { id: "src", name: "Plate", kind: "box", color: "#2f9bd8", x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0 } as WorkplaneShape;

/**
 * A plate 60 mm along x, 10 high and 20 deep, with square pockets 2 mm deep in its top every 3 mm along x, row by row
 * on one side and then the other, as a honeycomb's rows are staggered: the cut 3 mm on has the same area, but the
 * pattern repeats only every 6 mm. Pockets start at `from`; before it the plate is plain.
 */
function patternedPlate(from = 0): WorkplaneShape {
  const { Manifold } = runtime;
  let plate = Manifold.cube([60, 10, 20]);
  for (let index = 0; index * 3 + 0.5 < 60; index += 1) {
    const x = index * 3 + 0.5;
    if (x < from) continue;
    const pocket = Manifold.cube([2, 2.5, 2]).translate([x, 8, index % 2 === 0 ? 4 : 12]);
    plate = plate.subtract(pocket);
  }
  const mesh = plate.getMesh();
  const positions: number[] = [];
  for (let index = 0; index < mesh.triVerts.length; index += 1) {
    const vertex = mesh.triVerts[index] * mesh.numProp;
    positions.push(mesh.vertProperties[vertex], mesh.vertProperties[vertex + 1], mesh.vertProperties[vertex + 2]);
  }
  return splitShapeFromWorldPositions(source, positions, "plate", "Plate")!;
}

/** A plate 60 along x with `cut(x)` taken out of its top every `pitch` mm, as `patternedPlate` but free in its cells. */
function plateWith(pitch: number, cell: (x: number) => ReturnType<typeof runtime.Manifold.cube>, long = 60): WorkplaneShape {
  const { Manifold } = runtime;
  let plate = Manifold.cube([long, 10, 20]);
  for (let x = 0.5; x + 1 < long; x += pitch) plate = plate.subtract(cell(x));
  const mesh = plate.getMesh();
  const positions: number[] = [];
  for (let index = 0; index < mesh.triVerts.length; index += 1) {
    const vertex = mesh.triVerts[index] * mesh.numProp;
    positions.push(mesh.vertProperties[vertex], mesh.vertProperties[vertex + 1], mesh.vertProperties[vertex + 2]);
  }
  return splitShapeFromWorldPositions(source, positions, "plate", "Plate")!;
}

function volume(shape: WorkplaneShape) {
  const { vertices, faces } = meshForShape(shape);
  let sum = 0;
  for (const [a, b, c] of faces) {
    const [ax, ay, az] = vertices[a], [bx, by, bz] = vertices[b], [cx, cy, cz] = vertices[c];
    sum += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  return Math.abs(sum) / 6;
}

function lengthAlongX(shape: WorkplaneShape) {
  const xs = meshForShape(shape).vertices.map(([x]) => x);
  return Math.max(...xs) - Math.min(...xs);
}

const plane = { axis: "x" as const, normal: [1, 0, 0] as [number, number, number], position: 31 };

describe("stretch repeats a pattern (Discussion #2493)", () => {
  it("lays copies in to fill the length, at least one, each drawn out to fit", () => {
    expect(patternCopies(12, 6)).toEqual({ copies: 2, scale: 1 });
    expect(patternCopies(10, 6).copies).toBe(2);
    expect(patternCopies(10, 6).scale).toBeCloseTo(10 / 12, 9);
    expect(patternCopies(2, 6)).toEqual({ copies: 1, scale: 1 / 3 });
  });

  it("finds the spacing of staggered rows, not half of it, and lays the pattern in where the cut would draw a pocket out", async () => {
    const plate = patternedPlate();
    const before = volume(plate);
    const result = await stretchShapeByPlane(plate, plane, 12, { fill: "pattern" });
    expect("error" in result ? result.error : null).toBeNull();
    if (!result.parts) return;
    expect(result.pattern?.copies).toBe(2);
    expect(result.pattern?.period).toBeCloseTo(6, 1);
    const [stretched] = result.parts;
    expect(lengthAlongX(stretched)).toBeCloseTo(72, 2);
    // Two more periods: 12 mm of plate with four more pockets in it.
    expect(volume(stretched) - before).toBeCloseTo(12 * 200 - 4 * 8, 0);

    // The plain stretch draws out the pocket the plane goes through instead: a groove 12 mm long.
    const drawn = await stretchShapeByPlane(plate, plane, 12);
    expect(volume(drawn.parts![0]) - before).toBeCloseTo(12 * (200 - 4), 0);
  });

  it("draws the copies out a little to fill a length that is no whole number of spacings, and moves the rest by exactly that", async () => {
    const plate = patternedPlate();
    const before = volume(plate);
    const result = await stretchShapeByPlane(plate, plane, 10, { fill: "pattern" });
    expect(result.parts).toBeTruthy();
    expect(lengthAlongX(result.parts![0])).toBeCloseTo(70, 2);
    expect(volume(result.parts![0]) - before).toBeCloseTo((12 * 200 - 4 * 8) * 10 / 12, 0);
  });

  it("finds the spacing on a round body with staggered rows round it, as on a honeycomb grip", async () => {
    const { Manifold } = runtime;
    // Upright (y up), 30 across and 60 high, a ring of 12 pockets every 4 mm up, every other ring turned by half a pocket.
    let body = Manifold.cylinder(60, 15, 15, 48).rotate([-90, 0, 0]);
    for (let ring = 0; ring * 4 + 1 < 60; ring += 1) {
      for (let index = 0; index < 12; index += 1) {
        const pocket = Manifold.cube([3, 2, 4], true).translate([15, ring * 4 + 2, 0]).rotate([0, index * 30 + (ring % 2) * 15, 0]);
        body = body.subtract(pocket);
      }
    }
    const mesh = body.getMesh();
    const positions: number[] = [];
    for (let index = 0; index < mesh.triVerts.length; index += 1) {
      const vertex = mesh.triVerts[index] * mesh.numProp;
      positions.push(mesh.vertProperties[vertex], mesh.vertProperties[vertex + 1], mesh.vertProperties[vertex + 2]);
    }
    const grip = splitShapeFromWorldPositions(source, positions, "grip", "Grip")!;
    const started = performance.now();
    const result = await stretchShapeByPlane(grip, { axis: "y", normal: [0, 1, 0], position: 31 }, 20, { fill: "pattern" });
    const took = performance.now() - started;
    expect("error" in result ? result.error : null).toBeNull();
    expect(result.pattern?.period).toBeCloseTo(8, 2);
    expect(result.pattern?.copies).toBe(3);
    expect(took).toBeLessThan(20_000);
  });

  it("finds narrow grooves at a spacing off the search's steps, and a shallow pattern (Antigravity, round 1)", async () => {
    const { Manifold } = runtime;
    // Grooves 0.4 wide and 1 deep across the top every 3.05 mm: most cuts a spacing apart both miss them.
    const grooved = plateWith(3.05, (x) => Manifold.cube([0.4, 1, 20]).translate([x, 9, 0]));
    const grooves = await stretchShapeByPlane(grooved, plane, 9, { fill: "pattern" });
    expect("error" in grooves ? grooves.error : null).toBeNull();
    expect(grooves.pattern?.period).toBeCloseTo(3.05, 2);
    // Pockets only 0.2 deep every 4 mm: the cut differs by a fifth of a percent.
    const shallow = plateWith(4, (x) => Manifold.cube([2, 0.2, 2]).translate([x, 9.8, 9]));
    const result = await stretchShapeByPlane(shallow, plane, 8, { fill: "pattern" });
    expect("error" in result ? result.error : null).toBeNull();
    expect(result.pattern?.period).toBeCloseTo(4, 1);
  });

  it("does not take a narrow rib's spacing for half of it when the ribs lie further apart than the check (Antigravity, round 2)", async () => {
    const { Manifold } = runtime;
    for (const pitch of [7.35, 12]) {
      const grooved = plateWith(pitch, (x) => Manifold.cube([0.4, 1, 20]).translate([x, 9, 0]));
      const result = await stretchShapeByPlane(grooved, { ...plane, position: 40 }, pitch, { fill: "pattern" });
      expect("error" in result ? result.error : null).toBeNull();
      expect(result.pattern?.period).toBeCloseTo(pitch, 2);
    }
  });

  it("finds a honeycomb's spacing, which lies between the search's steps, wherever the plane is (Antigravity, round 4)", async () => {
    for (const [cell, wall] of [[6, 1.2], [3, 0.6]]) {
      const geometry = createHoneycombGeometry({ width: 60, depth: 60, height: 3, honeycombCellSize: cell, honeycombWallThickness: wall, honeycombFrameWidth: 0 });
      const flat = geometry.index ? geometry.toNonIndexed() : geometry;
      const honeycomb = splitShapeFromWorldPositions(source, Array.from(flat.getAttribute("position").array as ArrayLike<number>), "comb", "Comb")!;
      const spacing = (cell + wall) * Math.sqrt(3);
      for (const position of [25, 24.8, 25.2]) {
        const result = await stretchShapeByPlane(honeycomb, { axis: "z", normal: [0, 0, 1], position }, spacing, { fill: "pattern" });
        expect("error" in result ? result.error : null).toBeNull();
        expect(result.pattern?.period).toBeCloseTo(spacing, 2);
      }
    }
  }, 20_000);

  it("finds sparse ribs where the first cuts miss them over a stretch of spacings (Antigravity, round 6)", async () => {
    const { Manifold } = runtime;
    const ribbed = plateWith(12, (x) => Manifold.cube([0.8, 1, 20]).translate([x, 9, 0]), 68);
    const result = await stretchShapeByPlane(ribbed, { ...plane, position: 60 }, 12, { fill: "pattern" });
    expect("error" in result ? result.error : null).toBeNull();
    expect(result.pattern?.period).toBeCloseTo(12, 2);
  });

  it("takes no single notch in a plain body for a pattern (Antigravity, round 3)", async () => {
    const { Manifold } = runtime;
    const notched = plateWith(100, (x) => Manifold.cube([2, 2, 20]).translate([x + 24.5, 8, 0]));
    const result = await stretchShapeByPlane(notched, { ...plane, position: 52 }, 10, { fill: "pattern" });
    expect(result.parts).toBeNull();
  });

  it("draws a plain part out among patterned ones, and fails only when none has a pattern", async () => {
    const plain = { ...patternedPlate(100), id: "plain" };
    const patterned = patternedPlate();
    const outcome = await splitShapesByPlane([plain, patterned], plane, () => true, undefined, undefined, 12, undefined, { fill: "pattern" });
    expect(outcome.status).toBe("done");
    if (outcome.status !== "done") return;
    expect(outcome.splitCount).toBe(2);
    expect(outcome.pattern?.period).toBeCloseTo(6, 1);
    expect(lengthAlongX(outcome.replacements.get("plain")![0])).toBeCloseTo(72, 2);
    const none = await splitShapesByPlane([plain], plane, () => true, undefined, undefined, 12, undefined, { fill: "pattern" });
    expect(none.status).toBe("failed");
  });

  it("takes a spacing set by hand", async () => {
    const plate = patternedPlate();
    const result = await stretchShapeByPlane(plate, plane, 12, { fill: "pattern", period: 6 });
    expect(result.pattern).toEqual({ period: 6, copies: 2 });
  });

  it("says when there is no pattern or no room behind the plane, and does not shorten", async () => {
    const plain = patternedPlate(100);
    const none = await stretchShapeByPlane(plain, plane, 12, { fill: "pattern" });
    expect(none.parts).toBeNull();
    const noRoom = await stretchShapeByPlane(patternedPlate(), { ...plane, position: 4 }, 12, { fill: "pattern", period: 6 });
    expect(noRoom.parts).toBeNull();
    const shorter = await stretchShapeByPlane(patternedPlate(), plane, -6, { fill: "pattern" });
    expect(shorter.parts).toBeNull();
  });
});

describe("stretch replaces a stretch of the body with the cut (Discussion #2494)", () => {
  it("takes the pockets after a plain part away and keeps the length", async () => {
    const plate = patternedPlate(20);
    const result = await stretchShapeByPlane(plate, { ...plane, position: 10 }, 50, { fill: "replace" });
    expect("error" in result ? result.error : null).toBeNull();
    const [smooth] = result.parts!;
    expect(lengthAlongX(smooth)).toBeCloseTo(60, 2);
    expect(volume(smooth)).toBeCloseTo(60 * 10 * 20, 0);
  });

  it("replaces only the length asked for, and up to the end when it is longer", async () => {
    const plate = patternedPlate(20);
    const part = await stretchShapeByPlane(plate, { ...plane, position: 10 }, 20, { fill: "replace" });
    // The pockets at x 21.5, 24.5 and 27.5 go, the rest stay.
    expect(volume(part.parts![0])).toBeCloseTo(volume(plate) + 3 * 8, 0);
    const past = await stretchShapeByPlane(plate, { ...plane, position: 10 }, 200, { fill: "replace" });
    expect(lengthAlongX(past.parts![0])).toBeCloseTo(60, 2);
    expect(volume(past.parts![0])).toBeCloseTo(60 * 10 * 20, 0);
  });

  it("keeps the length exactly when the length ends at or a hair before the end (Antigravity, round 2)", async () => {
    const plate = patternedPlate(20);
    for (const length of [50, 49.9995]) {
      const result = await stretchShapeByPlane(plate, { ...plane, position: 10 }, length, { fill: "replace" });
      expect(lengthAlongX(result.parts![0])).toBeCloseTo(60, 5);
    }
  });

  it("moves nothing beyond the plane", async () => {
    const plate = patternedPlate(20);
    const beyond = { ...source, id: "beyond", x: 80, z: 10, elevation: 0 } as WorkplaneShape;
    const outcome = await splitShapesByPlane([plate, beyond], { ...plane, position: 10 }, () => true, undefined, undefined, 20, undefined, { fill: "replace" });
    expect(outcome.status).toBe("done");
    if (outcome.status !== "done") return;
    expect(outcome.replacements.has("beyond")).toBe(false);
  });
});
