import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { boundsForShapes, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { lidClosedOnBox } from "@/lib/lidGroup";
import { lidForShapes, lidForSolid, normalizeLidOptions, type LidOptions } from "@/lib/lidTool";
import { sceneShape } from "@/lib/shapeCatalog";
import type { Mat4 } from "manifold-3d";

async function runtime() {
  const manifold = await Module();
  manifold.setup();
  return manifold;
}

type Kernel = Awaited<ReturnType<typeof runtime>>;
type Body = ReturnType<Kernel["Manifold"]["cube"]>;

const FLOOR = 5;

beforeAll(() => setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href));

/** An open box 80 x 60 x 40 with 3 mm walls, standing off the middle and 5 mm up, turned about the vertical by `turn`. */
function openBox(kernel: Kernel, { turn = 0, divider }: { turn?: number; divider?: "x" | "z" } = {}): Body {
  const cavity = kernel.Manifold.cube([74, 40, 54], true).translate([0, 23, 0]);
  let box = kernel.Manifold.cube([80, 40, 60], true).translate([0, 20, 0]).subtract(cavity);
  if (divider) box = box.add(kernel.Manifold.cube(divider === "x" ? [3, 38, 58] : [78, 38, 3], true).translate(divider === "x" ? [10, 21, 0] : [0, 21, 8]));
  return box.rotate([0, turn, 0]).translate([12, FLOOR, -7]);
}

/** An open pot 60 across and 50 high with a 2 mm wall. */
function openPot(kernel: Kernel): Body {
  const outer = kernel.Manifold.cylinder(50, 30, 30, 128).rotate([-90, 0, 0]);
  return outer.subtract(kernel.Manifold.cylinder(50, 28, 28, 128).rotate([-90, 0, 0]).translate([0, 2, 0])).translate([12, FLOOR, -7]);
}

/** The lid as `closed` sets it on the body, and the body with everything Make lid puts onto it and cuts out of it. */
function closedOn(kernel: Kernel, body: Body, given: Partial<LidOptions>) {
  const result = lidForSolid(kernel, body, normalizeLidOptions({ placeOnBox: true, ...given }));
  if ("error" in result) throw new Error(JSON.stringify(result.error));
  if (!result.closed) throw new Error("no place on the box");
  let box = body;
  for (const part of [result.hinge?.knuckles, result.latch?.body, result.screw?.thread, result.bayonet?.lugs, result.tether?.bead, result.gasket?.rim]) if (part) box = box.add(part);
  for (const cut of [result.hinge?.cuts, result.clickBumps?.dimples, result.handle?.notch, result.slide?.cuts, result.gasket?.groove]) if (cut) box = box.subtract(cut);
  return { result, box, lid: result.lid.transform([...result.closed] as Mat4), top: body.boundingBox().max[1] };
}

const BOXES: [string, Partial<LidOptions>, Parameters<typeof openBox>[1]?][] = [
  ["push-in", { type: "plug" }],
  ["cap", { type: "cap" }],
  ["both", { type: "both" }],
  ["flat", { type: "flat" }],
  ["a box standing turned", { type: "plug", handle: "tab" }, { turn: 25 }],
  ["click bumps", { type: "plug", clickBumps: true }],
  ["hinge at the back", { type: "plug", hinge: true }],
  ["hinge at the front", { type: "plug", hinge: true, hingeSide: "front" }],
  ["hinge on the left of a turned box", { type: "plug", hinge: true, hingeSide: "left" }, { turn: 25 }],
  ["hinge in the edge", { type: "plug", hinge: true, hingeStyle: "flush" }],
  ["latches", { type: "plug", latches: 1 }],
  ["stacking top", { type: "plug", stackTop: true }],
  ["slide-in", { type: "slide" }],
  ["slide-in from the left of a turned box", { type: "slide", slideSide: "left" }, { turn: 20 }],
  ["slide-over", { type: "slideOver" }],
  ["two lids side by side", { type: "plug", split: "each" }, { divider: "x" }],
  ["two lids one behind the other", { type: "plug", split: "each" }, { divider: "z" }],
  ["two lids on a turned box", { type: "plug", split: "each" }, { divider: "z", turn: 25 }],
  ["two doors", { type: "plug", split: "doors", hinge: true, hingeSide: "left" }],
];

const POTS: [string, Partial<LidOptions>][] = [
  ["screw", { type: "screw" }],
  ["screw-in", { type: "screwIn" }],
  ["bayonet", { type: "bayonet" }],
  ["bayonet without a detent", { type: "bayonet", bayonetDetent: 0 }],
  ["bayonet inside", { type: "bayonetIn" }],
  ["bayonet inside without a detent", { type: "bayonetIn", bayonetDetent: 0 }],
];

/** Make lid sets the lid on the box as it closes it, to see the fit (Discussion #3069). */
describe("a lid set closed on its box (real Manifold kernel)", () => {
  it.each([
    ...BOXES.map(([name, options, box]) => [name, options, (kernel: Kernel) => openBox(kernel, box)] as const),
    ...POTS.map(([name, options]) => [name, options, openPot] as const),
  ])("%s: sits in its place without cutting into the box", async (_name, options, make) => {
    const kernel = await runtime();
    const { lid, box, top } = closedOn(kernel, make(kernel), options);
    expect(lid.status()).toBe("NoError");
    // Nothing of the lid is in the box: only hairs where faces lie on one another.
    expect(lid.intersect(box).volume()).toBeLessThan(0.5);
    const lidBox = lid.boundingBox();
    const boxBox = box.boundingBox();
    // Over the box, not beside it, and down on its rim or in it.
    expect((lidBox.min[0] + lidBox.max[0]) / 2).toBeGreaterThan(boxBox.min[0] + 20);
    expect((lidBox.min[0] + lidBox.max[0]) / 2).toBeLessThan(boxBox.max[0] - 20);
    expect(lidBox.min[1]).toBeLessThanOrEqual(top + 1e-3);
    expect(lidBox.max[1]).toBeGreaterThan(top - 1e-3);
    // It rests on something: a twentieth of a millimetre lower or, held in a groove or by a thread, with its gap taken up.
    const lowered = [0.05, 0.45].map((by) => lid.translate([0, -by, 0]).intersect(box).volume());
    expect(Math.max(...lowered)).toBeGreaterThan(1);
  });

  it("follows the rim of a box whose top slopes, for a slide-in lid", async () => {
    const kernel = await runtime();
    const cutter = kernel.Manifold.cube([300, 100, 300], true).translate([0, 50, 0]).rotate([0, 0, 12]).translate([12, FLOOR + 30, -7]);
    const { lid, box, result } = closedOn(kernel, openBox(kernel).subtract(cutter), { type: "slide" });
    expect(result.slide!.slope).toBeCloseTo(12, 0);
    expect(lid.intersect(box).volume()).toBeLessThan(0.5);
    const [lidBox, boxBox] = [lid.boundingBox(), box.boundingBox()];
    expect(lidBox.max[1]).toBeLessThan(boxBox.max[1] + 1);
    // Tilted as the rim is, so it takes up its rise.
    expect(lidBox.max[1] - lidBox.min[1]).toBeGreaterThan(12);
  });

  it.each([["one lid", {}], ["two lids", { split: "each" }]] as [string, Partial<LidOptions>][])("takes the clips printed in place on the lid along: %s", async (_name, more) => {
    const kernel = await runtime();
    const { lid, box, result } = closedOn(kernel, openBox(kernel, { divider: "x" }), { type: "plug", latches: 1, latchInPlace: true, ...more });
    const clips = result.latch!.clips!.transform([...result.closed!] as Mat4);
    // They stay on the lid's pins as printed, clear of it, and hang in front of the box, not beside it.
    expect(clips.intersect(lid).volume()).toBeLessThan(0.5);
    const [clipBox, boxBox] = [clips.boundingBox(), box.boundingBox()];
    expect(clipBox.min[0]).toBeGreaterThan(boxBox.min[0]);
    expect(clipBox.max[0]).toBeLessThan(boxBox.max[0]);
    expect(clipBox.max[1]).toBeLessThan(lid.boundingBox().max[1] + 1);
    expect(clipBox.min[1]).toBeGreaterThan(boxBox.min[1]);
    // Down where the box's cheeks hold them, and not in its wall.
    expect(clips.intersect(kernel.Manifold.cube([200, 4, 200], true).translate([0, boxBox.max[1] - 12, 0])).volume()).toBeGreaterThan(1);
    expect(clips.intersect(openBox(kernel)).volume()).toBeLessThan(0.5);
  });

  it("keeps the loose pins of hinged doors beside the box, not turned with the lid", async () => {
    const kernel = await runtime();
    const body = openBox(kernel, { divider: "x" });
    const { result } = closedOn(kernel, body, { type: "plug", split: "doors", hinge: true, hingePrintPin: true });
    const [pin, box] = [result.hinge!.pin!.boundingBox(), body.boundingBox()];
    expect(pin.min[0] > box.max[0] || pin.max[0] < box.min[0] || pin.min[2] > box.max[2] || pin.max[2] < box.min[2]).toBe(true);
    // The half turn that brings a hinge to the box's side is for a lid beside the box, in the editor and its preview alike.
    const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editor).toContain("if (!onItsPlace && hinge && lidTurnsWithHinge(options.hinge, options.hingeSide, options.stackTop))");
    expect(editor).toContain("if (closed || !result.hinge || !lidTurnsWithHinge(asked.hinge, asked.hingeSide, asked.stackTop)) return shown(parts);");
  });

  it("lays the lids of a split box in a row as before when they go beside it", async () => {
    const kernel = await runtime();
    const body = openBox(kernel, { divider: "x" });
    const width = (placeOnBox: boolean) => {
      const result = lidForSolid(kernel, body, normalizeLidOptions({ type: "plug", split: "each", placeOnBox }));
      if ("error" in result) throw new Error(JSON.stringify(result.error));
      const box = result.lid.boundingBox();
      return box.max[0] - box.min[0];
    };
    expect(width(true)).toBeCloseTo(80, 1);
    expect(width(false)).toBeGreaterThan(88);
  });

  it("turns the lid's body, so with its turn set to 0 it lies as it prints", async () => {
    const body = sceneShape({ id: "pot", name: "Pot", kind: "tube", color: "#0a0", x: 12, z: -7, elevation: FLOOR, width: 60, depth: 60, height: 50, wallThickness: 2 } as Parameters<typeof sceneShape>[0]);
    const result = await lidForShapes([body], normalizeLidOptions({ type: "cap", thickness: 2, depth: 6, placeOnBox: true }));
    if (!result.lid) throw new Error(result.error);
    const before = structuredClone(result.lid);
    const lid = lidClosedOnBox(result.lid, result.closed!);
    expect(result.lid).toEqual(before);
    const [on, box] = [boundsForShapes([lid]), boundsForShapes([body])];
    expect((on.minX + on.maxX) / 2).toBeCloseTo(12, 2);
    expect((on.minZ + on.maxZ) / 2).toBeCloseTo(-7, 2);
    expect(on.maxY).toBeCloseTo(box.maxY + 2, 3);
    expect(on.minY).toBeCloseTo(box.maxY - 6, 3);
    expect(Math.abs(lid.rotationX ?? 0)).toBe(180);
    expect({ ...lid, rotation: 0, rotationX: 0, rotationZ: 0, x: 0, z: 0, elevation: 0 }).toEqual({ ...before, rotation: 0, rotationX: 0, rotationZ: 0, x: 0, z: 0, elevation: 0 });
  });
});
