import path from "node:path";
import { pathToFileURL } from "node:url";
import Module from "manifold-3d";
import { describe, expect, it } from "vitest";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { checkLayers, checkLayersOfSolid, type LayerCheckOwner } from "@/lib/layerCheck";
import type { WorkplaneShape } from "@/types/layerling";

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
    return { id: name, name, box: { min: [min[0], min[1], min[2]], max: [max[0], max[1], max[2]] }, volume: body.volume() };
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

  it("names a group for its loose piece, though the group is as large as its frame", async () => {
    const kernel = await kernelPromise;
    const { Manifold } = kernel;
    const frame = Manifold.cube([30, 10, 30]).subtract(Manifold.cube([26, 12, 26]).translate([2, -1, 2]));
    const pin = Manifold.cube([1.1, 8, 1.1]).translate([14, 0, 14]);
    const cube = Manifold.cube([10, 10, 10]);
    const group = Manifold.compose([frame, pin]);
    const far = Manifold.compose([cube.translate([100, 0, 0]), cube.translate([130, 0, 0])]);
    // A group with a cube on either side of the frame: its box holds the pin, and is larger than the frame's.
    const around = Manifold.compose([cube.translate([-30, 0, 0]), cube.translate([50, 0, 25])]);
    for (const other of [far, around]) expect(lines(kernel, { group, other }, ["smallIsland"]).map(({ partName }) => partName)).toEqual(["group"]);
    // The loose piece carries another object and is one part with it, higher than the frame: still the group's pin.
    const table = Manifold.cube([8, 8, 8]).translate([10.5, 8, 10.5]);
    expect(lines(kernel, { group, table }, ["smallIsland"]).map(({ partName }) => partName)).toEqual(["group"]);
    // A pin that is an object of its own is named by itself.
    expect(lines(kernel, { frame, pin, far }, ["smallIsland"]).map(({ partName }) => partName)).toEqual(["pin"]);
  });

  it("names a ball between two layers for its own, not its cage", async () => {
    const kernel = await kernelPromise;
    const { Manifold } = kernel;
    for (const lift of [0.03, 0.07, 0.11, 0.17]) {
      const ball = Manifold.sphere(5.02, 48).translate([10, 8 + lift, 10]);
      const cage = Manifold.cube([20, 16.1, 20]).subtract(Manifold.sphere(5.4, 48).translate([10, 8 + lift, 10]));
      const found = lines(kernel, { ball, cage }, ["overhang", "bridge"]);
      for (const [name, body] of Object.entries({ ball, cage })) expect(found.filter(({ partName }) => partName === name), `${name} ${lift}`).toEqual(lines(kernel, { [name]: body }, ["overhang", "bridge"]));
      // Alone it is the lowest there is and has nothing to float above.
      expect(lines(kernel, { ball, cage }, ["unsupported"]).map(({ partName }) => partName)).toEqual(["ball"]);
    }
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

/*
 * The rule: an object that is as a whole another part (its box and its volume are that part's) is not named for this
 * one; among all others it is the nearest, then the smallest, as ever. So nothing is left out that could hold a piece
 * of the part, and where all of them count, the name is the right one still.
 */
describe("Audit gp33-54: a line is named after the object its place belongs to", () => {
  type Scene = { bodies: Record<string, Body>; named: Record<string, string[]> };
  const frame = ({ Manifold }: Kernel, width: number, height: number, at = 0) => Manifold.cube([width, height, width]).subtract(Manifold.cube([width - 4, height + 2, width - 4]).translate([2, -1, 2])).translate([at, 0, at]);
  const pin = ({ Manifold }: Kernel, x: number, z = x) => Manifold.cube([1.1, 8, 1.1]).translate([x, 0, z]);
  const group = ({ Manifold }: Kernel, ...bodies: Body[]) => Manifold.compose(bodies);
  const ball = ({ Manifold }: Kernel, up = 0) => Manifold.sphere(5, 48).translate([10, 8 + up, 10]);
  const cage = ({ Manifold }: Kernel, up = 0) => Manifold.cube([20, 16, 20]).subtract(Manifold.sphere(5.3, 48).translate([10, 8, 10])).translate([0, up, 0]);
  const hanging = ["overhang", "bridge", "unsupported"];
  const scenes: Record<string, (kernel: Kernel) => Scene> = {
    "a ball in its cage": (k) => ({ bodies: { ball: ball(k), cage: cage(k) }, named: { overhang: ["ball", "cage"], unsupported: ["ball"] } }),
    "a ball in its cage on a base": (k) => ({ bodies: { ball: ball(k, 2), cage: cage(k, 2), base: k.Manifold.cube([30, 2, 30]) }, named: { overhang: ["ball", "cage"], unsupported: ["ball"] } }),
    "a ball in a cage made of two halves": (k) => ({ bodies: { ball: ball(k), left: k.Manifold.cube([10, 16, 20]).intersect(cage(k)), right: k.Manifold.cube([10, 16, 20]).translate([10, 0, 0]).intersect(cage(k)) }, named: { unsupported: ["ball"] } }),
    "a group of a ball and its cage beside a post": (k) => ({ bodies: { group: group(k, cage(k), ball(k)), post: k.Manifold.cube([5, 20, 5]).translate([20.5, 0, 0]) }, named: { overhang: ["group"], unsupported: ["group"] } }),
    "a pin in its frame": (k) => ({ bodies: { group: group(k, frame(k, 30, 10), pin(k, 14)) }, named: { smallIsland: ["group"] } }),
    "a pin and its frame, two objects": (k) => ({ bodies: { frame: frame(k, 30, 10), pin: pin(k, 14) }, named: { smallIsland: ["pin"] } }),
    "a pin in its frame that carries a table": (k) => ({ bodies: { group: group(k, frame(k, 30, 10), pin(k, 14)), table: k.Manifold.cube([8, 8, 8]).translate([10.5, 8, 10.5]) }, named: { smallIsland: ["group"] } }),
    "a group in a group, each with a pin": (k) => ({ bodies: { outer: group(k, frame(k, 50, 12), pin(k, 40)), inner: group(k, frame(k, 24, 10, 6), pin(k, 17)) }, named: { smallIsland: ["inner", "outer"] } }),
    "a group in a group, the inner pin carries a table": (k) => ({ bodies: { outer: group(k, frame(k, 50, 12), pin(k, 40)), inner: group(k, frame(k, 24, 10, 6), pin(k, 17)), table: k.Manifold.cube([6, 6, 6]).translate([14.5, 8, 14.5]) }, named: { smallIsland: ["inner", "outer"] } }),
    "a ledge of a loose piece close under what it carries": (k) => {
      const post = k.Manifold.cube([3, 7.6, 3]).translate([12, 0, 13]).add(k.Manifold.cube([5, 0.6, 3]).translate([15, 7, 13]));
      return { bodies: { group: group(k, frame(k, 30, 10), post), cap: k.Manifold.cube([10, 6, 5]).translate([11, 7.6, 12]) }, named: { unsupported: ["cap", "group"] } };
    },
  };
  /** A group with a cube on either side: its box holds everything, and nothing of it is near. */
  const around = ({ Manifold }: Kernel) => group({ Manifold } as Kernel, Manifold.cube([10, 10, 10]).translate([-30, 0, 0]), Manifold.cube([10, 10, 10]).translate([60, 0, 50]));

  it.each(Object.keys(scenes).flatMap((name) => [[name, "alone"], [name, "with a far group on both sides"]] as const))("%s, %s", async (name, company) => {
    const kernel = await kernelPromise;
    const { bodies, named } = scenes[name](kernel);
    const found = lines(kernel, company === "alone" ? bodies : { ...bodies, around: around(kernel) }, [...hanging, "smallIsland"]);
    const names = (kind: string) => [...new Set(found.filter((line) => line.kind === kind).map(({ partName }) => partName))].sort();
    for (const [kind, right] of Object.entries(named)) expect(names(kind), kind).toEqual(right);
    expect(found.map(({ partName }) => partName)).not.toContain("around");
  });

  it("knows the volume of each object of a design, also far from the middle and large", async () => {
    const kernel = await kernelPromise;
    setManifoldAssetBase(`${pathToFileURL(path.resolve(__dirname, "../../node_modules/manifold-3d")).href}/`);
    const shape = (id: string, body: Body) => {
      const { min, max } = body.boundingBox();
      const mesh = body.getMesh();
      const middle = [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2];
      const positions = [...mesh.triVerts].flatMap((vertex) => [0, 1, 2].map((axis) => mesh.vertProperties[vertex * mesh.numProp + axis] - middle[axis]));
      const [width, height, depth] = [0, 1, 2].map((axis) => max[axis] - min[axis]);
      return {
        id, name: id, kind: "mesh", color: "#888888", x: middle[0], z: middle[2], elevation: middle[1], rotation: 0, size: width, width, depth, height, locked: false, hidden: false,
        importedMesh: { positions, baseWidth: width, baseHeight: height, baseDepth: depth, triangleCount: positions.length / 9, sourceFormat: "stl" },
      } as unknown as WorkplaneShape;
    };
    // The large pair keeps the narrow gap: scaled with the bodies, the box alone would tell the parts apart.
    const large = kernel.Manifold.sphere(40, 64).translate([80, 64, 80]);
    const largeCage = kernel.Manifold.cube([160, 128, 160]).subtract(kernel.Manifold.sphere(40.3, 64).translate([80, 64, 80]));
    for (const [size, away, inner, outer] of [[1, 0, ball(kernel), cage(kernel)], [1, 333.3, ball(kernel), cage(kernel)], [8, 777.7, large, largeCage]] as const) {
      const turned = (body: Body) => body.rotate([0, 33, 0]).translate([away, 0, -away]);
      const { findings } = await checkLayers([shape("ball", turned(inner)), shape("cage", turned(outer))]);
      const names = (kind: string) => [...new Set(findings.filter((line) => line.kind === kind).map(({ partName }) => partName))].sort();
      expect(names("overhang"), `${size} ${away}`).toEqual(["ball", "cage"]);
      expect(names("unsupported"), `${size} ${away}`).toEqual(["ball"]);
    }
  });
});
