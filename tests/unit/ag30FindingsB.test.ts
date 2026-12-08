import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { packOntoPlates, packedOnItsOwn } from "@/lib/buildPlates";
import { exportNameAsksForNewFile, projectExportFileName } from "@/lib/exportNames";
import { checkLayersOfSolid, enclosingCircleDiameter } from "@/lib/layerCheck";
import { bedOverhangs, shapeBedFootprint } from "@/lib/printBed";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 30, findings 2 to 5: the whole design under the project's name no longer goes into a file linked
 * for one part, the layer check holds a part against a round plate, Arrange on plates packs round bodies left over and
 * leaves hidden bodies and loose holes alone, and a turned body's mesh is measured on a square plate too.
 */

const box = (id: string, x: number, z = 0, width = 20, depth = 10, height = 10, extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id, name: id, kind: "box", color: "#ff0000", x, z, elevation: 0, size: Math.max(width, depth), width, depth, height, rotation: 0, ...extra,
});

describe("Round 30, finding 2: the project's name and a file linked for a part", () => {
  it("asks for a new file when the link was made for a single part or plate", () => {
    // "Pin" exported first: the link is Pin.3mf, asked for as Pin.3mf. Then the whole design as "Gearbox".
    expect(exportNameAsksForNewFile("Gearbox", "Gearbox", "Pin.3mf", "3mf", projectExportFileName("Pin", "3mf"))).toBe(true);
    expect(exportNameAsksForNewFile("Gearbox", "Gearbox", "Gearbox - Lid.stl", "stl", projectExportFileName("Gearbox - Lid", "stl"))).toBe(true);
  });

  it("keeps writing into a link made for the project, also when it was saved under another name in the picker", () => {
    expect(exportNameAsksForNewFile("Gearbox", "Gearbox", "model.stl", "stl", projectExportFileName("Gearbox", "stl"))).toBe(false);
    expect(exportNameAsksForNewFile("gearbox", "Gearbox", "model.stl", "stl", projectExportFileName("Gearbox", "stl"))).toBe(false);
    // Without a remembered request (as before), as the existing tests.
    expect(exportNameAsksForNewFile("Gearbox", "Gearbox", "model.stl")).toBe(false);
    // The part's own name still goes into its link.
    expect(exportNameAsksForNewFile("Pin", "Gearbox", "Pin.3mf", "3mf", projectExportFileName("Pin", "3mf"))).toBe(false);
  });
});

async function runtime() {
  const manifold = await Module();
  manifold.setup();
  return manifold;
}
const kernelPromise = runtime();
const EVERYTHING = [{ id: "part", name: "part", box: { min: [-1000, -1000, -1000] as [number, number, number], max: [1000, 1000, 1000] as [number, number, number] } }];

async function tooLarge(size: [number, number, number], options: Record<string, unknown>, cylinder = false) {
  const kernel = await kernelPromise;
  const made: Array<{ delete?: () => void }> = [];
  const keep = <T extends { delete?: () => void }>(value: T) => (made.push(value), value);
  try {
    const raw = cylinder
      ? keep(kernel.Manifold.cylinder(size[2], size[0] / 2, size[0] / 2, 128, true))
      : keep(kernel.Manifold.cube(size, true));
    const body = keep(keep(raw.translate([0, 0, size[2] / 2])).rotate([-90, 0, 0]));
    const result = checkLayersOfSolid(kernel, body as never, options, EVERYTHING);
    return result.findings.filter((finding) => finding.kind === "tooLarge");
  } finally {
    made.forEach((value) => value.delete?.());
  }
}

describe("Round 30, finding 3: the layer check on a round plate", () => {
  it("measures the smallest circle round points", () => {
    expect(enclosingCircleDiameter([0, 0, 10, 0])).toBeCloseTo(10, 6);
    expect(enclosingCircleDiameter([-90, -90, 90, -90, 90, 90, -90, 90, 0, 0])).toBeCloseTo(180 * Math.SQRT2, 6);
    // An obtuse triangle: the circle on its long side.
    expect(enclosingCircleDiameter([0, 0, 10, 0, 5, 1])).toBeCloseTo(10, 6);
  });

  it("finds a 180 x 180 block too large for a plate 200 across, though it fits the square", async () => {
    const round = await tooLarge([180, 180, 10], { buildVolume: [200, 200, 200], round: true });
    expect(round).toHaveLength(1);
    expect(round[0].value).toBeCloseTo((180 * Math.SQRT2 / 200) * 100, 1);
    expect(await tooLarge([180, 180, 10], { buildVolume: [200, 200, 200] })).toHaveLength(0);
  });

  it("lets a cylinder as wide as the plate and a block that fits the circle pass", async () => {
    expect(await tooLarge([199, 199, 10], { buildVolume: [200, 200, 200], round: true }, true)).toHaveLength(0);
    expect(await tooLarge([140, 140, 10], { buildVolume: [200, 200, 200], round: true })).toHaveLength(0);
    expect(await tooLarge([140, 140, 210], { buildVolume: [200, 200, 200], round: true })).toHaveLength(1);
  });
});

describe("Round 30, finding 4: Arrange on plates", () => {
  const one = { width: 100, depth: 100 };
  const overlaps = (a: WorkplaneShape, b: WorkplaneShape) => {
    const p = shapeBedFootprint(a);
    const q = shapeBedFootprint(b);
    return p.minX < q.maxX - 1e-6 && q.minX < p.maxX - 1e-6 && p.minZ < q.maxZ - 1e-6 && q.minZ < p.maxZ - 1e-6;
  };

  it("packs round a body too large for a plate, which stays where it is", () => {
    // The long bar stays at the plate's back left corner; the small one must not be packed into it.
    const bar = box("bar", -20, -45, 150, 20);
    const small = box("small", 300, 300, 20, 10);
    const packed = packOntoPlates(one, [bar, small], new Set(["bar", "small"]));
    expect(packed.leftOver).toEqual(["bar"]);
    const [stays, moved] = packed.shapes;
    expect(stays).toBe(bar);
    expect(moved.x).not.toBe(300);
    expect(overlaps(stays, moved)).toBe(false);
  });

  it("packs round a body that found no room, without the ones before it standing on it", () => {
    // Only one plate (`onto`), 100 x 100: a 90-deep body fills it, the second 90-deep one finds no room and stays
    // where it lies, on the plate; the small one packed after must not land on top of it.
    const first = box("first", 500, 500, 60, 90);
    const second = box("second", 20, 0, 50, 90);
    const small = box("small", 700, 700, 10, 10);
    const packed = packOntoPlates(one, [first, second, small], new Set(["first", "second", "small"]), { onto: [0] });
    expect(packed.noRoom).toContain("second");
    const byId = new Map(packed.shapes.map((shape) => [shape.id, shape]));
    expect(byId.get("second")).toBe(second);
    for (const id of ["first", "small"]) {
      if (packed.leftOver.includes(id)) continue;
      expect(overlaps(byId.get(id)!, second)).toBe(false);
    }
  });

  it("leaves a hidden body where it is and moves a loose hole with the body it cuts", () => {
    const body = box("body", 300, 0, 30, 30);
    const hole = box("hole", 300, 0, 10, 10, 10, { hole: true });
    const hidden = box("hidden", 600, 0, 20, 20, 10, { hidden: true });
    expect(packedOnItsOwn(body)).toBe(true);
    expect(packedOnItsOwn(hole)).toBe(false);
    expect(packedOnItsOwn(hidden)).toBe(false);
    const packed = packOntoPlates(one, [body, hole, hidden], new Set(["body", "hole", "hidden"]));
    const byId = new Map(packed.shapes.map((shape) => [shape.id, shape]));
    const movedBody = byId.get("body")!;
    expect(movedBody.x).not.toBe(300);
    // Still in the middle of the body.
    expect(byId.get("hole")!.x - movedBody.x).toBeCloseTo(0, 6);
    expect(byId.get("hole")!.z - movedBody.z).toBeCloseTo(0, 6);
    expect(byId.get("hidden")).toBe(hidden);
    expect(packed.leftOver).toEqual([]);
  });
});

describe("Round 30, finding 5: a turned body measured on its mesh on a square plate", () => {
  it("lets a cylinder 180 across turned 45 degrees stand on a 180 x 180 plate", () => {
    const cylinder: WorkplaneShape = { ...box("cyl", 0, 0, 179, 179, 20), kind: "cylinder", rotation: 45 };
    // The turned box reaches about 253 mm across, the cylinder itself 179.
    expect(shapeBedFootprint(cylinder).maxX).toBeGreaterThan(120);
    expect(bedOverhangs([cylinder], 180, 180, 180)).toEqual([]);
  });

  it("measures the height of a tilted ball on its mesh too", () => {
    const ball: WorkplaneShape = { ...box("ball", 0, 0, 100, 100, 100), kind: "sphere", rotationX: 45 };
    expect(bedOverhangs([ball], 300, 300, 105)).toEqual([]);
    expect(bedOverhangs([ball], 300, 300, 90)).toHaveLength(1);
  });

  it("still finds a turned box that does not fit", () => {
    const plank: WorkplaneShape = { ...box("plank", 0, 0, 170, 40, 5), rotation: 45 };
    const overhangs = bedOverhangs([plank], 140, 140);
    expect(overhangs).toHaveLength(1);
    expect(Math.max(overhangs[0].left, overhangs[0].right)).toBeGreaterThan(0);
  });
});
