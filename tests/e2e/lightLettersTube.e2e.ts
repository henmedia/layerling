import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { JSDOM } from "jsdom";
import "./helpers/realSketchWorkerHarness";
import type { ManifoldToplevel } from "manifold-3d";
import { restoreGroupedChildren } from "@/lib/editorBooleans";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { LIGHT_COVER_COLOR, LIGHT_HOUSING_COLOR, lightLettersOf, lightLettersShape, lightLinesFromSketch, lightOutlineFromSvg, lightOutlineWithSketch, regeneratedLightLettersShape } from "@/lib/editorLightLetters";
import { getManifoldRuntime } from "@/lib/editorMeshCore";
import { LIGHT_LETTERS_DEFAULTS, lightLettersStart, normalizeLightOutline, type LightLettersSettings, type LightRing } from "@/lib/lightLetters";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { checkPrint } from "@/lib/printCheck";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Channels for an LED tube (Discussion #3276) as bodies, with the real 2D kernel, the real sketch worker and the real CAD
 * kernel: exact, closed, in one piece, with room for the tube and a grip on it, from words, from a cat and from open lines.
 */

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () => (ready ??= (async () => {
      raw = await OcctKernel.init({ wasm });
      brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(raw));
      return brep;
    })()),
  };
});

// An SVG is read with the browser's parser, which node has not.
(globalThis as unknown as { DOMParser: unknown }).DOMParser ??= new JSDOM("").window.DOMParser;

let runtime: ManifoldToplevel;
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
beforeAll(async () => {
  runtime = await getManifoldRuntime();
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
}, 60_000);

const set = (patch: Partial<LightLettersSettings> = {}): LightLettersSettings => ({ ...LIGHT_LETTERS_DEFAULTS, ...lightLettersStart("channel"), ...patch });
const bodies = (shape: WorkplaneShape): WorkplaneShape[] => (shape.groupedShapes?.length ? shape.groupedShapes.flatMap(bodies) : [shape]);

/** A body where it stands in the design, as the exact 3D kernel's solid: one that is not closed is refused by it. */
function solidOf(body: WorkplaneShape) {
  const { positions } = body.importedMesh!;
  const vertices = new Float32Array(positions.length);
  for (let at = 0; at < positions.length; at += 3) {
    vertices[at] = positions[at] + body.x;
    vertices[at + 1] = positions[at + 1] + (body.elevation ?? 0);
    vertices[at + 2] = positions[at + 2] + body.z;
  }
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: vertices, triVerts: Uint32Array.from({ length: positions.length / 3 }, (_, index) => index) });
  mesh.merge();
  const solid = new runtime.Manifold(mesh);
  expect(solid.status(), body.name).toBe("NoError");
  return solid;
}
const expectSound = (sign: WorkplaneShape) => {
  for (const body of restoreGroupedChildren(sign)) {
    expect(body.cadBrep, `${body.name} is exact`).toBeTruthy();
    expect(solidOf(body).decompose(), `${body.name} is one piece`).toHaveLength(1);
  }
};
/** A straight tube along x, `width` by `height`, standing on `floor`. */
const bar = (length: number, width: number, height: number, floor: number) => runtime.Manifold.cube([length, height, width], true).translate([0, floor + height / 2, 0]);

const CAT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 150" width="160mm" height="150mm"><path fill="none" stroke="#000" d="M60 140 C20 140 10 100 22 70 L26 12 L62 36 C74 32 86 32 98 36 L134 12 L138 70 C150 100 140 140 100 140"/><path fill="none" stroke="#000" d="M64 96 Q72 108 80 96 Q88 108 96 96"/></svg>`;
const straight = normalizeLightOutline({ rings: [], lines: [[[0, 0], [100, 0]]] })!;

describe("an LED tube holder as a body", () => {
  it.each([
    ["Open", "Multilanguage", "middle", "round", "full", 100], ["RA8", "Sans", "middle", "cut", "bars", 120], ["Qg&", "Serif", "middle", "round", "bars", 200],
    ["Hey", "Script", "middle", "round", "full", 160], ["BE", "Rounded", "outline", "round", "full", 180], ["S4", "Stencil", "outline", "cut", "bars", 150],
  ] as const)("comes out sound: %s in %s, %s, %s, floor %s, %d mm high", async (text, font, way, corners, channelFloor, height) => {
    const sign = await lightLettersShape(set({ text, font, way, corners, channelFloor, height, mount: "screws" }), null);
    expect(sign).toMatchObject({ name: "LED tube holder", groupOperation: "bundle" });
    expect(bodies(sign).every(({ name, color }) => name.startsWith("Channel") && color === LIGHT_HOUSING_COLOR)).toBe(true);
    expectSound(sign);
  });

  it("takes the tube with its room on either side, standing out as far as asked, and holds it by nothing but its ribs", async () => {
    const settings = set({ source: "outline", way: "outline", height: 100, cable: "none", clearance: 0.3 });
    const [loose] = restoreGroupedChildren(await lightLettersShape({ ...settings, grip: 0 }, straight)).map(solidOf);
    expect(loose.intersect(bar(90, 6, 12, 2.001)).volume()).toBeLessThan(0.01);
    expect(loose.intersect(bar(90, 6.5, 12, 2.001)).volume()).toBeLessThan(0.01);
    expect(loose.intersect(bar(90, 6.8, 12, 2.001)).volume()).toBeGreaterThan(50);
    expect(loose.intersect(bar(90, 6, 12, 1.9)).volume()).toBeGreaterThan(40);
    // The walls end 4 mm below the top of the tube.
    expect(loose.boundingBox().max[1]).toBeCloseTo(2 + 12 - 4, 3);
    const [held] = restoreGroupedChildren(await lightLettersShape({ ...settings, grip: 0.3 }, straight)).map(solidOf);
    const pressed = held.intersect(bar(90, 6, 12, 2.001)).volume();
    expect(pressed).toBeGreaterThan(0.1);
    expect(pressed).toBeLessThan(20);
  });

  it("with only bars for a floor has nothing below it, and no rib hangs over a gap", async () => {
    const settings = set({ source: "outline", way: "outline", height: 100, channelFloor: "bars", cable: "every", clearance: 1, grip: 0.5 });
    const sign = await lightLettersShape(settings, straight);
    expectSound(sign);
    const [body] = restoreGroupedChildren(sign).map(solidOf);
    expect(body.boundingBox().min[1]).toBeCloseTo(0, 3);
    // Whatever stands just above the floor stands on it.
    const [below, above] = [1, 3.5].map((level) => body.rotate([90, 0, 0]).slice(level));
    expect(above.subtract(below).area()).toBeLessThan(0.05);
  });

  it("follows a cat drawn with open lines, as large as it was drawn, its mouth in its face", async () => {
    const { outline, height } = lightOutlineFromSvg(CAT, "channel");
    expect(outline.lines).toHaveLength(2);
    const sign = await lightLettersShape(set({ source: "outline", way: "outline", height }), outline);
    expectSound(sign);
    const [face, mouth] = restoreGroupedChildren(sign).map(solidOf).sort((a, b) => b.volume() - a.volume()).map((solid) => solid.boundingBox());
    for (const axis of [0, 2]) {
      expect(mouth.min[axis]).toBeGreaterThan(face.min[axis] + 20);
      expect(mouth.max[axis]).toBeLessThan(face.max[axis] - 20);
    }
    // The same drawing has no outline a housing could have.
    expect(lightOutlineFromSvg(CAT.replaceAll('fill="none"', 'fill="#000"'), "channel").outline.rings.length).toBeGreaterThan(0);
  });

  it("follows the line of a sketch built as a stroke where it stands, and only the outline of any other body", async () => {
    const at = (id: string, x: number, z: number) => ({ id, x, z });
    const line = { kind: "line" as const, construction: false };
    const sketch = {
      id: "s", kind: "sketch", name: "Sketch", x: 40, z: -10, elevation: 0, width: 62, depth: 42, height: 5, size: 62, rotation: 0, color: "#888888", hole: false,
      sketchProfile: {
        points: [at("a", -30, -20), at("b", 30, -20), at("c", 30, 20)],
        segments: [{ ...line, id: "ab", startId: "a", endId: "b" }, { ...line, id: "bc", startId: "b", endId: "c" }],
        stroke: { width: 2, align: "center", join: "miter", cap: "flat" },
      },
    } as unknown as WorkplaneShape;
    const points = lightLinesFromSketch(sketch)!.flat();
    const reach = (axis: 0 | 1) => [Math.min(...points.map((point) => point[axis])), Math.max(...points.map((point) => point[axis]))].map(Math.round);
    expect([reach(0), reach(1)]).toEqual([[10, 70], [-30, 10]]);
    expect(lightLinesFromSketch({ ...sketch, rotationX: 90 } as WorkplaneShape)).toBeNull();
    const ring: LightRing = [[0, 0], [10, 0], [10, 10]];
    expect(lightOutlineWithSketch({ rings: [ring] }, { ...sketch, sketchProfile: undefined })).toEqual({ rings: [ring] });
  });

  it("is one bundle however few its parts: saved, opened, exported, and made anew as what it is", async () => {
    const settings = set({ source: "outline", way: "outline", height: 100 });
    const sign = await lightLettersShape(settings, straight);
    expect(sign.groupedShapes).toHaveLength(1);
    expect(lightLettersOf(sign)).toEqual({ settings, outline: straight });
    const file = await exportLylProject({ projectId: "tube", projectName: "Tube", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000, shapes: [sign], history: [editorHistoryEntry([sign], [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    const [opened] = (await importLylProject(file)).shapes;
    expect(lightLettersOf(opened)).toEqual({ settings, outline: straight });
    expect(opened.groupedShapes).toHaveLength(1);
    expectSound(opened);
    const { blob, skipped } = await exportShapesToStep([sign]);
    expect(skipped).toEqual([]);
    expect((await blob.text()).match(/MANIFOLD_SOLID_BREP/g)).toHaveLength(1);
    // From a holder to housings and back: the name goes with it, a name of one's own stays.
    const letters = await regeneratedLightLettersShape(sign, { ...LIGHT_LETTERS_DEFAULTS, text: "I" }, null);
    expect(letters.name).toBe("Light letters");
    expect(bodies(letters).map(({ color }) => color)).toEqual([LIGHT_HOUSING_COLOR, LIGHT_COVER_COLOR]);
    expect((await regeneratedLightLettersShape({ ...letters, name: "Bar sign" }, settings, straight)).name).toBe("Bar sign");
    expect((await regeneratedLightLettersShape(letters, settings, straight)).name).toBe("LED tube holder");
  });

  it("prints as it lies: no part floats and every one stands on the plate", async () => {
    const sign = await lightLettersShape(set({ text: "Oi" }), null);
    const report = await checkPrint([sign], {});
    expect(report.openMeshes ?? []).toEqual([]);
    expect(report.pieces.map(({ onPlate, floating }) => [onPlate, floating])).toEqual([[true, false], [true, false]]);
    expect(report.thinWalls?.places ?? []).toEqual([]);
    for (const part of restoreGroupedChildren(sign)) expect(part.elevation ?? 0).toBeCloseTo(0, 3);
  });
});
