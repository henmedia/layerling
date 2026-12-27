import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import Module from "manifold-3d";
import { describe, expect, it } from "vitest";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { checkLayers, checkLayersOfSolid, type LayerCheckOptions } from "@/lib/layerCheck";
import { supportRibMark } from "@/lib/supportRibMark";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The layer check holds each part against itself: the one printed beside it a gap apart carries nothing, only what lies
 * directly under with less than a layer of air. Findings of parts printed in place are those each has on its own.
 */

const kernelPromise = (async () => {
  const kernel = await Module();
  kernel.setup();
  return kernel;
})();
type Kernel = Awaited<typeof kernelPromise>;
type Body = ReturnType<Kernel["Manifold"]["cube"]>;

const REACH = ["unsupported", "overhang", "bridge"];
/** What a layer has over the one below it, in the scene's frame (y up): kind, degrees or mm, layers and area. */
function reaching(kernel: Kernel, bodies: Body[], options: Partial<LayerCheckOptions> = {}, ribs: Array<[Body, Body]> = []) {
  const result = checkLayersOfSolid(kernel, bodies.length > 1 ? kernel.Manifold.union(bodies) : bodies[0], options, [], {}, [], [], ribs);
  return result.findings.filter(({ kind }) => REACH.includes(kind))
    .map(({ kind, value, layerFrom, layerTo, areaMm2 }) => ({ kind, value: +value!.toFixed(2), layerFrom, layerTo, area: +areaMm2.toFixed(1) }))
    .sort((a, b) => a.layerFrom! - b.layerFrom!);
}

/** A slab leaning `degrees` from the vertical, and the block that fills the room under it up to `gap` mm. */
function slope(kernel: Kernel, degrees: number, gap: number): [Body, Body] {
  const reach = 10 * Math.tan((degrees * Math.PI) / 180);
  const off = 8 + gap / Math.cos((degrees * Math.PI) / 180);
  const wall = (profile: Array<[number, number]>) => new kernel.CrossSection([profile], "Positive").extrude(20);
  return [wall([[0, 0], [8, 0], [8 + reach, 10], [reach, 10]]), wall([[off, 0], [off + 30, 0], [off + 30, 10], [off + reach, 10]])];
}

describe("the layer check with parts printed in place (gp33-40)", () => {
  it("reports a slope for what it is, whatever stands beside it", async () => {
    const kernel = await kernelPromise;
    for (const degrees of [50, 60, 70]) {
      const alone = reaching(kernel, [slope(kernel, degrees, 1)[0]]);
      expect(alone).toHaveLength(1);
      expect(alone[0].kind).toBe("overhang");
      expect(Math.abs(alone[0].value - degrees)).toBeLessThan(0.02);
      for (const gap of [0.2, 0.3, 0.4, 0.8]) expect(reaching(kernel, slope(kernel, degrees, gap)), `${degrees} degrees, ${gap} mm`).toEqual(alone);
    }
    // A low block under the slope whose box, seen from above, holds the place a layer reaches out to, not what is below it.
    const [slab] = slope(kernel, 60, 1);
    const block = kernel.Manifold.cube([12, 3.5, 20]).translate([14.9, 0, 0]);
    expect(reaching(kernel, [slab, block])).toEqual(reaching(kernel, [slab]));
    // Turned round, so the block is the first of the two.
    const turned = [slab, block].map((body) => body.mirror([1, 0, 0]));
    expect(reaching(kernel, turned)).toEqual(reaching(kernel, [turned[0]]));
  });

  it("still lets a support carry what it lies directly under", async () => {
    const kernel = await kernelPromise;
    const { Manifold } = kernel;
    // Touching along the slope, and nearer to it than a layer is high.
    expect(reaching(kernel, slope(kernel, 60, 0))).toEqual([]);
    expect(reaching(kernel, slope(kernel, 60, 0.05))).toEqual([]);
    // A shelf on a post, a block under it: with less than a layer of air the block carries it, with a layer it does not.
    const shelf = (air: number) => [
      Manifold.cube([4, 10 + air, 20]).add(Manifold.cube([30, 4, 20]).translate([0, 10 + air, 0])),
      Manifold.cube([25.6, 10, 20]).translate([4.3, 0, 0]),
    ];
    expect(reaching(kernel, shelf(0.05))).toEqual([]);
    expect(reaching(kernel, shelf(0.25))).toMatchObject([{ kind: "unsupported" }]);
  });

  it("finds on a ball in its socket and in a closed cage what the ball has on its own", async () => {
    const kernel = await kernelPromise;
    const { Manifold } = kernel;
    const ball = Manifold.sphere(5, 48).translate([10, 8, 10]);
    const alone = reaching(kernel, [ball]);
    expect(alone.map(({ kind }) => kind)).toEqual(["overhang"]);
    const socket = Manifold.cube([20, 9, 20]).subtract(Manifold.sphere(5.3, 48).translate([10, 8, 10]));
    expect(reaching(kernel, [socket])).toEqual([]);
    // Off the plate it begins with nothing under it, as each part does that starts over another.
    const inSocket = reaching(kernel, [ball, socket]);
    expect(inSocket[0]).toMatchObject({ kind: "unsupported", value: 90 });
    expect(inSocket.slice(1)).toEqual(alone);
    // Closed all round: the hollow is no body the ball touches, and its own ceiling is found too.
    const cage = Manifold.cube([20, 16, 20]).subtract(Manifold.sphere(5.3, 48).translate([10, 8, 10]));
    const inCage = reaching(kernel, [ball, cage]);
    expect(inCage[0]).toEqual(inSocket[0]);
    expect(inCage.slice(1)).toEqual([...alone, ...reaching(kernel, [cage])]);
    expect(inCage).toHaveLength(3);
  });

  it("measures a flat arm from its own part, not from one it comes near", async () => {
    const kernel = await kernelPromise;
    const { Manifold } = kernel;
    const arm = Manifold.cube([4, 10, 10]).add(Manifold.cube([12, 2, 10]).translate([0, 8, 0]));
    const alone = reaching(kernel, [arm]);
    expect(alone).toMatchObject([{ kind: "unsupported" }]);
    for (const off of [0.3, 3]) expect(reaching(kernel, [arm, Manifold.cube([4, 10, 10]).translate([12 + off, 0, 0])]), `${off} mm`).toEqual(alone);
  });

  it("counts parts that touch as one, and frees all it made", async () => {
    const kernel = await kernelPromise;
    const { Manifold } = kernel;
    const [slab, under] = slope(kernel, 60, 0.01);
    expect(reaching(kernel, [slab, under])).toEqual([]);
    // A bar between two posts on one foot, a hair off both: a short bridge, no bar in the air. With a real gap it is one.
    const bar = (gap: number) => [
      Manifold.cube([14, 2, 5]), Manifold.cube([5, 10, 5]), Manifold.cube([5, 10, 5]).translate([9, 0, 0]), Manifold.cube([4 - 2 * gap, 2, 5]).translate([5 + gap, 8, 0]),
    ];
    expect(reaching(kernel, bar(0.01))).toEqual([]);
    expect(reaching(kernel, bar(0.15))).toMatchObject([{ kind: "unsupported", value: 90 }]);
    const live = new Set<unknown>();
    const undo: Array<() => void> = [];
    let depth = 0;
    const [solids, sections] = [kernel.Manifold, kernel.CrossSection].map((Class) => Object.getPrototypeOf(Class.prototype) as Record<string, (...args: unknown[]) => unknown>);
    for (const [owner, names] of [
      [solids, ["transform", "decompose", "slice", "subtract", "intersect"]], [kernel.Manifold, ["union", "compose", "ofMesh"]],
      [sections, ["offset", "subtract", "intersect", "add", "decompose", "simplify"]], [kernel.CrossSection, ["ofPolygons", "compose"]],
    ] as unknown as Array<[Record<string, (...args: unknown[]) => unknown>, string[]]>) {
      for (const name of names) {
        const real = owner[name];
        owner[name] = function (this: unknown, ...args: unknown[]) {
          depth += 1;
          try {
            const made = real.apply(this, args);
            if (depth === 1) for (const one of Array.isArray(made) ? made : [made]) live.add(one);
            return made;
          } finally {
            depth -= 1;
          }
        };
        undo.push(() => {
          owner[name] = real;
        });
      }
    }
    let base = solids;
    while (!Object.hasOwn(base, "delete")) base = Object.getPrototypeOf(base);
    const free = base.delete;
    base.delete = function (this: unknown) {
      live.delete(this);
      return free.apply(this);
    };
    undo.push(() => {
      base.delete = free;
    });
    try {
      const cage = Manifold.cube([20, 20, 20]).subtract(Manifold.cube([14, 14, 14]).translate([3, 2, 3]));
      const whole = Manifold.union([cage, Manifold.sphere(5, 24).translate([10, 8, 10]), ...slope(kernel, 60, 0.3).map((body) => body.translate([40, 0, 0]))]);
      live.clear();
      expect(checkLayersOfSolid(kernel, whole, { layerHeight: 0.5 }).findings.length).toBeGreaterThan(1);
      expect(live.size).toBe(0);
    } finally {
      undo.forEach((back) => back());
    }
  });

  it("joins a rib only with the shell it holds, not with all of a body of several", async () => {
    const kernel = await kernelPromise;
    const { Manifold } = kernel;
    const ball = Manifold.sphere(5, 48).translate([10, 8, 10]);
    const socket = Manifold.cube([20, 9, 20]).subtract(Manifold.sphere(5.3, 48).translate([10, 8, 10]));
    const rib = Manifold.cube([3, 6, 3]).translate([20.3, 0, 8]);
    const bodies = [ball, socket, rib];
    expect(reaching(kernel, bodies, {}, [[rib, Manifold.union([ball, socket])]])).toEqual(reaching(kernel, bodies));
    // The one it holds it still carries, whichever of the two shells comes first.
    const [slab, under] = slope(kernel, 60, 0.2);
    for (const x of [-10, 70]) {
      const other = Manifold.cube([5, 5, 5]).translate([x, 0, 0]);
      expect(reaching(kernel, [slab, under, other], {}, [[under, Manifold.union([slab, other])]])).toEqual([]);
    }
  });

  it("takes the design as a whole when the kernel cannot join a set of parts, or with more than 3,000", async () => {
    const kernel = await kernelPromise;
    const { Manifold } = kernel;
    const whole = Manifold.union(slope(kernel, 60, 0.3));
    const real = Manifold.union;
    let joined = 0;
    (Manifold as unknown as { union: unknown }).union = () => {
      joined += 1;
      return Manifold.cube([1, 1, 1]).translate([Number.NaN, 0, 0]);
    };
    try {
      // As the whole was always held: the neighbour takes a little off the 60 degrees, but the finding is there.
      const [found] = reaching(kernel, [whole]);
      expect(found?.kind).toBe("overhang");
      expect(Math.abs(found.value - 56.3)).toBeLessThan(0.1);
    } finally {
      Manifold.union = real;
    }
    expect(joined).toBeGreaterThan(0);
    const many = Manifold.compose(Array.from({ length: 3002 }, (_, index) => Manifold.cube([1, 0.4, 1]).translate([(index % 60) * 1.01, 0, Math.floor(index / 60) * 1.01])));
    const owner = Object.getPrototypeOf(Manifold.prototype) as { minGap: (...args: unknown[]) => number };
    const measure = owner.minGap;
    let measured = 0;
    owner.minGap = function (this: unknown, ...args: unknown[]) {
      measured += 1;
      return measure.apply(this, args);
    };
    try {
      expect(checkLayersOfSolid(kernel, many, {}).layers).toHaveLength(2);
    } finally {
      owner.minGap = measure;
    }
    expect(measured).toBe(0);
  }, 60_000);

  it("lets a support rib carry its part across the gap it stands off", async () => {
    const kernel = await kernelPromise;
    setManifoldAssetBase(`${pathToFileURL(path.resolve(__dirname, "../../node_modules/manifold-3d")).href}/`);
    const [slab, under] = slope(kernel, 60, 0.2);
    const shape = (id: string, body: Body, patch: Partial<WorkplaneShape> = {}) => {
      const { min, max } = body.boundingBox();
      const mesh = body.getMesh();
      const middle = [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2];
      const positions = [...mesh.triVerts].flatMap((vertex) => [0, 1, 2].map((axis) => mesh.vertProperties[vertex * mesh.numProp + axis] - middle[axis]));
      const [width, height, depth] = [0, 1, 2].map((axis) => max[axis] - min[axis]);
      return {
        id, name: id, kind: "mesh", color: "#888888", x: middle[0], z: middle[2], elevation: 0, rotation: 0, size: width, width, depth, height, locked: false, hidden: false,
        importedMesh: { positions, baseWidth: width, baseHeight: height, baseDepth: depth, triangleCount: positions.length / 9, sourceFormat: "stl" }, ...patch,
      } as unknown as WorkplaneShape;
    };
    const kinds = async (shapes: WorkplaneShape[]) => (await checkLayers(shapes)).findings.map(({ kind }) => kind).filter((kind) => REACH.includes(kind));
    expect(await kinds([shape("part", slab), shape("neighbour", under)])).toEqual(["overhang"]);
    expect(await kinds([shape("part", slab), shape("rib", under, supportRibMark("part"))])).toEqual([]);
    expect(await kinds([shape("part", slab), shape("rib", under, supportRibMark("other"))])).toEqual(["overhang"]);
  });

  it("says so in the MCP tool and the guide", () => {
    const read = (file: string) => readFileSync(path.resolve(__dirname, "../..", file), "utf8");
    const tools = read("scripts/layerling-mcp-tools.mjs");
    const at = tools.indexOf('"layerling_check_layers"');
    expect(at).toBeGreaterThan(-1);
    expect(tools.slice(at, at + 3000)).toContain("held against itself");
    expect(read("docs/guide/en/11-printing.md")).toContain("held against itself");
    expect(read("docs/guide/de/11-printing.md")).toContain("nur an sich selbst gemessen");
    // Grouped, a rib with a gap in its bridges is no longer known as one.
    expect(tools.slice(at, at + 3000)).toContain("loose or bundled");
    expect(read("docs/guide/en/11-printing.md")).toContain("a support rib, loose or bundled with its part");
    expect(read("docs/guide/de/11-printing.md")).toContain("eine Stützrippe, lose oder mit ihrem Teil gebündelt");
  });
});
