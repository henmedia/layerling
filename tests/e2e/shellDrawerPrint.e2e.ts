import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";
import type { ShellSide, WorkplaneShape } from "@/types/layerling";
import { SHELL_RAIL_KINDS } from "@/lib/shellRailLimits";
import { drawerLidFacts, lidLatchOnBox } from "@/lib/lidGroup";
import { LID_DEFAULTS, LID_LATCH_STYLES, lidForSolid, type LidOptions, type MagnetPostPart } from "@/lib/lidTool";
import { SHELL_INSERT_RULE, shellInsertForSolids } from "@/lib/shellInsert";
import { meshExportFile } from "@/lib/meshExportFile";
import { importedShapesFrom3mf } from "@/lib/threemfImport";
import { printCheckOpenMeshes } from "@/lib/printCheck";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { drawerBench, type DrawerBench, type DrawerCase, type BenchBody, type EdgeBounds } from "./drawerBench";

/*
 * A drawer on rails goes into the files as well as into the box (counter-review of PR #2985): one sound mesh however the
 * box is turned, by the same check Check print makes, in the STEP file and in the 3MF. And its front keeps clear of what a
 * lid put onto the box, not only of the box.
 */
vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

if (typeof globalThis.DOMParser === "undefined") (globalThis as unknown as { DOMParser: unknown }).DOMParser = new JSDOM("").window.DOMParser;

const BOX = { id: "box", name: "Box", kind: "box", color: "#0098c7", x: 0, z: 0, size: 100, width: 100, depth: 70, height: 40, rotation: 0 } as WorkplaneShape;

describe("a drawer on rails as a printed part (PR #2985)", () => {
  let bench: DrawerBench;
  beforeAll(async () => {
    bench = await drawerBench();
  });

  /** The drawer as the design keeps it: a mesh of its own. */
  function asShape(drawer: BenchBody): WorkplaneShape {
    const mesh = drawer.getMesh();
    const positions = Array.from(mesh.triVerts).flatMap((corner) => Array.from(mesh.vertProperties.slice(corner * mesh.numProp, corner * mesh.numProp + 3)));
    return splitShapeFromWorldPositions(BOX, positions, "drawer", "Drawer")!;
  }
  const turnedBox = (degrees: number, kind: (typeof SHELL_RAIL_KINDS)[number]): DrawerCase => ({
    original: bench.turned(bench.block(100, 40, 70), degrees),
    openings: ["top", "front"] as ShellSide[],
    edges: "sharp",
    rails: { kind, size: 4, angle: degrees },
    way: [Math.sin((degrees * Math.PI) / 180), Math.cos((degrees * Math.PI) / 180)],
  });

  it("is one closed mesh in a box turned by any angle", () => {
    for (const kind of SHELL_RAIL_KINDS) for (const degrees of [0, 15, 30, 35, 45, -20]) {
      const made = bench.fitted(turnedBox(degrees, kind));
      expect(made.overlap).toBeLessThan(0.05);
      expect(printCheckOpenMeshes([asShape(made.drawer)]).map(({ openEdges, nonManifoldEdges }) => ({ openEdges, nonManifoldEdges })), `${kind} at ${degrees}`).toEqual([]);
    }
  });

  it("has its whole plate, 0.8 mm thick, on every floor it stands on", () => {
    const up = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1] as const;
    for (const wall of [1.2, 1.6, 2, 2.35, 3]) for (const height of [40, 33.3, 27.1]) for (const more of [{ rails: { kind: "under", size: 4 } }, { rails: { kind: "sides", size: 4 } }, { drawer: { front: "flat" } }, { drawer: { knob: "bow" } }] as const) {
      const made = bench.fitted({ original: bench.block(100, height, 70), openings: ["top", "front"], wall, edges: "sharp", ...more } as DrawerCase);
      const standing = made.drawer.transform(up);
      const foot = standing.boundingBox().min[2];
      const area = (z: number) => standing.slice(foot + z).area();
      expect(area(0.76), `${wall} ${height} ${JSON.stringify(more)}`).toBeGreaterThan(area(0.1) * 0.99);
      expect(area(0.76)).toBeGreaterThan(4000);
      expect(area(1)).toBeLessThan(1500);
    }
  });

  it("goes into the STEP file and into the 3MF", async () => {
    const { exportShapesToStep } = await import("@/lib/stepExport");
    for (const kind of SHELL_RAIL_KINDS) for (const degrees of [0, 15, 45]) {
      const shape = asShape(bench.fitted(turnedBox(degrees, kind)).drawer);
      const step = await exportShapesToStep([shape]).catch((error: Error) => ({ exportedCount: 0, skipped: error.message }));
      expect({ exported: step.exportedCount, skipped: step.skipped }, `${kind} at ${degrees}`).toEqual({ exported: 1, skipped: [] });
      const file = await meshExportFile([shape], "3mf", "Drawer");
      expect(file.failed).toBe(0);
      const read = importedShapesFrom3mf("Drawer.3mf", file.bytes.buffer.slice(file.bytes.byteOffset, file.bytes.byteOffset + file.bytes.byteLength) as ArrayBuffer).shapes;
      expect(read).toHaveLength(1);
      expect(printCheckOpenMeshes(read), `${kind} at ${degrees}, 3MF`).toEqual([]);
    }
  });

  it("goes into the STEP file with every front and handle, turned by any angle", async () => {
    const { exportShapesToStep } = await import("@/lib/stepExport");
    const cases = [["sides", "flat", undefined, 15], ["sides", "bevel", undefined, 30], ["sides", "frame", undefined, 45], ["sides", undefined, undefined, 7], ["sides", "bevel", "bow", 45], ["under", "flat", undefined, -20], ["under", "flat", "notch", 15]] as const;
    for (const [kind, front, knob, degrees] of cases) {
      const given = turnedBox(degrees, kind);
      const made = bench.fitted({ ...given, drawer: { ...given.drawer, ...(front ? { front } : {}), ...(knob ? { knob } : {}) } });
      const what = `${kind}, front ${front}, handle ${knob}, at ${degrees}`;
      expect(made.overlap, what).toBeLessThan(0.05);
      const step = await exportShapesToStep([asShape(made.drawer)]).catch((error: Error) => ({ exportedCount: 0, skipped: error.message }));
      expect({ exported: step.exportedCount, skipped: step.skipped }, what).toEqual({ exported: 1, skipped: [] });
    }
  });

  it("has a front of full thickness however low it is", () => {
    const original = bench.block(100, 40, 70);
    for (const under of [6.2, 7, 8, 12]) {
      // What a lid put before the box's face.
      const hardware = bench.kernel.Manifold.cube([60, 8, 6]).translate([-30, under, 35]);
      const made = (front: "flat" | "bevel" | "frame") => bench.fitted({ original, openings: ["top", "front"], drawer: { front, hardware } }).drawer;
      const flat = made("flat").boundingBox();
      expect(flat.max[1], `below ${under}`).toBeLessThan(under);
      for (const front of ["bevel", "frame"] as const) {
        const drawer = made(front);
        expect(drawer.boundingBox().max[2], `${front} below ${under}`).toBeCloseTo(flat.max[2], 3);
        // In the middle of the front, half way up: 2 mm of it less a field at most.
        const low = flat.min[1];
        const probe = bench.kernel.Manifold.cube([1, 0.2, 10]).translate([20, low + (flat.max[1] - low) / 2 - 0.1, flat.max[2] - 1.99]);
        expect(drawer.intersect(probe).volume(), `${front} below ${under}`).toBeGreaterThan(front === "frame" ? 0.15 : 0.19);
      }
    }
  });

  it("goes in below every kind of latch and below a hinge at the front, or is refused", () => {
    const boxes = [
      { original: bench.rounded(bench.block(100, 40, 70), 6, (edge) => Math.abs(edge.ymin - 40) < 0.01), openings: ["top", "front"], type: "plug" },
      { original: bench.rounded(bench.block(100, 40, 70), 8, (edge) => Math.abs(edge.ymin - 40) < 0.01), openings: ["top", "front"], type: "plug" },
      { original: bench.block(100, 40, 70), openings: ["front"], type: "flat" },
    ] as const;
    const latches = [...LID_LATCH_STYLES.map((latchStyle) => ({ latchStyle, latches: latchStyle === "slider" ? 1 : 2 })), { hingeSide: "front" as const }];
    let fitted = 0;
    for (const { original, openings, type } of boxes) for (const more of latches) for (const front of [undefined, "flat"] as const) {
      const given: DrawerCase = { original, openings: [...openings], rails: { kind: "under", size: 4 }, drawer: front ? { front } : {} };
      const { body } = bench.boxFor(given);
      const lid = lidForSolid(bench.kernel, body, { ...LID_DEFAULTS, type, hinge: true, ...more });
      if ("error" in lid) throw new Error(`${JSON.stringify(more)}: ${lid.error.code}`);
      // The parts that are printed on the box as well.
      const loose = "latchStyle" in more && lidLatchOnBox(more.latchStyle) ? [lid.latch!.clips!] : [];
      const hardware = bench.kernel.Manifold.union([lid.hinge!.knuckles, ...(lid.latch ? [lid.latch.body] : []), ...loose]);
      const what = `${type}, ${JSON.stringify(more)}, front ${front}`;
      const made = bench.fitted({ ...given, drawer: { ...given.drawer, also: body, hardware } });
      const bare = bench.fitted(given);
      fitted += 1;
      expect(made.overlap, `${what}: the box in the way`).toBeLessThan(0.05);
      expect(bench.inTheWay(made.drawer, hardware, [0, 1]), `${what}: hardware in the way`).toBeLessThan(0.05);
      const floorOf = (drawer: typeof made.drawer) => { const up = drawer.transform([1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1]); return up.slice(up.boundingBox().min[2] + 0.4).area(); };
      expect(floorOf(made.drawer) / floorOf(bare.drawer), `${what}: a cleft`).toBeGreaterThan(0.97);
      expect(made.sound, what).toBe(true);
    }
    expect(fitted).toBe(48);
    // Nothing useful is left below it: refused with a reason.
    const low = bench.block(100, 20, 70);
    const wall = bench.kernel.Manifold.cube([40, 16, 6]).translate([-20, 3, 35]);
    const given: DrawerCase = { original: low, openings: ["front"], rails: { kind: "under", size: 4 } };
    expect(() => bench.fitted({ ...given, drawer: { also: bench.boxFor(given).body, hardware: wall } })).toThrow(/lipped|tooSmall|railNoRoom/);
  });

  describe("ends its front below what the lid latches and swings over, and only there", () => {
    const top = (high: number) => (edge: EdgeBounds) => Math.abs(edge.ymin - high) < 0.01;
    const shapes = {
      sharp: (width: number, high: number) => bench.block(width, high, 70),
      round4: (width: number, high: number) => bench.rounded(bench.block(width, high, 70), 4, top(high)),
      round6: (width: number, high: number) => bench.rounded(bench.block(width, high, 70), 6, top(high)),
      round8: (width: number, high: number) => bench.rounded(bench.block(width, high, 70), 8, top(high)),
      frontRound: (width: number, high: number) => bench.rounded(bench.block(width, high, 70), 6, (edge) => top(high)(edge) && Math.abs(edge.zmin - 35) < 0.01),
      frontLeans: (width: number, high: number) => bench.lofted(bench.rectangle(width, 70), [[-width / 2, 27], [width / 2, 27], [width / 2, -35], [-width / 2, -35]], high),
      allLean: (width: number, high: number) => bench.lofted(bench.rectangle(width, 70), bench.rectangle(width - 10, 60), high),
    };
    /** `degrees` and `at`: turned and set down so on the plate after it was hollowed. */
    type Place = { degrees?: number; at?: [number, number]; high?: number; rails?: "none" };
    type Row = [keyof typeof shapes, number, Partial<LidOptions>, Place?];
    const run = ([name, width, more, { degrees = 0, at = [0, 0], high = 40, rails } = {}]: Row, rule = SHELL_INSERT_RULE) => {
      const closed = name === "sharp";
      const given: DrawerCase = { original: shapes[name](width, high), openings: closed ? ["front"] : ["top", "front"], ...(rails ? {} : { rails: { kind: "under", size: 4 } }) };
      // Turned on the plate after it was hollowed: the lid goes by the sides as the box stands then.
      const back = (solid: BenchBody) => solid.translate([-at[0], 0, -at[1]]).rotate([0, -degrees, 0]);
      let body: BenchBody;
      try {
        body = bench.boxFor(given).body;
      } catch (error) {
        return (error as Error).message;
      }
      if (degrees) {
        // As the design keeps it, in single precision: the last digit of its turn is not the exact one.
        const { vertProperties, triVerts } = body.rotate([0, degrees, 0]).translate([at[0], 0, at[1]]).getMesh();
        const mesh = new bench.kernel.Mesh({ numProp: 3, vertProperties, triVerts });
        mesh.merge();
        body = new bench.kernel.Manifold(mesh);
      }
      const options = { ...LID_DEFAULTS, type: closed ? "flat" : "plug", ...more } as LidOptions;
      const lid = lidForSolid(bench.kernel, body, options);
      if ("error" in lid) return `lid: ${lid.error.code}`;
      const posts = [...(lid.magnets?.posts ? [lid.magnets.posts] : []), ...(lid.magnets?.postParts ?? []).map(postSolid)];
      const grouped = [...posts, ...(lid.hinge ? [lid.hinge.knuckles] : []), ...(lid.latch ? [lid.latch.body] : [])];
      const loose = lid.latch?.clips && lidLatchOnBox(options.latchStyle) ? [lid.latch.clips] : [];
      const hardware = bench.kernel.Manifold.union([...grouped, ...loose]);
      const drawer = { front: "flat" as const, also: bench.kernel.Manifold.union([body, ...grouped]), hardware, ...drawerLidFacts([options]), rule };
      try {
        const made = shellInsertForSolids(bench.kernel, body, body, { plain: true, ...(rails ? {} : { rails: "under" as const, railSize: 4 }), ...drawer });
        if ("error" in made) return `drawer: ${made.error}`;
        const inserted = made.insert as BenchBody;
        const front = back(inserted).trimByPlane([0, 0, 1], back(body).boundingBox().max[2] + 0.05).boundingBox().max[1];
        const over = back(hardware).trimByPlane([0, 0, 1], 0);
        const sound = inserted.status() === "NoError" && inserted.decompose().length === 1 && bench.inTheWay(back(inserted), back(body), [0, 1]) < 0.05;
        // Whether the hinge is in the edge over the drawer, however the lid took the box's sides.
        const hinge = lid.hinge ? back(lid.hinge.knuckles as BenchBody).boundingBox() : null;
        return { front, over: over.isEmpty() ? Infinity : over.boundingBox().min[1], sound, hingeOver: Boolean(hinge && hinge.min[2] > 15) };
      } catch (error) {
        return (error as Error).message;
      }
    };
    const postSolid = (part: MagnetPostPart) => {
      const upright = part.kind === "cylinder" ? bench.kernel.Manifold.cylinder(part.height, part.width / 2, part.width / 2, 48) : bench.kernel.Manifold.cube([part.width, part.depth, part.height]).translate([-part.width / 2, -part.depth / 2, 0]);
      return upright.rotate([-90, 0, 0]).rotate([0, part.rotation, 0]).translate([part.x, part.elevation, part.z]);
    };

    const inFront: Row[] = [
      ...(["sharp", "round6", "round8", "frontRound", "frontLeans"] as const).flatMap((name) => [35, 100].flatMap((width) => [0, 3].flatMap((hingeKnuckles) => (["flush", "outside"] as const).map((hingeStyle): Row => [name, width, { hinge: true, hingeSide: "front", hingeStyle, hingeKnuckles }])))),
      ...(["frontRound", "frontLeans", "round8"] as const).flatMap((name) => ([[36, "snap", 2], [40, "clip", 2], [50, "slider", 1], [60, "turn", 2], [100, "snap", 2], [100, "clip", 2], [100, "draw", 2]] as const).map(([width, latchStyle, latches]): Row => [name, width, { hinge: true, latchStyle, latches }])),
    ];
    // Many narrow knuckles, thick pins, a box turned by quarters, and posts at the back beside a hinge at the front.
    inFront.push(
      ...(["sharp", "round6", "round8"] as const).flatMap((name) => ([[40, 7, 1.75], [60, 11, 1.75], [30, 0, 4], [100, 15, 3]] as const).map(([width, hingeKnuckles, hingePin]): Row => [name, width, { hinge: true, hingeSide: "front", hingeStyle: "flush", hingeKnuckles, hingePin }])),
      ...(["sharp", "round6"] as const).flatMap((name) => (["right", "back", "left"] as const).map((hingeSide, index): Row => [name, 100, { hinge: true, hingeSide, hingeStyle: "flush" }, { degrees: 90 * (index + 1) }])),
      ["frontRound", 100, { thickness: 4, magnets: true, magnetDiameter: 6, magnetHeight: 2, twoCorners: true, hinge: true, hingeSide: "front", hingeKnuckles: 3 }],
    );
    // Very shallow boxes, where the knuckles reach down past the middle.
    const shallow: Row[] = (["sharp", "round4", "round6", "frontRound", "frontLeans"] as const).flatMap((name) => ([[14, 1.75, 0], [15, 1.75, 3], [18, 3, 0], [22, 4, 3], [22, 4, 7]] as const).map(([high, hingePin, hingeKnuckles]): Row => [name, 60, { hinge: true, hingeSide: "front", hingeStyle: "flush", hingePin, hingeKnuckles }, { high }]));
    shallow.push(...(["round4", "round6", "frontRound"] as const).map((name): Row => [name, 100, { hinge: true, hingeSide: "front", hingeStyle: "flush" }, { high: 12, rails: "none" }]));
    const shallowElsewhere: Row[] = (["sharp", "round4", "frontRound", "allLean"] as const).flatMap((name) => ([[15, { hingeSide: "left", hingeStyle: "flush" }], [22, { hingeSide: "right", hingeStyle: "flush", hingePin: 4, hingeKnuckles: 9 }], [15, { hingeSide: "back", hingeStyle: "flush" }], [22, { hingeSide: "left", hingeStyle: "flush", latchStyle: "snap", latches: 2 }], [22, { hingeSide: "back", hingeStyle: "pivot" }]] as const).map(([high, more]): Row => [name, 100, { hinge: true, ...more }, { high }]));
    // An exact diagonal: which of two sides the lid takes the drawer's for is in the last digit.
    const diagonal: Row[] = (["sharp", "round6"] as const).flatMap((name) => [45, 135, 225, 315].flatMap((degrees) => (["front", "right", "back", "left"] as const).map((hingeSide): Row => [name, 60, { hinge: true, hingeSide, hingeStyle: "flush", hingeKnuckles: name === "sharp" ? 15 : 0 }, { degrees, at: name === "sharp" ? [37.3, -81.7] : [0, 0] }])));
    const elsewhere: Row[] = [
      ...(["sharp", "round6", "round8", "frontRound", "frontLeans", "allLean"] as const).flatMap((name): Row[] => [
        [name, 100, { hinge: true, hingeSide: "left", hingeStyle: "flush" }], [name, 100, { hinge: true, hingeSide: "right", hingeStyle: "outside" }],
        [name, 100, { hinge: true, hingeSide: "left", latchStyle: "snap", latches: 2 }], [name, 100, { hinge: true, hingeSide: "left", latchStyle: "draw", latches: 2 }],
        [name, 100, { hinge: true, hingeSide: "back", hingeStyle: "pivot" }], [name, 100, { hinge: true, hingeSide: "back", hingeStyle: "flush" }],
        [name, 100, { thickness: 4, magnets: true, magnetDiameter: 6, magnetHeight: 2 }], [name, 100, { thickness: 4, magnets: true, magnetDiameter: 6, magnetHeight: 2, twoCorners: true, hinge: true }],
        [name, 100, { thickness: 4, cornerScrews: true, cornerScrewSize: "M3", twoCorners: true, hinge: true }],
      ]),
    ];
    /** How many of `rows` a drawer was made for, and those whose front is not where `right` wants it. */
    const measured = (rows: Row[], right: (got: { front: number; over: number; hingeOver: boolean }, row: Row) => boolean) => {
      const wrong: string[] = [];
      let seen = 0;
      for (const row of rows) {
        const got = run(row);
        if (typeof got === "string") continue;
        seen += 1;
        if (!got.sound || !right(got, row)) wrong.push(`${JSON.stringify(row)}: ${JSON.stringify(got)}`);
      }
      return { wrong, seen };
    };
    it.each([["sharp", 12], ["round6", 12], ["round8", 12], ["frontRound", 12], ["frontLeans", 10]] as const)("ends below it: %s", (name, least) => {
      const { wrong, seen } = measured(inFront.filter(([one]) => one === name), ({ front, over }) => front < over);
      expect(wrong).toEqual([]);
      expect(seen).toBeGreaterThanOrEqual(least);
    });
    it.each([["sharp", 4], ["round6", 4], ["round8", 4], ["frontRound", 4], ["frontLeans", 4], ["allLean", 4]] as const)("stays as high as the box otherwise: %s", (name, least) => {
      const { wrong, seen } = measured(elsewhere.filter(([one]) => one === name), ({ front }) => Math.abs(front - 40) < 0.01);
      expect(wrong).toEqual([]);
      expect(seen).toBeGreaterThanOrEqual(least);
    });
    it("ends below it in very shallow boxes too, and stays as high as the box for one elsewhere", () => {
      const { wrong, seen } = measured(shallow, ({ front, over }) => front < over);
      expect(wrong).toEqual([]);
      expect(seen).toBeGreaterThanOrEqual(24);
      const other = measured(shallowElsewhere, ({ front }, [, , , place]) => Math.abs(front - place!.high!) < 0.01);
      expect(other.wrong).toEqual([]);
      expect(other.seen).toBeGreaterThanOrEqual(14);
    });
    it.each([45, 135, 225, 315])("ends below a hinge over it, and only below that one, in a box turned by %s degrees", (degrees) => {
      let over = 0;
      const { wrong, seen } = measured(diagonal.filter(([, , , place]) => place!.degrees === degrees), (got) => {
        if (got.hingeOver) over += 1;
        return got.hingeOver ? got.front < got.over : Math.abs(got.front - 40) < 0.01;
      });
      expect(wrong).toEqual([]);
      expect(seen).toBe(8);
      expect(over).toBe(2);
    });
    it("stays where it was for a drawer of a saved design, made up to 1.212.0", () => {
      const front = { hinge: true, hingeSide: "front", hingeStyle: "flush" } as const;
      const low = run(["round4", 60, front, { high: 15 }], 1);
      const turned = run(["sharp", 60, { ...front, hingeSide: "right" }, { degrees: 135 }], 1);
      expect([low, turned]).toEqual([expect.objectContaining({ front: expect.closeTo(15, 2) }), expect.objectContaining({ front: expect.closeTo(40, 2), hingeOver: true })]);
    });
  });

  it("stays whole and goes in below the latches a lid put onto the box, its front as well", () => {
    const original = bench.rounded(bench.block(100, 40, 70), 6, (edge) => Math.abs(edge.ymin - 40) < 0.01);
    for (const latches of [1, 2]) for (const kind of SHELL_RAIL_KINDS) for (const front of [undefined, "flat", "bevel"] as const) {
      const given: DrawerCase = { original, openings: ["top", "front"], rails: { kind, size: 4 }, drawer: { ...(front ? { front } : {}) } };
      const { body } = bench.boxFor(given);
      const lid = lidForSolid(bench.kernel, body, { ...LID_DEFAULTS, type: "plug", hinge: true, latches });
      if ("error" in lid) throw new Error(lid.error.code);
      const hardware = bench.kernel.Manifold.union([lid.hinge!.knuckles, lid.latch!.body]);
      const what = `${latches} latches, ${kind}, front ${front}`;
      const made = bench.fitted({ ...given, drawer: { ...given.drawer, also: body.add(hardware) } });
      expect(made.overlap, `${what}: the box in the way`).toBeLessThan(0.05);
      expect(bench.inTheWay(made.drawer, hardware, [0, 1]), `${what}: a latch in the way`).toBeLessThan(0.05);
      // The whole drawer, held on both sides, not what is left of it beside the latch.
      const bounds = made.drawer.boundingBox();
      expect(bounds.max[0] - bounds.min[0], what).toBeGreaterThan(85);
      expect(made.kept, `${what}: held between its rails`).toBeGreaterThan(1);
      expect(made.sound, what).toBe(true);
      expect(bounds.max[1], what).toBeLessThan(lid.latch!.body.boundingBox().min[1] + 6);
    }
  });

  it("has a block behind its front that keeps clear of what stands beside its way out", () => {
    const original = bench.block(100, 40, 70);
    const { body } = bench.boxFor({ original, openings: ["top", "front"] });
    // Low in the mouth's corner, before the box's face: the drawer is narrower there, and the block as well.
    const post = bench.kernel.Manifold.cube([12, 8, 6]).translate([34, 6, 31]);
    const made = bench.fitted({ original, openings: ["top", "front"], drawer: { front: "flat", also: body.add(post) } });
    expect(bench.inTheWay(made.drawer, post, [0, 1])).toBeLessThan(0.05);
    expect(made.sound).toBe(true);
  });
});
