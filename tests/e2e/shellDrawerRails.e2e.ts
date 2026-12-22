import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import Module from "manifold-3d";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import type { ShellSide } from "@/types/layerling";
import { shellSolid } from "@/lib/cadShell";
import { shellRailsSolid, type ShellRailRequest } from "@/lib/cadShellRails";
import { SHELL_INSERT_FRONT, SHELL_INSERT_FRONT_GAP, SHELL_INSERT_FRONT_KINDS, SHELL_INSERT_KNOB_KINDS, SHELL_INSERT_PLAY, shellInsertForSolids } from "@/lib/shellInsert";
import { RAILS_NEED_SIDE_MESSAGE, RAILS_NO_ROOM_MESSAGE, SHELL_RAIL_CLEAR, SHELL_RAIL_GUIDE, SHELL_RAIL_KINDS, SHELL_RAIL_LIFT, shellRailMaxSize } from "@/lib/shellRailLimits";

/* The rails, fronts and handles of a drawer (Discussion #2953), with both real kernels. */

async function runtime() {
  const manifold = await Module();
  manifold.setup();
  return manifold;
}

type Kernel = Awaited<ReturnType<typeof runtime>>;
type Body = ReturnType<Kernel["Manifold"]["cube"]>;

const WIDTH = 100;
const HEIGHT = 40;
const DEPTH = 70;
const WALL = 2;

describe("a drawer on rails (Discussion #2953)", () => {
  let cad: OcctKernel;
  let kernel: Kernel;

  beforeAll(async () => {
    cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
    kernel = await runtime();
  });

  /** A block 100 wide, 40 high and 70 deep, y up, its middle on the origin; `radius` rounds its upright edges. */
  function block(radius = 0, height = HEIGHT): ShapeHandle {
    const sharp = cad.makeBox(WIDTH, DEPTH, height);
    const edges = radius ? cad.getSubShapes(sharp, "edge").filter((edge) => {
      const box = cad.getBoundingBox(edge, false);
      return box.zmax - box.zmin > height / 2;
    }) : [];
    const solid = edges.length ? cad.fillet(sharp, edges, radius) : sharp;
    return cad.translate(cad.transform(solid, [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0]), -WIDTH / 2, 0, DEPTH / 2);
  }

  function meshed(shape: ShapeHandle): Body {
    const mesh = cad.meshShape(shape, { linearDeflection: 0.01, angularDeflection: 0.1 });
    const welded = new kernel.Mesh({ numProp: 3, vertProperties: new Float32Array(mesh.positions), triVerts: new Uint32Array(mesh.indices) });
    welded.merge();
    const body = new kernel.Manifold(welded);
    expect(body.status()).toBe("NoError");
    return body;
  }

  function boxWith(rails: ShellRailRequest | null, openings: ShellSide[], original = block()) {
    const hollow = shellSolid(cad, original, WALL, openings);
    const solid = rails ? shellRailsSolid(cad, original, hollow, rails, openings) : hollow;
    expect(cad.isValid(solid)).toBe(true);
    return { solid, body: meshed(solid) };
  }

  type Options = NonNullable<Parameters<typeof shellInsertForSolids>[3]>;
  function drawerFor(body: Body, options: Options = {}) {
    const result = shellInsertForSolids(kernel, body, body, { plain: true, ...options });
    if ("error" in result) throw new Error(result.error);
    const drawer = result.insert as Body;
    expect(drawer.status()).toBe("NoError");
    expect(drawer.decompose()).toHaveLength(1);
    return { ...result, drawer };
  }

  /** How much of the box the drawer runs into on its way out, in mm³. */
  function inTheWay(drawer: Body, body: Body, [dx, dz]: [number, number] = [0, 1]) {
    let most = 0;
    for (let out = 0; out <= DEPTH; out += 2) most = Math.max(most, drawer.translate([dx * out, 0, dz * out]).intersect(body).volume());
    return most;
  }

  for (const kind of SHELL_RAIL_KINDS) {
    for (const openings of [["front"], ["top", "front"], ["left"], ["back"]] as ShellSide[][]) {
      it(`slides out freely on rails ${kind}, open at ${openings.join(" and ")}`, () => {
        const { solid, body } = boxWith({ kind, size: 4 }, openings);
        // The rails lie inside the box: its outside stays as it was.
        const bounds = cad.getBoundingBox(solid, false);
        expect([bounds.xmin, bounds.xmax, bounds.ymin, bounds.ymax, bounds.zmin, bounds.zmax].map((value) => Math.round(value * 1000) / 1000)).toEqual([-50, 50, 0, 40, -35, 35]);
        const { drawer, side } = drawerFor(body, { rails: kind, railSize: 4 });
        expect(side).toBe(openings.at(-1));
        const way: [number, number] = side === "front" ? [0, 1] : side === "back" ? [0, -1] : [-1, 0];
        expect(inTheWay(drawer, body, way)).toBeLessThan(0.05);
        // It rests on the rails, off the floor: a little lower it runs into them, all along.
        expect(drawer.boundingBox().min[1]).toBeCloseTo(WALL + (kind === "under" ? SHELL_RAIL_LIFT : SHELL_RAIL_CLEAR), 1);
        expect(drawer.translate([0, -0.2, 0]).intersect(body).volume()).toBeGreaterThan(20);
        // And it is kept straight: moved sideways by more than the play it touches.
        const aside = SHELL_INSERT_PLAY + 0.2;
        expect(drawer.translate(way[0] ? [0, 0, aside] : [aside, 0, 0]).intersect(body).volume()).toBeGreaterThan(5);
      });
    }
  }

  it("leaves the guides room beside a drawer on rails under it, with straight walls", () => {
    const { body } = boxWith({ kind: "under", size: 4 }, ["top", "front"]);
    const { drawer } = drawerFor(body, { rails: "under", railSize: 4 });
    const bounds = drawer.boundingBox();
    expect(bounds.max[0] - bounds.min[0]).toBeCloseTo(WIDTH - 2 * WALL - 2 * SHELL_RAIL_GUIDE - 2 * SHELL_INSERT_PLAY, 1);
    const at = (y: number) => drawer.rotate([90, 0, 0]).slice(y).bounds();
    expect(at(6).max[0]).toBeCloseTo(at(30).max[0], 3);
  });

  it("fits a rounded box, whose mouth is narrower than its inside", () => {
    for (const kind of SHELL_RAIL_KINDS) {
      const { body } = boxWith({ kind, size: 4 }, ["front"], block(8));
      const { drawer } = drawerFor(body, { rails: kind, railSize: 4, front: "flat" });
      expect(inTheWay(drawer, body)).toBeLessThan(0.05);
      expect(drawer.translate([0, -0.2, 0]).intersect(body).volume()).toBeGreaterThan(20);
    }
  });

  it("fits a box that stands turned on the plate", () => {
    for (const kind of SHELL_RAIL_KINDS) {
      for (const degrees of [30, -20, 110]) {
        const angle = (degrees * Math.PI) / 180;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        // Turned the way the kernel's frame counts, against the editor's.
        const original = cad.transform(block(), [cos, 0, -sin, 0, 0, 1, 0, 0, sin, 0, cos, 0]);
        const { body } = boxWith({ kind, size: 4, angle: -degrees }, ["front"], original);
        const { drawer } = drawerFor(body, { rails: kind, railSize: 4, front: "frame", knob: "bow" });
        const near = ((degrees + 45) % 90 + 90) % 90 - 45;
        const way: [number, number] = [-Math.sin((near * Math.PI) / 180), Math.cos((near * Math.PI) / 180)];
        expect(inTheWay(drawer, body, way)).toBeLessThan(0.1);
        expect(drawer.translate([0, -0.2, 0]).intersect(body).volume()).toBeGreaterThan(20);
      }
    }
  });

  it("follows a drawer set lower, and takes the largest rails there is room for", () => {
    for (const kind of SHELL_RAIL_KINDS) {
      const tall = 15 + (kind === "under" ? SHELL_RAIL_LIFT : SHELL_RAIL_CLEAR);
      const size = shellRailMaxSize(kind, tall, WIDTH - 2 * WALL);
      expect(size).toBeGreaterThan(4);
      const { body } = boxWith({ kind, size, height: 15 }, ["top", "front"]);
      const { drawer, height } = drawerFor(body, { rails: kind, railSize: size, height: 15 });
      expect(height).toBeCloseTo(15, 1);
      expect(inTheWay(drawer, body)).toBeLessThan(0.05);
      if (kind === "sides") expect(() => boxWith({ kind, size: size + 0.5, height: 15 }, ["top", "front"])).toThrow(RAILS_NO_ROOM_MESSAGE);
    }
  });

  it("makes the drawer for the largest rails at every height the window offers", () => {
    for (let height = 7; height < 12; height += 0.3) {
      const size = shellRailMaxSize("sides", height + SHELL_RAIL_CLEAR, WIDTH - 2 * WALL);
      const { body } = boxWith({ kind: "sides", size, height }, ["top", "front"]);
      expect(inTheWay(drawerFor(body, { rails: "sides", railSize: size, height }).drawer, body)).toBeLessThan(0.05);
    }
  });

  it("keeps clear of the rails with the least and the most play", () => {
    const { body } = boxWith({ kind: "sides", size: 2 }, ["front"]);
    for (const play of [0.05, 1]) {
      const { drawer } = drawerFor(body, { rails: "sides", railSize: 2, play });
      expect(inTheWay(drawer, body)).toBeLessThan(0.05);
      expect(drawer.translate([0, -0.2, 0]).intersect(body).volume()).toBeGreaterThan(5);
    }
  });

  it("refuses a box without one open side", () => {
    for (const openings of [["top"], ["front", "back"], ["front", "bottom"]] as ShellSide[][]) {
      expect(() => boxWith({ kind: "under", size: 4 }, openings)).toThrow(RAILS_NEED_SIDE_MESSAGE);
    }
  });

  for (const front of SHELL_INSERT_FRONT_KINDS) {
    it(`covers the box's face with a ${front} front`, () => {
      for (const openings of [["front"], ["top", "front"], ["right"]] as ShellSide[][]) {
        const { body } = boxWith({ kind: "sides", size: 4 }, openings);
        const { drawer, side } = drawerFor(body, { rails: "sides", railSize: 4, front });
        const bounds = drawer.boundingBox();
        const across = side === "right" ? 2 : 0;
        const along = side === "right" ? 0 : 2;
        const half = side === "right" ? DEPTH / 2 : WIDTH / 2;
        expect(bounds.min[across]).toBeCloseTo(-half, 2);
        expect(bounds.max[across]).toBeCloseTo(half, 2);
        expect(bounds.max[1]).toBeCloseTo(HEIGHT, 2);
        expect(bounds.max[along]).toBeCloseTo((side === "right" ? WIDTH : DEPTH) / 2 + SHELL_INSERT_FRONT_GAP + SHELL_INSERT_FRONT, 2);
        expect(inTheWay(drawer, body, side === "right" ? [1, 0] : [0, 1])).toBeLessThan(0.05);
        // It stands on the plate as deep as the drawer's own foot.
        expect(drawer.rotate([90, 0, 0]).slice(bounds.min[1] + 0.05).bounds().max[across === 0 ? 0 : 1]).toBeGreaterThan(half - 2);
      }
    });
  }

  /** Layer by layer from the plate up: nothing reaches out more than 45 degrees over the layer below it. */
  function expectNoSupports(body: Body, what: string) {
    // The scene's y stands along z here.
    const standing = body.rotate([90, 0, 0]);
    const { min, max } = standing.boundingBox();
    const step = 0.2;
    let below = standing.slice(min[2] + 0.01);
    for (let z = min[2] + 0.01 + step; z < max[2]; z += step) {
      const layer = standing.slice(z);
      const free = layer.subtract(below.offset(step * 1.05 + 0.02, "Miter", 2)).area();
      // Slivers where a bow's round ends run into the wall aside.
      expect(free, `${what} at ${z.toFixed(2)}`).toBeLessThan(2);
      below = layer;
    }
  }

  it("prints the rails, the runners, the fronts and the new handles without supports", () => {
    for (const kind of SHELL_RAIL_KINDS) {
      const { body } = boxWith({ kind, size: 4 }, ["top", "front"]);
      expectNoSupports(body, `box, rails ${kind}`);
      expectNoSupports(drawerFor(body, { rails: kind, railSize: 4 }).drawer, `drawer, rails ${kind}`);
    }
    const { body } = boxWith(null, ["front"]);
    for (const front of [undefined, ...SHELL_INSERT_FRONT_KINDS]) {
      const bare = drawerFor(body, { front }).drawer;
      for (const knob of SHELL_INSERT_KNOB_KINDS) {
        const { drawer } = drawerFor(body, { front, knob });
        if (knob === "notch") expect(drawer.volume()).toBeLessThan(bare.volume() - 200);
        else expect(drawer.volume()).toBeGreaterThan(bare.volume() + 200);
        expect(inTheWay(drawer, body)).toBeLessThan(0.05);
        // The knob and the bar begin with a flat neck a few millimetres deep, as they always did.
        if (knob !== "knob" && knob !== "bar") expectNoSupports(drawer, `${front ?? "no"} front, ${knob}`);
      }
    }
  }, 120000);

  it("keeps every handle in one piece on a small drawer and at its largest", () => {
    for (const [width, size] of [[24, 8], [24, 40], [96, 40]] as const) {
      const original = cad.translate(cad.transform(cad.makeBox(width, 50, 60), [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0]), -width / 2, 0, 25);
      const { body } = boxWith(null, ["top", "front"], original);
      for (const front of [undefined, ...SHELL_INSERT_FRONT_KINDS]) {
        for (const knob of SHELL_INSERT_KNOB_KINDS) {
          const { drawer } = drawerFor(body, { front, knob, knobSize: size });
          expect(inTheWay(drawer, body)).toBeLessThan(0.05);
          // A round knob is as large as asked; it stands before the box and is in nobody's way.
          if (knob !== "knob") expect(drawer.boundingBox().max[0]).toBeLessThanOrEqual(width / 2 + 0.01);
          expect(drawer.boundingBox().min[1]).toBeGreaterThan(WALL - 0.05);
        }
      }
    }
  });
});
