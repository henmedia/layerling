import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import Module from "manifold-3d";
import { OcctKernel } from "occt-wasm";
import { shellSolid } from "@/lib/cadShell";
import { SHELL_INSERT_PLAY, SHELL_INSERT_ROOF_ROOM, shellInsertForSolids } from "@/lib/shellInsert";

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
const RADIUS = 8;

/** A rectangle with rounded corners, seen from above, standing from `low` to `high` (y is up). */
function upright(kernel: Kernel, width: number, depth: number, radius: number, low: number, high: number): Body {
  const posts = [-1, 1].flatMap((x) => [-1, 1].map((z) => kernel.Manifold.cylinder(high - low, radius, radius, 64)
    .rotate([-90, 0, 0])
    .translate([x * (width / 2 - radius), low, z * (depth / 2 - radius)])));
  return kernel.Manifold.hull(posts);
}

/**
 * A rounded box as Hollow leaves it with the front open: only the flat part of the front face is gone, so the rounded
 * upright edges stay as a lip left and right of the mouth. With `closed` the top stays on.
 */
function roundedBox(kernel: Kernel, closed: boolean): Body {
  const outer = upright(kernel, WIDTH, DEPTH, RADIUS, 0, HEIGHT);
  const high = closed ? HEIGHT - WALL : HEIGHT + 1;
  const inner = upright(kernel, WIDTH - 2 * WALL, DEPTH - 2 * WALL, RADIUS - WALL, WALL, high);
  const mouth = kernel.Manifold.cube([WIDTH - 2 * RADIUS, high - WALL, 3 * WALL], true).translate([0, (high + WALL) / 2, DEPTH / 2 - WALL]);
  return outer.subtract(inner).subtract(mouth);
}

/** How much of the box the tray runs into on its way out at the front, in mm³. */
function inTheWay(tray: Body, body: Body) {
  let most = 0;
  for (let out = 0; out <= DEPTH; out += 0.5) most = Math.max(most, tray.translate([0, 0, out]).intersect(body).volume());
  return most;
}

describe("a drawer in a box with rounded edges (Discussion #2256, real Manifold kernel)", () => {
  for (const closed of [false, true]) {
    it(`goes through the mouth of a box with rounded upright edges, top ${closed ? "closed" : "open"}`, async () => {
      const kernel = await runtime();
      const body = roundedBox(kernel, closed);
      const result = shellInsertForSolids(kernel, body, body, { plain: true });
      if ("error" in result) throw new Error(result.error);
      const tray = result.insert as Body;
      expect(result.side).toBe("front");
      expect(tray.decompose().length).toBe(1);
      expect(inTheWay(tray, body)).toBeLessThan(0.01);
      // As wide as the mouth, the play less on each side, and still as deep as the inside.
      const bounds = tray.boundingBox();
      expect(bounds.max[0] - bounds.min[0]).toBeCloseTo(WIDTH - 2 * RADIUS - 2 * SHELL_INSERT_PLAY, 1);
      expect(bounds.min[2]).toBeCloseTo(-DEPTH / 2 + WALL + SHELL_INSERT_PLAY, 1);
      expect(bounds.max[2]).toBeCloseTo(DEPTH / 2 - SHELL_INSERT_PLAY, 1);
    });
  }

  it("fits a rounded box turned on the plate as well", async () => {
    const kernel = await runtime();
    const body = roundedBox(kernel, true);
    const result = shellInsertForSolids(kernel, body.rotate([0, 30, 0]), body.rotate([0, 30, 0]), { plain: true });
    if ("error" in result) throw new Error(result.error);
    const tray = (result.insert as Body).rotate([0, -30, 0]);
    expect(inTheWay(tray, body)).toBeLessThan(0.01);
    expect(tray.boundingBox().max[0] - tray.boundingBox().min[0]).toBeCloseTo(WIDTH - 2 * RADIUS - 2 * SHELL_INSERT_PLAY, 1);
  });

  it("slides in under a lip across the top of the mouth, as rounded top edges leave one", async () => {
    const kernel = await runtime();
    const bar = kernel.Manifold.cube([WIDTH - 2 * RADIUS, 8, WALL], true).translate([0, HEIGHT - WALL - 4, DEPTH / 2 - WALL / 2]);
    const body = roundedBox(kernel, true).add(bar);
    const result = shellInsertForSolids(kernel, body, body, { plain: true });
    if ("error" in result) throw new Error(result.error);
    const tray = result.insert as Body;
    expect(tray.decompose().length).toBe(1);
    expect(inTheWay(tray, body)).toBeLessThan(0.01);
    expect(tray.boundingBox().max[1]).toBeCloseTo(HEIGHT - WALL - 8 - SHELL_INSERT_ROOF_ROOM, 1);
  });

  it("is refused where a lip at the foot of the mouth stops it", async () => {
    const kernel = await runtime();
    const lip = kernel.Manifold.cube([WIDTH - 2 * RADIUS, 4, WALL], true).translate([0, WALL + 2, DEPTH / 2 - WALL / 2]);
    for (const closed of [false, true]) {
      const body = roundedBox(kernel, closed).add(lip);
      expect(shellInsertForSolids(kernel, body, body, { plain: true })).toEqual({ error: "lipped" });
    }
  });
});

describe("a drawer's way out, cases from the review (Discussion #2256)", () => {
  const trayOf = (kernel: Kernel, body: Body, options: { seat?: number } = {}) => {
    const result = shellInsertForSolids(kernel, body, body, { plain: true, ...options });
    if ("error" in result) throw new Error(result.error);
    return { side: result.side, tray: result.insert as Body };
  };
  const strip = (kernel: Kernel, tall: number) => kernel.Manifold.cube([WIDTH - 2 * RADIUS, tall, WALL], true).translate([0, HEIGHT - tall / 2, DEPTH / 2 - WALL / 2]);

  it("takes a rounded box with a strip over the mouth and a floor thicker than half its height", async () => {
    const kernel = await runtime();
    const floor = upright(kernel, WIDTH, DEPTH, RADIUS, 0, WALL + 23);
    const body = roundedBox(kernel, false).add(strip(kernel, WALL)).add(floor);
    const { side, tray } = trayOf(kernel, body);
    expect(side).toBe("front");
    expect(inTheWay(tray, body)).toBeLessThan(0.01);
    expect(tray.boundingBox().min[1]).toBeCloseTo(WALL + 23, 1);
  });

  it("keeps the tray inside a U-shaped box open at the top with a thick floor", async () => {
    const kernel = await runtime();
    const outline: [number, number][] = [[-50, -50], [50, -50], [50, 50], [35, 50], [35, -35], [-35, -35], [-35, 50], [-50, 50]];
    const outer = kernel.CrossSection.ofPolygons([outline]);
    const body = outer.extrude(40).subtract(outer.offset(-2, "Miter").extrude(30).translate([0, 0, 22])).rotate([-90, 0, 0]);
    const { side, tray } = trayOf(kernel, body);
    expect(side).toBeNull();
    expect(tray.intersect(body).volume()).toBeLessThan(0.01);
  });

  it("finds the mouth where the strip over it reaches past halfway", async () => {
    const kernel = await runtime();
    const body = roundedBox(kernel, true).add(strip(kernel, 24));
    const { side, tray } = trayOf(kernel, body);
    expect(side).toBe("front");
    expect(inTheWay(tray, body)).toBeLessThan(0.01);
  });

  it("finds the mouth under a deep strip although a closed wall has a hollow outside", async () => {
    const kernel = await runtime();
    const recess = kernel.Manifold.cube([1, HEIGHT * 2, DEPTH - 3 * RADIUS], true).translate([-WIDTH / 2, HEIGHT / 2, 0]);
    for (const closed of [true, false]) {
      const body = roundedBox(kernel, closed).add(strip(kernel, 24)).subtract(recess);
      const { side, tray } = trayOf(kernel, body);
      expect(side).toBe("front");
      expect(inTheWay(tray, body)).toBeLessThan(0.01);
    }
  });

  it("is a drawer under a strip where the rim is thinner than the wall below it", async () => {
    const kernel = await runtime();
    // The top 3 mm rebated for a lid: only 2 mm of the 4 mm wall are left at the rim.
    const outer = kernel.Manifold.cube([100, 40, 70], true).translate([0, 20, 0]);
    const inner = kernel.Manifold.cube([92, 40, 62], true).translate([0, 24, 0]);
    const mouth = kernel.Manifold.cube([92, 40, 12], true).translate([0, 24, 35]);
    const rebate = kernel.Manifold.cube([96, 6, 66], true).translate([0, 40, 0]);
    const bar = kernel.Manifold.cube([92, 6, 2], true).translate([0, 37, 34]);
    const body = outer.subtract(inner).subtract(mouth).add(bar).subtract(rebate);
    const { side, tray } = trayOf(kernel, body);
    expect(side).toBe("front");
    expect(inTheWay(tray, body)).toBeLessThan(0.01);
    expect(tray.boundingBox().min[1]).toBeCloseTo(4, 1);
  });

  it("goes out at the mouth, not at a long hollow in a closed wall's outside", async () => {
    const kernel = await runtime();
    const outer = kernel.Manifold.cube([80, 40, 100], true).translate([0, 20, 0]);
    const inner = kernel.Manifold.cube([72, 40, 96], true).translate([0, 22, 0]);
    const mouth = kernel.Manifold.cube([72, 40, 6], true).translate([0, 22, 48]);
    const recess = kernel.Manifold.cube([4, 50, 86], true).translate([-40, 20, 0]);
    const body = outer.subtract(inner).subtract(mouth).subtract(recess);
    const { side, tray } = trayOf(kernel, body);
    expect(side).toBe("front");
    expect(tray.boundingBox().max[0] - tray.boundingBox().min[0]).toBeCloseTo(72 - 2 * SHELL_INSERT_PLAY, 1);
  });
});

describe("a drawer in a rounded box hollowed by the CAD kernel (Discussion #2256)", () => {
  it("goes through the mouth Hollow leaves, with the top open or closed", async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    const cad = await OcctKernel.init({ wasm });
    const kernel = await runtime();
    // 100 wide, 70 deep, 40 high, its four upright edges rounded, standing y up with the front towards +z.
    const sharp = cad.makeBox(WIDTH, DEPTH, HEIGHT);
    const edges = cad.getSubShapes(sharp, "edge").filter((edge) => {
      const box = cad.getBoundingBox(edge, false);
      return box.zmax - box.zmin > HEIGHT / 2;
    });
    expect(edges).toHaveLength(4);
    const standing = cad.transform(cad.fillet(sharp, edges, RADIUS), [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0]);
    const original = cad.translate(standing, -WIDTH / 2, 0, DEPTH / 2);
    for (const openings of [["front"], ["top", "front"]] as const) {
      const hollow = shellSolid(cad, original, WALL, [...openings]);
      const mesh = cad.meshShape(hollow, { linearDeflection: 0.01, angularDeflection: 0.1 });
      const welded = new kernel.Mesh({ numProp: 3, vertProperties: new Float32Array(mesh.positions), triVerts: new Uint32Array(mesh.indices) });
      welded.merge();
      const body = new kernel.Manifold(welded);
      expect(body.status()).toBe("NoError");
      for (const knob of [undefined, "knob"] as const) {
        const result = shellInsertForSolids(kernel, body, body, { plain: true, knob });
        if ("error" in result) throw new Error(`${openings.join("+")}: ${result.error}`);
        const tray = result.insert as Body;
        expect(result.side).toBe("front");
        expect(inTheWay(tray, body)).toBeLessThan(0.05);
        const bounds = tray.boundingBox();
        expect(bounds.max[0] - bounds.min[0]).toBeCloseTo(WIDTH - 2 * RADIUS - 2 * SHELL_INSERT_PLAY, 0);
      }
    }
  }, 60000);
});
