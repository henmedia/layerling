// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { cadShapeFromSketchLoft, cadShapeFromSketchProfile, cadShapeFromSketchSweep, shapeFromCadMesh, shapeFromRevolvedSketchProfile } from "@/lib/editorSketchCad";
import { cloneWorkplaneShapeSnapshot } from "@/lib/edgeTreatmentHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { shapeToManifoldSolid } from "@/lib/editorBooleans";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import { pathWire } from "@/lib/sketchCadWire";
import { openedSketch, sketchEditChange } from "@/lib/sketchEditChange";
import { sketchEdgesRenumbered } from "@/lib/sketchHoleFilled";
import { assertSketchReadAsBuilt } from "@/lib/sketchReadAsBuilt";
import { analyzeTriangleSoup, importedShapeFromSvgWithReport } from "@/lib/svgImport";
import { localizedError } from "@/lib/userErrors";
import { t } from "@/lib/i18n";
import { sketchProfileFromSvg, svgBarOverlap, svgSketchIsClosed, svgSketchMatchesMesh } from "@/lib/svgSketch";
import type { SketchPoint, SketchProfile, SketchStroke, WorkplaneShape } from "@/types/layerling";

/*
 * A bar across a U, built by the sketch worker itself with the real kernel: the same bodies as of a bar that reaches past
 * the arms. Up to 1.213.0 the bar was a hole; the kernel then built the bar alone and left the U out.
 */
function occtDir() {
  return dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
}
vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
  CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(occtDir()).href,
}));
vi.mock("occt-wasm", async (importOriginal) => {
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm: join(occtDir(), "occt-wasm.wasm") })) as typeof original.OcctKernel.init;
  return original;
});

type Listener = { onmessage: ((event: { data: unknown }) => void) | null };
let page: Listener | null = null;
const inside: { location: Location; postMessage: (message: unknown) => void; onmessage: ((event: { data: unknown }) => void) | null } = {
  location: window.location,
  postMessage: (message) => page?.onmessage?.({ data: message }),
  onmessage: null,
};
let cad: OcctKernel;
beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(resolve("apps/web/public") + "/").href);
  (globalThis as unknown as { self: unknown }).self = inside;
  (globalThis as unknown as { Worker: unknown }).Worker = class {
    onmessage: Listener["onmessage"] = null;
    onerror = null;
    onmessageerror = null;
    constructor() { page = this; }
    postMessage(message: unknown) { inside.onmessage!({ data: structuredClone(message) }); }
    terminate() {}
  };
  await import("@/workers/sketchCad.worker");
  cad = await (await import("occt-wasm")).OcctKernel.init();
});

type Corners = Array<[number, number]>;
const u: Corners = [[0, 0], [40, 0], [40, 30], [30, 30], [30, 10], [10, 10], [10, 30], [0, 30]];
const box = (x0: number, z0: number, x1: number, z1: number): Corners => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const bar = box(2, 20, 38, 25);
const sketch = (outlines: Corners[], dx = 0): SketchProfile => ({
  points: outlines.flatMap((corners, index) => corners.map(([x, z], at): SketchPoint => ({ id: `${index}-${at}`, x: x + dx, z }))),
  segments: outlines.flatMap((corners, index) => corners.map((_, at) => ({ id: `s${index}-${at}`, startId: `${index}-${at}`, endId: `${index}-${(at + 1) % corners.length}`, kind: "line" as const }))),
});
/** The bodies of a shape added up, an overlap of two counted twice, and what they fill together. */
async function volumes(shape: WorkplaneShape) {
  const solid = shapeToManifoldSolid(await getManifoldRuntime(), shape, [])!;
  const together = solid.volume();
  solid.delete();
  return { added: Math.abs(analyzeTriangleSoup(shape.importedMesh!.positions).volume), together };
}
const exact = (shape: WorkplaneShape) => {
  const solid = cad.fromBREP(shape.cadBrep!);
  expect(cad.isValid(solid)).toBe(true);
  return cad.getVolume(solid);
};
const stepVolume = (shape: WorkplaneShape) => cad.getVolume(cad.importStep(cad.exportStep(cad.fromBREP(shape.cadBrep!))));

describe("a bar across a U as a body (gp33-92)", () => {
  it("extruded, without holes, in STEP: both bodies whole, as two that cross", async () => {
    const past = await cadShapeFromSketchProfile(sketch([u, box(-2, 20, 42, 25)]), 10);
    expect(exact(past)).toBeCloseTo(8000 + 2200, 3);
    for (const outlines of [[u, bar], [bar, u], [u, [...bar].reverse()]]) {
      for (const silhouette of [false, true]) {
        const shape = await cadShapeFromSketchProfile({ ...sketch(outlines), ...(silhouette ? { silhouette: true } : {}) }, 10);
        expect(exact(shape)).toBeCloseTo(8000 + 1800, 3);
        expect(stepVolume(shape)).toBeCloseTo(9800, 3);
        const { added, together } = await volumes(shape);
        expect(added).toBeCloseTo(9800, 1);
        expect([shape.width, shape.depth]).toEqual([40, 30]);
        // What is seen and printed: the overlap is there once.
        expect([9000, 9800].some((volume) => Math.abs(together - volume) < 0.5), `${together}`).toBe(true);
      }
    }
  });

  it("turned and swept: every part of the section", async () => {
    const turn = async (outlines: Corners[]) => exact(await shapeFromRevolvedSketchProfile(sketch(outlines, -60), { sweepAngle: 360 }));
    expect(await turn([u, bar])).toBeCloseTo(await turn([u]) + await turn([bar]), 1);
    const path = { points: [{ id: "a", x: 20, z: 60 }, { id: "b", x: 20, z: 160 }], segments: [{ id: "path", startId: "a", endId: "b", kind: "line" as const, construction: true }] };
    const drawn = sketch([u, bar]);
    const swept = await cadShapeFromSketchSweep({ points: [...drawn.points, ...path.points], segments: [...drawn.segments, ...path.segments] });
    expect(exact(swept)).toBeCloseTo(98000, 2);
  });

  it("as a line, widened and set in: no more cut through than a bar past the arms", async () => {
    // Worked out by hand: the U and the bar each with its line, the crossings once.
    const area = async (profile: SketchProfile) => exact(await cadShapeFromSketchProfile(profile, 1));
    const line = (align: SketchStroke["align"]): SketchStroke => ({ width: 1, align, join: "miter", cap: "flat" });
    // Widened: 42 x 32 less 18 x 20 is the U, the bar 38 x 7 lies in the opening over 18 mm of it.
    expect(await area({ ...sketch([u, bar]), stroke: line("grow") })).toBeCloseTo(42 * 32 - 18 * 20 + 18 * 7, 3);
    // Set in: 38 x 28 less 22 x 20, the bar 34 x 3 over 22 mm of opening.
    expect(await area({ ...sketch([u, bar]), stroke: line("shrink") })).toBeCloseTo(38 * 28 - 22 * 20 + 22 * 3, 3);
    expect(await area({ ...sketch([u, bar]), inset: { distance: 1, radius: 0 } })).toBeCloseTo(38 * 28 - 22 * 20 + 22 * 3, 3);
  });

  it("a loft is refused as for two outlines", async () => {
    const place = { centerX: 0, centerZ: 0, x: 0, z: 0, y: 0, rotation: 0 };
    const section = (outlines: Corners[], y: number) => ({ profile: sketch(outlines), filled: sketch(outlines), place: { ...place, y } });
    const refused = async (outlines: Corners[]) => cadShapeFromSketchLoft([section(outlines, 0), section(outlines, 10)]).then(() => "built", (error: Error) => error.message);
    expect(await refused([u, box(2, 2, 38, 8)])).toBe("built");
    expect(await refused([u, bar])).toBe(await refused([u, box(-2, 20, 42, 25)]));
    expect(await refused([u, bar])).not.toBe("built");
  });
});

describe("a bar across a U in an SVG (gp33-92)", () => {
  const read = async (content: string) => {
    const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 30" width="40mm" height="30mm">${content}</svg>`;
    const mesh = { ...importedShapeFromSvgWithReport("a.svg", source).shape, mirrorZ: true };
    // As the import does it (svgAsSketch in LayerlingEditor.tsx).
    const profile = sketchProfileFromSvg(source)!;
    const sketched = await cadShapeFromSketchProfile(profile, mesh.height);
    const overlap = svgBarOverlap(await getManifoldRuntime(), profile);
    const joined = Math.abs(analyzeTriangleSoup(mesh.importedMesh!.positions).volume) / mesh.height;
    return { taken: svgSketchIsClosed(sketched) && svgSketchMatchesMesh(sketched, mesh, undefined, overlap), area: exact(sketched) / mesh.height, overlap, joined };
  };
  it.each([
    ["two paths", `<path d="M0 0H40V30H30V10H10V30H0Z"/><path d="M2 20H38V25H2Z"/>`],
    ["a path and a rect", `<path d="M0 0H40V30H30V10H10V30H0Z"/><rect x="2" y="20" width="36" height="5"/>`],
    ["one path", `<path d="M0 0H40V30H30V10H10V30H0Z M2 20H38V25H2Z"/>`],
  ])("%s: comes in as a sketch body of 980 mm2", async (_name, content) => {
    const { taken, area, overlap, joined } = await read(content);
    expect(area).toBeCloseTo(980, 3);
    expect([overlap, joined].map(Math.round)).toEqual([80, 900]);
    expect(taken).toBe(true);
  });
  it("curved arms and a bar with round ends", async () => {
    const { taken, overlap } = await read(`<path d="M0 0H40V25A5 5 0 0 1 30 25V15A10 10 0 0 0 10 15V25A5 5 0 0 1 0 25Z"/><path d="M5 18H35A2.5 2.5 0 0 1 35 23H5A2.5 2.5 0 0 1 5 18Z"/>`);
    expect(overlap).toBeGreaterThan(50);
    expect(taken).toBe(true);
  });
  it("outlines that merely cross stay the mesh they were", async () => {
    const { taken, area, overlap } = await read(`<path d="M0 0H20V20H0Z"/><path d="M12 8H32V28H12Z"/>`);
    expect([Math.round(area), overlap, taken]).toEqual([800, 0, false]);
  });
  it("a U with a true hole comes in as before", async () => {
    const { taken, area, overlap } = await read(`<path fill-rule="evenodd" d="M0 0H40V30H30V10H10V30H0Z M2 2H38V8H2Z"/>`);
    expect(area).toBeCloseTo(800 - 216, 3);
    expect(overlap).toBe(0);
    expect(taken).toBe(true);
  });
});

describe("a body 1.213.0 built with the bar as a hole (gp33-92)", () => {
  const blank = { id: "b", name: "B", kind: "mesh", color: "#fff", x: 0, z: 0, elevation: 0, rotation: 0, size: 1, width: 1, depth: 1, height: 1 } as WorkplaneShape;
  const stored = (solid: ShapeHandle, profile: SketchProfile, more: Partial<WorkplaneShape> = {}): WorkplaneShape => {
    const brep = cad.toBREP(solid);
    const mesh = cad.tessellate(solid, { linearDeflection: 0.05, angularDeflection: 0.2 });
    const shape = shapeFromCadMesh({ ...blank }, new Float32Array(mesh.positions), new Float32Array(mesh.normals), new Uint32Array(mesh.indices), brep)!;
    return { ...shape, sketchProfile: profile, sketchOperation: "extrude", ...more };
  };
  const prism = (corners: Corners, height = 10) => cad.extrude(cad.makeFace(pathWire(cad, cadSketchRegions(sketch([corners]))[0].outer)), 0, height, 0);
  /** What the plain extrusion gave, the bar alone, and what a way that cuts holes gave. */
  const olds = () => [stored(prism(bar), sketch([u, bar])), stored(cad.cut(prism(u), prism(bar)), sketch([u, bar]))];

  it("is not built anew when it was only resized; one built now is, and any other sketch", async () => {
    for (const old of olds()) await expect(assertSketchReadAsBuilt({ ...old, width: old.width * 2 })).rejects.toThrow();
    const now = await cadShapeFromSketchProfile(sketch([u, bar]), 10);
    await expect(assertSketchReadAsBuilt({ ...now, width: 80, height: 5 })).resolves.toBeUndefined();
    const lined = await cadShapeFromSketchProfile({ ...sketch([u, bar]), stroke: { width: 1, align: "center", join: "miter", cap: "flat" } }, 10);
    await expect(assertSketchReadAsBuilt({ ...lined, width: 80 })).resolves.toBeUndefined();
    const turned = await shapeFromRevolvedSketchProfile(sketch([u, bar], -60), { sweepAngle: 270 });
    await expect(assertSketchReadAsBuilt({ ...turned, height: 60 })).resolves.toBeUndefined();
    await expect(assertSketchReadAsBuilt(stored(prism(u), sketch([u, box(2, 2, 38, 8)])))).resolves.toBeUndefined();
  });

  it("turned round an axis it does not fill up when only its settings change", async () => {
    const old = stored(prism(u), sketch([u, bar], -60), { sketchOperation: "revolve", sketchRevolve: { sweepAngle: 270 } });
    const refused = await assertSketchReadAsBuilt(old).then(() => null, (error: Error) => error);
    expect(refused).not.toBeNull();
    expect(localizedError(refused!.message)).toBe(t("status.revolveSettingsFailed"));
    // The panel's fields and the AI bridge build such a body in one place: asked there, before anything is built.
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    const rebuild = editor.slice(editor.indexOf("const revolvedShapeWithSettings = "));
    expect(rebuild.indexOf("await assertSketchReadAsBuilt(source)")).toBeGreaterThan(0);
    expect(rebuild.indexOf("await assertSketchReadAsBuilt(source)")).toBeLessThan(rebuild.indexOf("await shapeFromRevolvedSketchProfile("));
  });

  it("a chamfer on it is not taken for another sketch: the body before it is compared, new or old", async () => {
    const settings = { sketchOperation: "revolve" as const, sketchRevolve: { sweepAngle: 270 } };
    const chamfered = (before: WorkplaneShape): WorkplaneShape => {
      const cut = cad.getSubShapes(cad.fromBREP(before.cadBrep!), "solid").map((solid) => cad.chamfer(solid, cad.getSubShapes(solid, "edge").filter((edge) => cad.curveType(edge) === "circle"), 2));
      const treated = stored(cad.makeCompound(cut), before.sketchProfile!, { sketchOperation: "revolve", sketchRevolve: before.sketchRevolve });
      const feature = { id: "c", kind: "chamfer" as const, amount: 2, segments: 1, edgeCount: 1 };
      return { ...treated, edgeTreatments: [feature], edgeTreatmentHistory: [{ id: "c", createdAt: 0, feature, before: cloneWorkplaneShapeSnapshot(before) }] } as WorkplaneShape;
    };
    const now = await shapeFromRevolvedSketchProfile(sketch([u, bar], -60), settings.sketchRevolve);
    const treated = chamfered(now);
    expect(exact(treated)).toBeLessThan(0.985 * exact(now));
    await expect(assertSketchReadAsBuilt(treated)).resolves.toBeUndefined();
    // Saved in the design and opened again too.
    const bytes = await exportLylProject({ projectId: "p", projectName: "P", createdAt: 0, modifiedAt: 0, shapes: [treated], history: [], historyIndex: 0, assets: [], compressionLevel: 1 });
    const [opened] = (await importLylProject(bytes)).shapes;
    expect(opened.edgeTreatmentHistory).toHaveLength(1);
    await expect(assertSketchReadAsBuilt(opened)).resolves.toBeUndefined();
    // Hollowed: the same record, far more gone.
    const solids = cad.getSubShapes(cad.fromBREP(now.cadBrep!), "solid");
    const hollowed = { ...treated, importedMesh: stored(solids[1], now.sketchProfile!).importedMesh };
    await expect(assertSketchReadAsBuilt(hollowed)).resolves.toBeUndefined();
    // A history without its mesh: the body itself is compared, as one without a history.
    const { importedMesh: _gone, ...bare } = now;
    await expect(assertSketchReadAsBuilt({ ...now, edgeTreatmentHistory: [{ ...treated.edgeTreatmentHistory![0], before: bare as WorkplaneShape }] })).resolves.toBeUndefined();
    const holed = await shapeFromRevolvedSketchProfile(sketch([u], -60), settings.sketchRevolve);
    await expect(assertSketchReadAsBuilt(chamfered({ ...holed, sketchProfile: sketch([u, bar], -60) }))).rejects.toThrow();
  });

  it("stays when its sketch is opened and finished without a change", () => {
    for (const old of olds()) {
      const profile = old.sketchProfile!;
      const opened = openedSketch(old, "extrude", profile, profile);
      expect(sketchEditChange(opened, old, { profile, operation: "extrude", revolve: {} })).toBe("none");
    }
  });

  it("its edges are found by their places where the bar becomes or was a hole, else by their numbers", async () => {
    const inArm = sketch([u, box(2, 20, 8, 25)]);
    const [across, hole, moved] = [
      await cadShapeFromSketchProfile(sketch([u, bar]), 10), await cadShapeFromSketchProfile(inArm, 10), await cadShapeFromSketchProfile(sketch([u, box(2, 18, 37, 25)]), 10),
    ];
    const edges = (shape: WorkplaneShape) => cad.getSubShapes(cad.fromBREP(shape.cadBrep!), "edge").length;
    expect([edges(across), edges(hole), edges(moved)]).toEqual([36, 36, 36]);
    expect(sketchEdgesRenumbered(across, hole)).toBe(true);
    expect(sketchEdgesRenumbered(hole, across)).toBe(true);
    expect(sketchEdgesRenumbered(across, moved)).toBe(false);
    expect(sketchEdgesRenumbered(hole, { ...hole, sketchProfile: sketch([u, box(3, 20, 8, 25)]) })).toBe(false);
  });
});
