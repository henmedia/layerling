import { afterAll, beforeAll, describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { lidForSolid, normalizeLidOptions, type LidOptions } from "@/lib/lidTool";

type Kernel = Awaited<ReturnType<typeof Module>>;
type Solid = ReturnType<Kernel["Manifold"]["cube"]>;

let kernel: Kernel;
const created: { delete?: () => void }[] = [];
const keep = <T extends { delete?: () => void }>(value: T): T => {
  created.push(value);
  return value;
};

beforeAll(async () => {
  kernel = await Module();
  kernel.setup();
});

afterAll(() => {
  new Set(created).forEach((value) => value.delete?.());
});

/**
 * A box 90 wide (x), 40 deep (z), 30 tall (y up), 2 mm walls and floor, with a vertical through-tube at `(cx, cz)`
 * whose outer radius is `rOuter` and bore radius is `rBore` right through the floor.
 */
function boxWithThroughTube(cx = 0, cz = 0, rOuter = 10, rBore = 8): Solid {
  const outer = keep(kernel.Manifold.cube([90, 30, 40], true).translate([0, 15, 0]));
  const inner = keep(kernel.Manifold.cube([86, 30, 36], true).translate([0, 17, 0]));
  const hollow = keep(outer.subtract(inner));
  const upright = (h: number, r: number) => keep(kernel.Manifold.cylinder(h, r, r, 96).rotate([-90, 0, 0]));
  const tube = keep(upright(30, rOuter).translate([cx, 0, cz]));
  const bore = keep(upright(34, rBore).translate([cx, -2, cz]));
  const withTube = keep(hollow.add(tube));
  return keep(withTube.subtract(bore));
}

/** A 90x40x30 hollow box with a bare round through-hole (radius `rBore`) in its floor at `(cx, cz)`. */
function boxWithFloorHole(cx = 0, cz = 0, rBore = 8): Solid {
  const outer = keep(kernel.Manifold.cube([90, 30, 40], true).translate([0, 15, 0]));
  const inner = keep(kernel.Manifold.cube([86, 30, 36], true).translate([0, 17, 0]));
  const hollow = keep(outer.subtract(inner));
  const bore = keep(kernel.Manifold.cylinder(34, rBore, rBore, 96).rotate([-90, 0, 0]).translate([cx, -2, cz]));
  return keep(hollow.subtract(bore));
}

function runLid(body: Solid, given: Partial<LidOptions>) {
  const result = lidForSolid(kernel, body, normalizeLidOptions(given));
  if ("error" in result) throw new Error(JSON.stringify(result.error));
  [result.lid, result.hinge?.knuckles, result.hinge?.pin, result.clickBumps?.dimples, result.magnets?.posts].forEach((s) => s && keep(s));
  return result;
}

function lidPieces(solid: Solid, axis: 0 | 2 = 0) {
  return solid.decompose().map((piece) => keep(piece)).sort((a, b) => a.boundingBox().min[axis] - b.boundingBox().min[axis]);
}

describe("Audit gp30-09: double doors leave a split-line through-opening open", () => {
  it("opens a central through-tube bore all the way to the split edge (no SPLIT_SEAM bridge across the bore)", () => {
    const body = boxWithThroughTube(0, 0, 10, 8);
    const single = runLid(body, { type: "plug", thickness: 2, depth: 4, wall: 1.6, gap: 0.2 });
    expect(single.openings).toBe(1);

    for (const type of ["plug", "flat"] as const) {
      const open = runLid(body, { type, split: "doors", hinge: true, hingeSide: "left", thickness: 2, depth: 4, wall: 1.6, gap: 0.2, leaveOpenings: true });
      const closed = runLid(body, { type, split: "doors", hinge: true, hingeSide: "left", thickness: 2, depth: 4, wall: 1.6, gap: 0.2, leaveOpenings: false });
      expect([type, open.lids]).toEqual([type, 2]);
      expect(open.openings).toBe(1);
      expect(closed.lid.volume() - open.lid.volume()).toBeGreaterThan(380);

      const doors = lidPieces(open.lid, 0);
      const closedDoors = lidPieces(closed.lid, 0);
      expect(doors).toHaveLength(2);
      // Same genus as closed doors (only the hinge pin holes; an open C-notch at the split edge adds 0 to genus, whereas a SPLIT_SEAM bridge would add +1).
      expect(doors.map((d) => d.genus())).toEqual(closedDoors.map((d) => d.genus()));

      // Left door's split edge is at max[0] (hinge knuckles on min[0]); right door's split edge is at min[0] (hinge on max[0]).
      const leftBox = doors[0].boundingBox();
      const leftEdgeProbe = keep(kernel.Manifold.cube([0.2, 10, 14], true).translate([leftBox.max[0] - 0.1, 5, (leftBox.min[2] + leftBox.max[2]) / 2]));
      expect([type, "left-bridge", keep(doors[0].intersect(leftEdgeProbe)).volume()]).toEqual([type, "left-bridge", 0]);

      const rightBox = doors[1].boundingBox();
      const rightEdgeProbe = keep(kernel.Manifold.cube([0.2, 10, 14], true).translate([rightBox.min[0] + 0.1, 5, (rightBox.min[2] + rightBox.max[2]) / 2]));
      expect([type, "right-bridge", keep(doors[1].intersect(rightEdgeProbe)).volume()]).toEqual([type, "right-bridge", 0]);
    }
  });

  it("leaves a narrow split-line bore open when the uncut bore >= MIN_OPENING_AREA even if each half alone is smaller", () => {
    // r = 0.9 mm => uncut area ~2.54 mm^2 (>= 1 mm^2), each half after the 0.4 mm split gap is ~0.88 mm^2 (< 1 mm^2).
    const body = boxWithThroughTube(0, 0, 3, 0.9);
    const single = runLid(body, { type: "plug", thickness: 2, depth: 4, wall: 1.6, gap: 0.2 });
    expect(single.openings).toBe(1);

    const open = runLid(body, { type: "plug", split: "doors", hinge: true, hingeSide: "left", thickness: 2, depth: 4, wall: 1.6, gap: 0.2, leaveOpenings: true });
    const closed = runLid(body, { type: "plug", split: "doors", hinge: true, hingeSide: "left", thickness: 2, depth: 4, wall: 1.6, gap: 0.2, leaveOpenings: false });
    expect(open.openings).toBe(1);
    expect(closed.lid.volume() - open.lid.volume()).toBeGreaterThan(3);
  });

  it("leaves a split-line bore open for back/front hinged doors and bare floor through-holes", () => {
    const tubeBody = boxWithThroughTube(0, 0, 10, 8);
    const open = runLid(tubeBody, { type: "plug", split: "doors", hinge: true, hingeSide: "back", thickness: 2, depth: 4, wall: 1.6, gap: 0.2, leaveOpenings: true });
    const closed = runLid(tubeBody, { type: "plug", split: "doors", hinge: true, hingeSide: "back", thickness: 2, depth: 4, wall: 1.6, gap: 0.2, leaveOpenings: false });
    expect(open.openings).toBe(1);
    expect(closed.lid.volume() - open.lid.volume()).toBeGreaterThan(380);
    const doors = lidPieces(open.lid, 2);
    const closedDoors = lidPieces(closed.lid, 2);
    expect(doors).toHaveLength(2);
    expect(doors.map((d) => d.genus())).toEqual(closedDoors.map((d) => d.genus()));

    // Bare floor hole on the split line (no tube wall up to the rim).
    const floorBody = boxWithFloorHole(0, 0, 8);
    const floorOpen = runLid(floorBody, { type: "plug", split: "doors", hinge: true, hingeSide: "left", thickness: 2, depth: 4, wall: 1.6, gap: 0.2, leaveOpenings: true });
    const floorClosed = runLid(floorBody, { type: "plug", split: "doors", hinge: true, hingeSide: "left", thickness: 2, depth: 4, wall: 1.6, gap: 0.2, leaveOpenings: false });
    expect(floorOpen.openings).toBe(1);
    expect(floorOpen.leaning).toBeUndefined();
    const floorDoors = lidPieces(floorOpen.lid, 0);
    const floorClosedDoors = lidPieces(floorClosed.lid, 0);
    expect(floorDoors.map((d) => d.genus())).toEqual(floorClosedDoors.map((d) => d.genus()));
    // No SPLIT_SEAM bridge at the split edge of either door.
    const flb = floorDoors[0].boundingBox();
    const frb = floorDoors[1].boundingBox();
    expect(keep(floorDoors[0].intersect(keep(kernel.Manifold.cube([0.2, 10, 14], true).translate([flb.max[0] - 0.1, 5, (flb.min[2] + flb.max[2]) / 2])))).volume()).toBe(0);
    expect(keep(floorDoors[1].intersect(keep(kernel.Manifold.cube([0.2, 10, 14], true).translate([frb.min[0] + 0.1, 5, (frb.min[2] + frb.max[2]) / 2])))).volume()).toBe(0);
  }, 20_000);

  it("keeps off-split-line through-openings open on double doors as before", () => {
    const body = boxWithThroughTube(-22, 0, 10, 8);
    const open = runLid(body, { type: "plug", split: "doors", hinge: true, hingeSide: "left", thickness: 2, depth: 4, wall: 1.6, gap: 0.2, leaveOpenings: true });
    const closed = runLid(body, { type: "plug", split: "doors", hinge: true, hingeSide: "left", thickness: 2, depth: 4, wall: 1.6, gap: 0.2, leaveOpenings: false });
    expect(open.openings).toBe(1);
    expect(closed.lid.volume() - open.lid.volume()).toBeGreaterThan(380);
  });
});
