import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import Module from "manifold-3d";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import type { ShellEdges, ShellSide } from "@/types/layerling";
import { shellSolid } from "@/lib/cadShell";
import { shellRailsSolid, type ShellRailRequest } from "@/lib/cadShellRails";
import { SHELL_INSERT_RULE, shellInsertForSolids } from "@/lib/shellInsert";

/* Boxes and drawers with both real kernels, for the tests of a drawer on rails (Discussion #2953). */

async function runtime() {
  const manifold = await Module();
  manifold.setup();
  return manifold;
}

export type BenchKernel = Awaited<ReturnType<typeof runtime>>;
export type BenchBody = ReturnType<BenchKernel["Manifold"]["cube"]>;
export type DrawerOptions = NonNullable<Parameters<typeof shellInsertForSolids>[3]>;
export type EdgeBounds = { xmin: number; xmax: number; ymin: number; ymax: number; zmin: number; zmax: number };

export type DrawerCase = {
  /** The body before hollowing, in the scene's frame (y up). */
  original: ShapeHandle;
  openings: ShellSide[];
  wall?: number;
  edges?: ShellEdges;
  rails?: ShellRailRequest | null;
  drawer?: DrawerOptions;
  /** The way out, seen from above; unset towards the opening's own axis. */
  way?: [number, number];
  /** What is done to the box after it was hollowed. */
  after?: (box: ShapeHandle) => ShapeHandle;
};

const WAYS: Partial<Record<ShellSide, [number, number]>> = { front: [0, 1], back: [0, -1], right: [1, 0], left: [-1, 0] };

export async function drawerBench(parts: { rails?: typeof shellRailsSolid; insert?: typeof shellInsertForSolids } = {}) {
  const cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
  const kernel = await runtime();
  const railed = parts.rails ?? shellRailsSolid;
  const inserted = parts.insert ?? shellInsertForSolids;

  /** Turned about its height as the editor turns it, in degrees. */
  const turned = (shape: ShapeHandle, degrees: number) => {
    if (!degrees) return shape;
    const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
    return cad.transform(shape, [cos, 0, sin, 0, 0, 1, 0, 0, -sin, 0, cos, 0]);
  };

  /** A body between two outlines seen from above (x, z), the lower at y 0 and the upper at `height`. */
  const lofted = (low: [number, number][], high: [number, number][], height: number) => {
    const wire = (outline: [number, number][], y: number) => cad.makeWire(outline.map(([x, z], index) => {
      const [nx, nz] = outline[(index + 1) % outline.length];
      return cad.makeLineEdge({ x, y, z }, { x: nx, y, z: nz });
    }));
    const solid = cad.loft([wire(low, 0), wire(high, height)], true, true);
    return cad.getVolume(solid) < 0 ? cad.reverseShape(solid) : solid;
  };
  const rectangle = (width: number, depth: number): [number, number][] => [[-width / 2, depth / 2], [width / 2, depth / 2], [width / 2, -depth / 2], [-width / 2, -depth / 2]];
  const prism = (outline: [number, number][], height: number) => lofted(outline, outline, height);
  /** A block standing on y 0, its middle on the axis. */
  const block = (width: number, height: number, depth: number) => cad.makeBoxFromCorners({ x: -width / 2, y: 0, z: -depth / 2 }, { x: width / 2, y: height, z: depth / 2 });
  /** `shape` with the edges `chosen` by their bounds rounded. */
  const rounded = (shape: ShapeHandle, radius: number, chosen: (edge: EdgeBounds) => boolean) => {
    const edges = cad.getSubShapes(shape, "edge").filter((edge) => chosen(cad.getBoundingBox(edge, false)));
    return edges.length ? cad.fillet(shape, edges, radius) : shape;
  };

  const meshed = (shape: ShapeHandle): BenchBody => {
    const mesh = cad.meshShape(shape, { linearDeflection: 0.01, angularDeflection: 0.1 });
    const welded = new kernel.Mesh({ numProp: 3, vertProperties: new Float32Array(mesh.positions), triVerts: new Uint32Array(mesh.indices) });
    welded.merge();
    const body = new kernel.Manifold(welded);
    if (body.status() !== "NoError") throw new Error(`mesh: ${body.status()}`);
    return body;
  };

  const boxCache = new Map<string, { solid: ShapeHandle; body: BenchBody }>();
  const boxFor = (given: DrawerCase) => {
    const key = given.after
      ? null
      : `${given.original}|${given.wall ?? 2}|${given.openings.join(",")}|${given.edges ?? "round"}|${given.rails ? JSON.stringify(given.rails) : ""}`;
    if (key) {
      const cached = boxCache.get(key);
      if (cached) return cached;
    }
    const hollow = shellSolid(cad, given.original, given.wall ?? 2, given.openings, given.edges ?? "round");
    const box = given.rails ? railed(cad, given.original, hollow, given.rails, given.openings) : hollow;
    const solid = given.after ? given.after(box) : box;
    if (!cad.isValid(solid)) throw new Error("box: not valid");
    const built = { solid, body: meshed(solid) };
    if (key) boxCache.set(key, built);
    return built;
  };

  /** The most of the box the drawer runs into anywhere on its way out, in mm³. */
  const inTheWay = (drawer: BenchBody, body: BenchBody, [dx, dz]: [number, number], step?: number) => {
    const bounds = body.boundingBox();
    const reach = Math.hypot(bounds.max[0] - bounds.min[0], bounds.max[2] - bounds.min[2]);
    let most = 0;
    for (let out = 0; out <= reach; out += step ?? Math.max(1, reach / 30)) {
      const moved = drawer.translate([dx * out, 0, dz * out]);
      const shared = moved.intersect(body);
      most = Math.max(most, shared.volume());
      shared.delete();
      moved.delete();
    }
    return most;
  };

  /** The box and its drawer, and how the two get on. Throws where the box or the drawer is refused. */
  const fitted = (given: DrawerCase) => {
    const { solid, body } = boxFor(given);
    const size = given.rails ? { rails: given.rails.kind, railSize: given.rails.size, ...(given.rails.height !== undefined ? { height: given.rails.height } : {}) } : {};
    const made = inserted(kernel, body, body, { plain: true, rule: SHELL_INSERT_RULE, ...size, ...given.drawer });
    if ("error" in made) throw new Error(`drawer: ${made.error}`);
    const drawer = made.insert as BenchBody;
    const side = given.openings.find((one) => one !== "top" && one !== "bottom");
    const way = given.way ?? WAYS[side ?? "front"]!;
    const shared = (dx: number, dy: number, dz: number) => drawer.translate([dx, dy, dz]).intersect(body).volume();
    return {
      ...made, solid, body, drawer, way,
      /** What the drawer shares with the box, at rest or on its way out. */
      overlap: inTheWay(drawer, body, way),
      /** What it runs into a fifth of a millimetre lower: what it rests on. */
      rests: shared(0, -0.2, 0),
      /** What it runs into on either side, moved by the play and a fifth of a millimetre more. */
      kept: Math.min(...[-1, 1].map((sign) => shared(-way[1] * sign * ((given.drawer?.play ?? 0.25) + 0.2), 0, way[0] * sign * ((given.drawer?.play ?? 0.25) + 0.2)))),
      sound: drawer.status() === "NoError" && drawer.decompose().length === 1,
    };
  };

  return { cad, kernel, turned, lofted, rectangle, prism, block, rounded, meshed, boxFor, inTheWay, fitted };
}

export type DrawerBench = Awaited<ReturnType<typeof drawerBench>>;
