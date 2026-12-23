import Module from "manifold-3d";
import { describe, expect, it } from "vitest";
import { checkLayersOfSolid, type LayerCheckOwner } from "@/lib/layerCheck";

/*
 * Findings of two parts that stand less than a millimetre apart ran together in one line of the print analysis, with
 * the name of one of them. Each part has a line of its own, with what it has on its own.
 */

const kernelPromise = (async () => {
  const kernel = await Module();
  kernel.setup();
  return kernel;
})();
type Kernel = Awaited<typeof kernelPromise>;
type Body = ReturnType<Kernel["Manifold"]["cube"]>;

function lines(kernel: Kernel, bodies: Record<string, Body>, kinds: string[]) {
  const owners: LayerCheckOwner[] = Object.entries(bodies).map(([name, body]) => {
    const { min, max } = body.boundingBox();
    return { id: name, name, box: { min: [min[0], min[1], min[2]], max: [max[0], max[1], max[2]] } };
  });
  const all = Object.values(bodies);
  return checkLayersOfSolid(kernel, all.length > 1 ? kernel.Manifold.union(all) : all[0], {}, owners).findings
    .filter(({ kind }) => kinds.includes(kind))
    .map(({ kind, partName, partIds, value, areaMm2, layerFrom, layerTo, box }) => ({ kind, partName, partIds, value: +value!.toFixed(2), area: +areaMm2.toFixed(1), layerFrom, layerTo, left: +box.min[0].toFixed(2), right: +box.max[0].toFixed(2) }))
    .sort((a, b) => a.kind.localeCompare(b.kind) || a.partName.localeCompare(b.partName) || a.layerFrom! - b.layerFrom!);
}
/** Each on its own, put together: what the lines of all of them have to be. */
const each = (kernel: Kernel, bodies: Record<string, Body>, kinds: string[]) => Object.entries(bodies)
  .flatMap(([name, body]) => lines(kernel, { [name]: body }, kinds))
  .sort((a, b) => a.kind.localeCompare(b.kind) || a.partName.localeCompare(b.partName) || a.layerFrom! - b.layerFrom!);

/** A block whose right side leans out by `degrees`, `depth` deep. */
const leaning = (kernel: Kernel, degrees: number, height = 10) => {
  const reach = height * Math.tan((degrees * Math.PI) / 180);
  return new kernel.CrossSection([[[0, 0], [8, 0], [8 + reach, height], [0, height]]], "Positive").extrude(20);
};

describe("Audit gp33-54: the print analysis has a line for each part, however close they stand", () => {
  it.each([0.3, 0.8])("two overhangs %s mm apart", async (gap) => {
    const kernel = await kernelPromise;
    // Back to back: the leaning sides look at each other.
    const left = leaning(kernel, 50);
    const right = leaning(kernel, 65).mirror([1, 0, 0]);
    const bodies = { left, right: right.translate([left.boundingBox().max[0] - right.boundingBox().min[0] + gap, 0, 0]) };
    const found = lines(kernel, bodies, ["overhang"]);
    expect(found).toHaveLength(2);
    expect(found.map(({ partName }) => partName)).toEqual(["left", "right"]);
    expect(found).toEqual(each(kernel, bodies, ["overhang"]));
  });

  it.each([0.3, 0.8])("two thin walls and two pins %s mm apart", async (gap) => {
    const kernel = await kernelPromise;
    const { Manifold } = kernel;
    const walls = { one: Manifold.cube([0.6, 10, 20]), two: Manifold.cube([0.5, 6, 20]).translate([0.6 + gap, 0, 0]) };
    expect(lines(kernel, walls, ["thinWall"])).toEqual(each(kernel, walls, ["thinWall"]));
    expect(lines(kernel, walls, ["thinWall"])).toHaveLength(2);
    const pins = { one: Manifold.cube([1.2, 10, 1.2]), two: Manifold.cube([1, 6, 1]).translate([1.2 + gap, 0, 0]) };
    expect(lines(kernel, pins, ["smallIsland"])).toEqual(each(kernel, pins, ["smallIsland"]));
    expect(lines(kernel, pins, ["smallIsland"])).toHaveLength(2);
  });

  it("a part inside another's box, seen from above: a thin ring round a thin tube", async () => {
    const kernel = await kernelPromise;
    const { Manifold } = kernel;
    const tube = (radius: number, wall: number, height: number) => Manifold.cylinder(height, radius, radius, 64).subtract(Manifold.cylinder(height + 2, radius - wall, radius - wall, 64).translate([0, 0, -1])).rotate([-90, 0, 0]);
    const bodies = { inner: tube(8, 0.6, 12), outer: tube(9, 0.5, 6) };
    const found = lines(kernel, bodies, ["thinWall"]);
    expect(found.map(({ partName }) => partName)).toEqual(["inner", "outer"]);
    expect(found).toEqual(each(kernel, bodies, ["thinWall"]));
  });

  it("a ball in its cage: each named for what is its own", async () => {
    const kernel = await kernelPromise;
    const { Manifold } = kernel;
    const ball = Manifold.sphere(5, 48).translate([10, 8, 10]);
    const cage = Manifold.cube([20, 16, 20]).subtract(Manifold.sphere(5.3, 48).translate([10, 8, 10]));
    const found = lines(kernel, { ball, cage }, ["overhang", "bridge"]);
    expect(found.filter(({ partName }) => partName === "ball")).toEqual(lines(kernel, { ball }, ["overhang", "bridge"]));
    expect(found.filter(({ partName }) => partName === "cage")).toEqual(lines(kernel, { cage }, ["overhang", "bridge"]));
    expect(new Set(found.map(({ partName }) => partName))).toEqual(new Set(["ball", "cage"]));
  });

  it("keeps the lines of one part as they are without a neighbour, and names an object on a part by itself", async () => {
    const kernel = await kernelPromise;
    const { Manifold } = kernel;
    // An arm begins on a post that leaned out right up to it: one part, one overhang, as without a neighbour.
    const post = leaning(kernel, 50, 5).add(Manifold.cube([8, 5, 20]).translate([0, 5, 0])).add(leaning(kernel, 55, 4).translate([5, 5, 0]));
    const besides = { post, wall: Manifold.cube([3, 12, 20]).translate([post.boundingBox().max[0] + 0.3, 0, 0]) };
    expect(lines(kernel, besides, ["overhang"])).toEqual(lines(kernel, { post }, ["overhang"]));
    // A block, a leaning body touching it, and a third part a gap away: the line names the leaning body.
    const block = Manifold.cube([30, 1, 20]);
    const bodies = { block, knob: leaning(kernel, 60, 6).translate([2, 1, 0]), other: Manifold.cube([5, 9, 20]).translate([30.4, 0, 0]) };
    expect(lines(kernel, bodies, ["overhang"]).map(({ partName }) => partName)).toEqual(["knob"]);
  });
});
