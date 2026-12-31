import { beforeAll, describe, expect, it, vi } from "vitest";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { WorkplaneShape } from "@/types/layerling";

// The real kernels, Manifold and OpenCascade, loaded from node_modules instead of the addresses the browser takes them from.
vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => {},
    loadBrepWithOcct: () => (ready ??= (async () => {
      const kernel = await OcctKernel.init({ wasm });
      raw = kernel;
      brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
      return brep;
    })()),
  };
});

import { mergedGroupBody } from "@/components/workplane/mergeGroup";
import { checkClearance } from "@/lib/clearanceCheck";
import { buildGroupedShapeFromSelection, groupedShape } from "@/lib/editorBooleans";
import { boundsForShapes, getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { JIGSAW_DEFAULTS, jigsawFrame, jigsawOpensGroup, jigsawOutline, jigsawShapes, previewJigsaw, type JigsawOptions, type JigsawShapesResult } from "@/lib/jigsawPuzzle";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { meshExportFile } from "@/lib/meshExportFile";
import { normalizePaintStroke } from "@/lib/paint";
import { paintedWorldMesh } from "@/lib/paintMesh";
import { exportShapesToStep } from "@/lib/stepExport";
import { importedShapesFromStepFile } from "@/lib/stepFileImport";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(resolve("node_modules/manifold-3d") + sep).href);
  await getManifoldRuntime();
});

let count = 0;
const plate = (patch: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id: `body-${(count += 1)}`, name: "Plate", kind: "box", color: "#d97813", x: 0, z: 0, elevation: 0, rotation: 0,
  width: 100, depth: 80, size: 100, height: 3, locked: false, hidden: false, ...patch,
} as WorkplaneShape);
const OPTIONS: JigsawOptions = { ...JIGSAW_DEFAULTS, columns: 4, rows: 3 };
type Made = Extract<JigsawShapesResult, { cells: number }>;
async function puzzle(targets: WorkplaneShape[], options: Partial<JigsawOptions> = {}): Promise<Made> {
  const result = await jigsawShapes(targets, { ...OPTIONS, ...options });
  if (!result.pieces) throw new Error(result.error);
  return result as Made;
}
const cutGroup = async (parts: WorkplaneShape[], patch: Partial<WorkplaneShape> = {}) => ({ ...(await buildGroupedShapeFromSelection(parts, 1e6)).group!, ...patch });

/** Volume, open edges and loose parts of a shape's mesh. */
async function measured(shape: WorkplaneShape) {
  const runtime = await getManifoldRuntime();
  const { vertices, faces } = meshForShape(shape);
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(vertices.flat()), triVerts: Uint32Array.from(faces.flat()) });
  mesh.merge();
  const solid = runtime.Manifold.ofMesh(mesh);
  const parts = solid.decompose();
  const facts = { closed: solid.status() === "NoError", volume: solid.volume(), parts: parts.filter((part) => Math.abs(part.volume()) > 1e-3).length };
  [solid, ...parts].forEach((value) => value.delete());
  return facts;
}
/** A round dab of paint on the plate's top, 36 mm across; without a colour one that rubs it out. */
const stroke = (color?: string) => normalizePaintStroke({ mode: "circle", color, diameter: color ? 36 : 60, point: [0, 3, 0], normal: [0, 1, 0], size: [100, 3, 80] })!;
const colorsOf = (shape: WorkplaneShape) => new Set([shape.color, ...(shape.paint ?? []).map((stroke) => stroke.color ?? "")]);

async function expectSoundPieces(result: Made, volume: number, cutArea = 0.03) {
  let sum = 0;
  for (const piece of result.pieces) {
    const facts = await measured(piece);
    expect(facts.closed).toBe(true);
    expect(facts.parts).toBe(1);
    sum += facts.volume;
  }
  expect(sum).toBeLessThan(volume);
  expect(sum).toBeGreaterThan(volume * (1 - cutArea));
  return sum;
}

describe("the pieces of a jigsaw puzzle", () => {
  it("cuts a plate into exact bodies that go into the STEP file with flat and round walls", async () => {
    const result = await puzzle([plate()]);
    expect(result.pieces).toHaveLength(12);
    expect(result.exact).toBe(12);
    const sum = await expectSoundPieces(result, 100 * 80 * 3);
    result.pieces.forEach((piece) => {
      expect(piece.cadBrep).toBeTruthy();
      expect(piece.height).toBeCloseTo(3, 6);
      expect(piece.elevation).toBeCloseTo(0, 6);
      expect(piece.color).toBe("#d97813");
    });
    const { blob, exportedCount, skipped } = await exportShapesToStep(result.pieces);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(12);
    const text = await blob.text();
    expect(text.match(/CYLINDRICAL_SURFACE/g)!.length).toBeGreaterThan(80);
    expect(text).not.toContain("B_SPLINE_SURFACE");
    // Read back, every piece is there with its size.
    const read = await importedShapesFromStepFile("puzzle.step", new TextEncoder().encode(text).buffer as ArrayBuffer);
    const back = read.shapes.flatMap((shape) => (shape.groupedShapes?.length ? shape.groupedShapes : [shape]));
    expect(back).toHaveLength(12);
    let volume = 0;
    for (const shape of back) volume += (await measured(shape)).volume;
    expect(Math.abs(volume - sum)).toBeLessThan(0.003 * sum);
  });

  it("leaves the play between any two pieces, no less anywhere and no more along the cuts", async () => {
    for (const play of [0.1, 0.4]) {
      const result = await puzzle([plate({ width: 60, depth: 40 })], { columns: 2, rows: 2, play });
      const narrow = await checkClearance(result.pieces, { threshold: play - 0.02 });
      expect([narrow.overlaps, narrow.touching, narrow.tight, narrow.unchecked]).toEqual([[], [], [], []]);
      const wide = await checkClearance(result.pieces, { threshold: play + 0.02 });
      expect(wide.tight.length).toBeGreaterThanOrEqual(4);
      wide.tight.forEach((gap) => expect(gap.gapMm).toBeCloseTo(play, 2));
    }
  });

  it("lets every piece be lifted out, and holds it in the plane", async () => {
    const runtime = await getManifoldRuntime();
    const result = await puzzle([plate()]);
    const solids = result.pieces.map((piece) => {
      const { vertices, faces } = meshForShape(piece);
      const mesh = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(vertices.flat()), triVerts: Uint32Array.from(faces.flat()) });
      mesh.merge();
      return runtime.Manifold.ofMesh(mesh);
    });
    const shared = (index: number, move: [number, number, number]) => {
      const others = runtime.Manifold.union(solids.filter((_, other) => other !== index));
      const moved = solids[index].translate(move);
      const both = moved.intersect(others);
      const volume = both.volume();
      [others, moved, both].forEach((value) => value.delete());
      return volume;
    };
    for (let index = 0; index < solids.length; index += 1) {
      for (const up of [0.5, 1.5, 2.9]) expect(shared(index, [0, up, 0])).toBeLessThan(1e-6);
      for (const [x, z] of [[2, 0], [-2, 0], [0, 2], [0, -2]] as const) expect(shared(index, [x, 0, z])).toBeGreaterThan(0.1);
    }
    solids.forEach((solid) => solid.delete());
  });

  it("cuts a body square to its flat side however it is turned, and along its straight sides", async () => {
    const lying = await puzzle([plate()]);
    let flat = 0;
    for (const piece of lying.pieces) flat += (await measured(piece)).volume;
    // How it is turned, and how large it then is across and up its flat side.
    const poses: [Partial<WorkplaneShape>, number, number][] = [
      [{ rotation: 30, x: 20, z: -10, elevation: 2 }, 100, 80],
      [{ rotationX: 90, elevation: 40 }, 100, 80],
      [{ rotationX: 35, rotation: 20, elevation: 40 }, 100, 80],
      [{ rotationZ: 90, elevation: 40 }, 80, 100],
      [{ mirrorX: true, rotation: 90 }, 80, 100],
    ];
    for (const [pose, across, up] of poses) {
      const turned = await puzzle([plate(pose)]);
      expect(turned.pieces).toHaveLength(12);
      expect(turned.exact).toBe(12);
      expect(turned.cell.width).toBeCloseTo(across / 4, 4);
      expect(turned.cell.height).toBeCloseTo(up / 3, 4);
      let sum = 0;
      for (const piece of turned.pieces) sum += (await measured(piece)).volume;
      expect(Math.abs(sum - flat)).toBeLessThan(0.01 * flat);
      // They lie where the body lay.
      const [before, after] = [boundsForShapes([plate(pose)]), boundsForShapes(turned.pieces)];
      for (const key of ["minX", "maxX", "minY", "maxY", "minZ", "maxZ"] as const) expect(after[key]).toBeCloseTo(before[key], 1);
    }
  });

  it("takes any outline: a heart, a star, a disc, a plate with rounded corners and holes", async () => {
    const holes = await cutGroup([plate({ kind: "roundedBox", radius: 8 }), plate({ kind: "cylinder", width: 20, depth: 20, size: 20, hole: true, x: 12, z: 7 })]);
    const shapes: [WorkplaneShape, number][] = [
      [plate({ kind: "heart", width: 100, depth: 100 }), 4],
      [plate({ kind: "star", width: 120, depth: 120, size: 120 }), 4],
      [plate({ kind: "cylinder", depth: 100 }), 4],
      [holes, 3],
    ];
    for (const [shape, rows] of shapes) {
      const result = await puzzle([shape], { rows });
      expect(result.pieces.length).toBeGreaterThan(5);
      expect(result.exact).toBe(result.pieces.length);
      await expectSoundPieces(result, (await measured(shape)).volume, 0.05);
      expect((await exportShapesToStep(result.pieces)).exportedCount).toBe(result.pieces.length);
    }
  });

  it("joins the selected bodies, takes the holes among them out and keeps raised and engraved parts", async () => {
    const parts = [
      plate(),
      plate({ kind: "cylinder", width: 30, depth: 30, size: 30, height: 2, elevation: 2.5, x: 5, z: 4 }),
      plate({ kind: "cylinder", width: 12, depth: 12, size: 12, height: 3, hole: true, x: -30, z: -20 }),
      plate({ width: 20, depth: 6, size: 20, height: 1, elevation: 2, hole: true, x: 30, z: 25 }),
    ];
    const result = await puzzle(parts);
    expect(result.exact).toBe(12);
    const disc = Math.PI * 15 ** 2 * 1.5;
    await expectSoundPieces(result, 100 * 80 * 3 + disc - Math.PI * 36 * 3 - 20 * 6);
    expect(Math.max(...result.pieces.map((piece) => piece.height))).toBeCloseTo(4.5, 5);
  });

  it("keeps a closed cavity inside a piece hollow", async () => {
    const parts = [plate({ height: 6 }), plate({ width: 5, depth: 5, size: 5, height: 2, elevation: 2, hole: true, x: 12.5, z: 0 })];
    const [hollow, solid] = [await puzzle(parts), await puzzle([plate({ height: 6 })])];
    expect(hollow.exact).toBe(12);
    let [left, full] = [0, 0];
    for (const [index, piece] of hollow.pieces.entries()) {
      left += (await measured(piece)).volume;
      full += (await measured(solid.pieces[index])).volume;
    }
    expect(full - left).toBeCloseTo(5 * 5 * 2, 0);
  });

  it("keeps the colours: of several bodies, of a group in several colours, of a bundle and of paint", async () => {
    const button = plate({ kind: "cylinder", width: 30, depth: 30, size: 30, height: 2, elevation: 2.5, x: 5, z: 4, color: "#0033cc" });
    const loose = [plate(), button];
    const group = await cutGroup([plate(), { ...button }], { multicolor: true });
    const bundle = { ...groupedShape([plate(), { ...button }])!, groupOperation: "bundle" as const };
    for (const [name, targets, second] of [["loose", loose, "#0033cc"], ["group", [group], "#0033cc"], ["bundle", [bundle], "#0033cc"]] as const) {
      const result = await puzzle([...targets]);
      const colors = new Set(result.pieces.flatMap((piece) => [...colorsOf(piece)]));
      expect([name, [...colors].sort()]).toEqual([name, ["#0033cc", "#d97813"]]);
      // The blue on the pieces is the button's top and wall, less the cuts: nothing bled onto the plate.
      let blue = 0;
      for (const piece of result.pieces.filter((entry) => entry.paint?.length)) {
        const { mesh, faceColors } = paintedWorldMesh(piece)!;
        mesh.faces.forEach((face, index) => {
          if (faceColors[index].toLowerCase() !== second) return;
          const [a, b, c] = face.map((corner) => mesh.vertices[corner]);
          if (![a, b, c].every((p) => Math.abs(p[1] - 4.5) < 1e-3)) return;
          blue += Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) / 2;
        });
      }
      expect(blue).toBeGreaterThan(0.95 * Math.PI * 225);
      expect(blue).toBeLessThan(Math.PI * 225);
    }
    const colors = new Set((await puzzle([plate({ paint: [stroke("#00aa55")] })])).pieces.flatMap((piece) => [...colorsOf(piece)]));
    expect([...colors].sort()).toEqual(["#00aa55", "#d97813"]);
    // All the paint rubbed out again is a body in its own colour, and leaves the others theirs.
    const rubbedOut = await puzzle([plate({ paint: [stroke("#00aa55"), stroke()] }), button]);
    expect([...new Set(rubbedOut.pieces.flatMap((piece) => [...colorsOf(piece)]))].sort()).toEqual(["#0033cc", "#d97813"]);
    // A group without Multicolor chosen does not show the paint on its parts, so it does not come back on the pieces.
    const hiding = groupedShape([plate({ paint: [stroke("#00aa55")] }), { ...button }])!;
    expect([...new Set((await puzzle([hiding])).pieces.flatMap((piece) => [...colorsOf(piece)]))].sort()).toEqual(["#0033cc", "#d97813"]);
  });

  it("keeps the colours of a bundle with a hole, which cuts what is beside the bundle and not its own bodies", async () => {
    const button = plate({ kind: "cylinder", width: 30, depth: 30, size: 30, height: 2, elevation: 2.5, x: 5, z: 4, color: "#0033cc" });
    const hole = plate({ kind: "cylinder", width: 10, depth: 10, size: 10, height: 12, elevation: -4, x: -30, z: 20, hole: true });
    const bundle = { ...groupedShape([button, hole])!, groupOperation: "bundle" as const };
    const result = await puzzle([plate(), bundle]);
    expect([...new Set(result.pieces.flatMap((piece) => [...colorsOf(piece)]))].sort()).toEqual(["#0033cc", "#d97813"]);
    await expectSoundPieces(result, 100 * 80 * 3 + Math.PI * 225 * 1.5 - Math.PI * 25 * 3);
  });

  it("keeps the colours of a group stretched with a turned part in it, and exact pieces where the kernel can", async () => {
    const parts = [plate(), plate({ width: 30, depth: 20, size: 30, height: 2, elevation: 2.5, rotation: 30, color: "#0033cc" })];
    for (const made of [groupedShape(parts)!, { ...groupedShape(parts)!, groupOperation: "bundle" as const }]) {
      const stretched = { ...made, width: made.width * 1.5 };
      expect(jigsawOpensGroup(stretched)).toBe(false);
      const body = (await mergedGroupBody({ ...stretched, groupOperation: undefined, multicolor: true }))!;
      expect((await jigsawShapes([body], OPTIONS) as Made).exact).toBe(0);
      const result = await jigsawShapes([body], OPTIONS, null, undefined, [stretched]) as Made;
      expect(result.exact).toBeGreaterThan(6);
      expect([...new Set(result.pieces.flatMap((piece) => [...colorsOf(piece)]))].sort()).toEqual(["#0033cc", "#d97813"]);
    }
  });

  it("cuts a plate with twenty letters or tiles in other colours without filling the memory", async () => {
    const tiles = Array.from({ length: 24 }, (_, i) => plate({ kind: "cylinder", width: 12, depth: 12, size: 12, height: 2, elevation: 2.5, x: -62 + 25 * (i % 6), z: -37 + 25 * Math.floor(i / 6), color: i % 2 ? "#0033cc" : "#ffcc00" }));
    const result = await puzzle([plate({ width: 150, depth: 110, size: 150 }), ...tiles], { columns: 5, rows: 4 });
    expect(result.pieces).toHaveLength(20);
    expect([...new Set(result.pieces.flatMap((piece) => [...colorsOf(piece)]))].sort()).toEqual(["#0033cc", "#d97813", "#ffcc00"]);
  }, 60_000);

  it("leaves a body resized with its roundings kept a mesh: its stored exact body has them stretched", async () => {
    const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
    await loadBrepWithOcct();
    const kernel = occtKernel()!;
    const block = kernel.translate(kernel.makeBox(100, 4, 80), -50, 0, -40);
    const upright = kernel.getSubShapes(block, "edge").filter((edge) => { const box = kernel.getBoundingBox(edge); return box.ymax - box.ymin > 3 && box.xmax - box.xmin < 1; });
    const rounded = kernel.fillet(block, upright, 5);
    const mesh = kernel.tessellate(rounded, { linearDeflection: 0.01, angularDeflection: 0.1 });
    const positions = Array.from(mesh.indices).flatMap((index) => [mesh.positions[index * 3], mesh.positions[index * 3 + 1], mesh.positions[index * 3 + 2]]);
    const body = (width: number) => plate({
      kind: "mesh", width, size: width, height: 4, importedMesh: { positions, baseWidth: 100, baseDepth: 80, baseHeight: 4, triangleCount: positions.length / 9 },
      cadBrep: kernel.toBREP(rounded), cadBrepFrame: { x: 0, z: 0, elevation: 0, width: 100, depth: 80, height: 4 },
      edgeTreatments: [{ kind: "fillet", amount: 5, edgeCount: 4 }] as unknown as WorkplaneShape["edgeTreatments"], edgeResizeMode: "preserve",
    });
    expect((await puzzle([body(100)])).exact).toBe(12);
    const wide = await puzzle([body(200)]);
    expect(wide.exact).toBe(0);
    await expectSoundPieces(wide, (200 * 80 - (4 - Math.PI) * 25) * 4);
  });

  it("engraves no number where the floor is too thin for it", async () => {
    const pocketed = [plate(), plate({ width: 84, depth: 64, size: 84, height: 4, elevation: 0.3, hole: true })];
    const result = await puzzle(pocketed, { columns: 3, rows: 2, numbers: true });
    // The pocket's floor is 0.3 mm thick: the numbers are engraved in the rim, where the body goes on above.
    const plain = await puzzle(pocketed, { columns: 3, rows: 2 });
    const runtime = await getManifoldRuntime();
    for (const [index, piece] of result.pieces.entries()) {
      const section = (shape: WorkplaneShape) => {
        const { vertices, faces } = meshForShape(shape);
        const mesh = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(vertices.flat()), triVerts: Uint32Array.from(faces.flat()) });
        mesh.merge();
        const solid = runtime.Manifold.ofMesh(mesh);
        const shadow = solid.rotate([90, 0, 0]).project();
        const area = shadow.area();
        [solid, shadow].forEach((value) => value.delete());
        return area;
      };
      expect(section(piece)).toBeCloseTo(section(plain.pieces[index]), 2);
    }
  });

  it("leaves the pieces and the tray of a standing plate above the workplane, beside one another", async () => {
    for (const stand of [{ rotationX: 90, elevation: 38.5, rotation: 30 }, { rotationX: 90, rotationZ: 20, elevation: 60 }, { rotationX: 50, elevation: 40 }]) {
      const body = plate(stand);
      const floor = Math.min(...meshForShape(body).vertices.map((vertex) => vertex[1]));
      const lowest = (shape: WorkplaneShape) => Math.min(...meshForShape(shape).vertices.map((vertex) => vertex[1]));
      const result = await puzzle([body], { spread: 4, tray: true });
      expect(result.exact).toBe(12);
      expect(Math.min(...result.pieces.map(lowest))).toBeCloseTo(floor, 2);
      expect(lowest(result.tray!)).toBeCloseTo(floor, 2);
      // The tray's STEP body lies where its mesh does.
      expect(result.tray!.cadBrepFrame!.elevation).toBeCloseTo(result.tray!.elevation ?? 0, 5);
      const close = await checkClearance([...result.pieces, result.tray!], { threshold: 3.9 });
      expect([close.overlaps.length, close.touching.length, close.tight.length]).toEqual([0, 0, 0]);
    }
  });

  it("lays the pieces apart without one touching another, numbered below, with a tray beside them", async () => {
    const result = await puzzle([plate()], { spread: 3, numbers: true, tray: true });
    expect(result.pieces).toHaveLength(12);
    expect(result.unnumbered).toBe(0);
    expect(result.exact).toBe(12);
    const close = await checkClearance(result.pieces, { threshold: 2.9 });
    expect([close.overlaps, close.touching, close.tight]).toEqual([[], [], []]);
    // Every number takes something out of its piece, a longer one more.
    const plain = await puzzle([plate()]);
    for (const [index, piece] of result.pieces.entries()) {
      const [without, engraved] = [(await measured(plain.pieces[index])).volume, (await measured(piece)).volume];
      expect(without - engraved).toBeGreaterThan(1);
      expect(without - engraved).toBeLessThan(40);
    }
    const tray = result.tray!;
    expect(tray.cadBrep).toBeTruthy();
    // Two bodies apart get a tray with a recess for each, exact as well.
    expect((await puzzle([plate({ width: 60, depth: 60, size: 60 }), plate({ width: 60, depth: 60, size: 60, x: 90 })], { tray: true })).tray!.cadBrep).toBeTruthy();
    expect(tray.width).toBeCloseTo(100 + 2 * 4.4, 2);
    expect(tray.depth).toBeCloseTo(80 + 2 * 4.4, 2);
    expect(tray.height).toBeCloseTo(1.6 + 3, 5);
    const pieces = boundsForShapes(result.pieces);
    expect(boundsForShapes([tray]).minX).toBeGreaterThan(pieces.maxX + 5);
    const [lined, bare] = [await measured(tray), await measured((await puzzle([plate()], { tray: true, trayLines: false })).tray!)];
    expect(lined.closed && bare.closed).toBe(true);
    expect(lined.parts).toBe(1);
    expect(bare.volume - lined.volume).toBeGreaterThan(20);
    const { exportedCount, skipped } = await exportShapesToStep([...result.pieces, tray]);
    expect([exportedCount, skipped]).toEqual([13, []]);
  });

  it("draws the lines into the tray of small angular pieces too", async () => {
    // The rounds at the feet of so small a tab are narrower than half a line of the usual width.
    const small = { columns: 5, rows: 4, tabShape: "angular", tabSize: 0.3, tray: true } as const;
    const made = async (trayLines: boolean) => (await puzzle([plate({ width: 50, depth: 40, size: 50 })], { ...small, trayLines })).tray!;
    const [lined, bare] = [await made(true), await made(false)];
    expect((await measured(bare)).volume - (await measured(lined)).volume).toBeGreaterThan(20);
    expect(await measured(lined)).toMatchObject({ closed: true, parts: 1 });
    expect(lined.cadBrep).toBeTruthy();
  });

  it("cuts letters into exact bodies, all of them, without the kernel's own figure for the volume of each", async () => {
    // Over flat faces with free-form edges the kernel took up to eleven seconds a piece for the volume, on the page for a
    // text, and got it wrong for some, which stayed meshes.
    await loadTextFonts();
    const result = await puzzle([plate({ kind: "text", text: "AB", width: 150, depth: 70, size: 150, height: 4 } as Partial<WorkplaneShape>)], { columns: 5, rows: 3 });
    expect(result.pieces.length).toBeGreaterThan(6);
    expect(result.exact).toBe(result.pieces.length);
    const { exportedCount, skipped } = await exportShapesToStep(result.pieces);
    expect([exportedCount, skipped]).toEqual([result.pieces.length, []]);
  });

  it("shows before what it cuts afterwards", async () => {
    const heart = plate({ kind: "heart", width: 120, depth: 120 });
    const seen = await jigsawOutline([heart]);
    expect(seen.outline).not.toBeNull();
    const layout = previewJigsaw(await getManifoldRuntime(), seen.outline!, OPTIONS);
    if ("error" in layout) throw new Error(layout.error);
    const result = await jigsawShapes([heart], OPTIONS, seen.outline);
    expect(result.pieces).toHaveLength(layout.pieces.length);
    result.pieces!.forEach((piece, index) => {
      const xs = layout.pieces[index].polygons[0].map((p) => p[0]);
      expect(piece.x).toBeCloseTo((Math.min(...xs) + Math.max(...xs)) / 2, 1);
    });
  });

  it("reads the plane of a body off its faces where it was baked into a mesh", async () => {
    const tilted = plate({ rotationX: 50, rotation: 15, elevation: 40 });
    const { vertices, faces } = meshForShape(tilted);
    const { u, v, w } = jigsawFrame({ numProp: 3, vertProperties: Float32Array.from(vertices.flat()), triVerts: Uint32Array.from(faces.flat()) }, []);
    const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    for (const [a, b] of [[u, v], [v, w], [u, w]]) expect(dot(a, b)).toBeCloseTo(0, 6);
    // Right-handed, seen from above, across to the right.
    expect(w[1]).toBeGreaterThan(0);
    expect(u[0]).toBeGreaterThan(0.5);
    const across = vertices.map((p) => dot(p, u));
    expect(Math.max(...across) - Math.min(...across)).toBeCloseTo(100, 3);
    const out = vertices.map((p) => dot(p, w));
    expect(Math.max(...out) - Math.min(...out)).toBeCloseTo(3, 3);
  });

  it("keeps pieces of a mesh as closed meshes, which the STEP file still takes", async () => {
    const { vertices, faces } = meshForShape(plate({ kind: "heart", width: 90, depth: 90 }));
    const mesh = plate({
      kind: "mesh", width: 90, depth: 90, size: 90,
      importedMesh: { positions: faces.flatMap((face) => face.flatMap((corner) => vertices[corner])), baseWidth: 90, baseDepth: 90, baseHeight: 3, triangleCount: faces.length, sourceFormat: "stl" },
    });
    const result = await puzzle([mesh], { columns: 3, rows: 3 });
    expect(result.exact).toBe(0);
    result.pieces.forEach((piece) => expect(piece.cadBrep).toBeUndefined());
    await expectSoundPieces(result, (await measured(mesh)).volume, 0.05);
    const { exportedCount } = await exportShapesToStep(result.pieces);
    expect(exportedCount).toBe(result.pieces.length);
  });

  it("comes back from a .lyl file as it was saved, and exports closed meshes", async () => {
    const result = await puzzle([plate({ color: "#00aa55" }), plate({ kind: "cylinder", width: 30, depth: 30, size: 30, height: 2, elevation: 2.5, color: "#ffcc00" })], { tray: true });
    const bundle = { ...groupedShape(result.pieces)!, name: "Puzzle", groupOperation: "bundle" as const };
    const bytes = await exportLylProject({
      projectName: "Puzzle", createdAt: 1, modifiedAt: 1, shapes: [bundle, result.tray!], history: [], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: "1", placementElevation: 0,
    } as unknown as Parameters<typeof exportLylProject>[0]);
    const { shapes } = await importLylProject(bytes as Uint8Array);
    expect(shapes).toHaveLength(2);
    expect(shapes[0].groupedShapes).toHaveLength(12);
    shapes[0].groupedShapes!.forEach((piece, index) => {
      expect(piece.cadBrep).toBe(bundle.groupedShapes![index].cadBrep);
      expect(piece.paint ?? null).toEqual(bundle.groupedShapes![index].paint ?? null);
    });
    for (const format of ["stl", "3mf", "obj"] as const) {
      const { bytes, triangles, merged, failed } = await meshExportFile([bundle], format, "Puzzle");
      expect(bytes.length).toBeGreaterThan(1000);
      expect(triangles).toBeGreaterThan(1000);
      expect([merged, failed]).toEqual([0, 0]);
    }
  });

  it("cuts a bundle of pieces made larger still as exact bodies", async () => {
    const result = await puzzle([plate({ width: 60, depth: 40, size: 60 })], { columns: 2, rows: 2 });
    const bundle = { ...groupedShape(result.pieces)!, groupOperation: "bundle" as const };
    const larger = { ...bundle, width: bundle.width * 1.5, depth: bundle.depth * 1.5, height: bundle.height * 1.5, size: bundle.size * 1.5 };
    const { exportedCount, skipped } = await exportShapesToStep([larger]);
    expect([exportedCount, skipped]).toEqual([4, []]);
  });

  it("says why nothing came of it", async () => {
    expect(await jigsawShapes([], OPTIONS)).toMatchObject({ pieces: null });
    expect(await jigsawShapes([plate({ hole: true })], OPTIONS)).toMatchObject({ pieces: null });
    expect(await jigsawShapes([plate({ hidden: true })], OPTIONS)).toMatchObject({ pieces: null });
    const small = await jigsawShapes([plate({ width: 20, depth: 20 })], OPTIONS, null, { units: "Imperial", scale: "1:1 (inches)", accuracy: 3, inchFormat: "decimal" });
    expect(small).toMatchObject({ pieces: null, error: expect.stringMatching(/in\b|"/) });
    expect(await jigsawShapes([plate()], { ...OPTIONS, columns: 1, rows: 1 })).toMatchObject({ pieces: null });
  });
});
