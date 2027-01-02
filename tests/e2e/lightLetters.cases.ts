// The tests of lightLetters.part1.e2e.ts to part4.e2e.ts, which share them out via partOfTests.ts.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, vi } from "vitest";
import { itOfPart } from "../unit/partOfTests";
const it = itOfPart([1, 4, 7, 13]);
import { JSDOM } from "jsdom";
import "./helpers/realSketchWorkerHarness";
import type { ManifoldToplevel } from "manifold-3d";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { getManifoldRuntime, meshAabb } from "@/lib/editorMeshCore";
import { restoreGroupedChildren } from "@/lib/editorBooleans";
import { editorHistoryEntry } from "@/lib/editorHistory";
import {
  LIGHT_COVER_COLOR,
  LIGHT_HOUSING_COLOR,
  lightLetterColors,
  lightLetterPoses,
  lightLettersOf,
  lightLettersShape,
  lightOutlineFromLoops,
  lightOutlineFromSvg,
  regeneratedLightLettersShape,
} from "@/lib/editorLightLetters";
import { groupMarksOf } from "@/lib/groupMarks";
import { t } from "@/lib/i18n";
import { LIGHT_LETTERS_DEFAULTS, lightOutlineSize, MAX_LIGHT_OUTLINE_POINTS, type LightLettersSettings } from "@/lib/lightLetters";
import { lightLettersPlan } from "@/lib/lightLettersPlan";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { checkPrint } from "@/lib/printCheck";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Light letters built as the editor builds them, with the real 2D kernel, the real sketch worker and the real CAD kernel:
 * every part an exact body with a closed mesh, the covers fitting their housings, the sign saved, opened, exported to STEP
 * and made anew with other settings.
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

const set = (patch: Partial<LightLettersSettings> = {}): LightLettersSettings => ({ ...LIGHT_LETTERS_DEFAULTS, ...patch });
const bodies = (shape: WorkplaneShape): WorkplaneShape[] => (shape.groupedShapes?.length ? shape.groupedShapes.flatMap(bodies) : [shape]);

/** Edges of a triangle soup that do not have a triangle on either side, the other way round: 0 for a closed body. */
function openEdges(positions: ArrayLike<number>) {
  const ids = new Map<string, number>();
  const corners: number[] = [];
  for (let at = 0; at < positions.length; at += 3) {
    const cell = [0, 1, 2].map((axis) => Math.round(positions[at + axis] * 500));
    let id: number | undefined;
    // A corner on the border between two cells is still the one beside it.
    for (let near = 0; near < 27 && id === undefined; near += 1) id = ids.get(`${cell[0] + (near % 3) - 1},${cell[1] + (Math.floor(near / 3) % 3) - 1},${cell[2] + Math.floor(near / 9) - 1}`);
    if (id === undefined) ids.set(cell.join(), id = ids.size);
    corners.push(id);
  }
  const edges = new Map<string, number>();
  for (let at = 0; at < corners.length; at += 3) {
    for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
      if (corners[at + a] === corners[at + b]) continue;
      const key = `${corners[at + a]}>${corners[at + b]}`;
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  return [...edges].filter(([key, count]) => (edges.get(key.split(">").reverse().join(">")) ?? 0) !== count).length;
}

/** A body where it stands in the design, as the exact 3D kernel's solid. */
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
  for (const body of bodies(sign)) {
    expect(body.cadBrep, `${body.name} is exact`).toBeTruthy();
    expect(openEdges(body.importedMesh!.positions), `${body.name} is closed`).toBe(0);
  }
};

describe("light letters as bodies", () => {
  it("are a housing and a cover for each letter, exact and closed, in two colours in one bundle", async () => {
    const steps: number[] = [];
    const sign = await lightLettersShape(set({ text: "Bäh" }), null, { onProgress: (done, total) => steps.push(done, total) });
    expect(sign).toMatchObject({ name: "Light letters", groupOperation: "bundle", x: 0, z: 0, elevation: 0 });
    expect(bodies(sign).map(({ name }) => name)).toEqual(["Housing B", "Housing ä", "Housing h", "Cover B", "Cover ä", "Cover h"]);
    expect(bodies(sign).map(({ color }) => color)).toEqual([...Array(3).fill(LIGHT_HOUSING_COLOR), ...Array(3).fill(LIGHT_COVER_COLOR)]);
    expect(bodies(sign).every(({ finish }) => finish === undefined)).toBe(true);
    expect(steps).toEqual([1, 6, 2, 6, 3, 6, 4, 6, 5, 6, 6, 6]);
    expectSound(sign);
  });

  // Letters with islands, dots, thin and thick strokes and sharp corners, in different fonts, covers and heights.
  it.each([
    ["O8&", "Multilanguage", "on", 100], ["AWMX", "Sans", "in", 60], ["%Qi", "Serif", "fused", 120], ["Rgß", "Script", "in", 90],
    ["a3@", "Monospace", "on", 75], ["CÅk", "Rounded", "fused", 150], ["S5z", "Stencil", "on", 220],
    // The kernel loses a piece of this W's cover when its ribs are joined all at once; one by one it is whole.
    ["W", "Monospace", "on", 50],
  ] as const)("come out sound: %s in %s, cover %s, %d mm high", async (text, font, cover, height) => {
    expectSound(await lightLettersShape(set({ text, font, cover, height, wall: text === "W" ? 1.6 : 2, cable: "every", mount: "keyholes", guide: "rails" }), null));
  });

  it.each(["bar", "contour", "plate"] as const)("joined by a %s are one body, with a cover for every letter", async (base) => {
    const sign = await lightLettersShape(set({ text: "Hi 5", height: 70, base, guide: "mark", mount: "screws", through: "strip" }), null);
    expectSound(sign);
    const [housing, ...covers] = bodies(sign);
    expect(housing.name).toBe("Housing");
    expect(covers.map(({ name }) => name)).toEqual(["Cover H", "Cover i", "Cover 5"]);
    expect(solidOf(housing).decompose()).toHaveLength(1);
  });

  it("put together, every cover stands in its housing with its clearance and touches it with nothing but its ribs", async () => {
    for (const cover of ["on", "in"] as const) {
      const loose = await lightLettersShape(set({ text: "Oa", cover, wall: 2, clearance: 0.2, grip: 0, layout: "assembled" }), null);
      const [housingO, housingA, coverO, coverA] = restoreGroupedChildren(loose).map(solidOf);
      for (const [housing, plate] of [[housingO, coverO], [housingA, coverA]]) {
        expect(housing.intersect(plate).volume(), cover).toBeLessThan(0.01);
        // Moved sideways by less than the clearance it is still free, by more it is not.
        expect(housing.intersect(plate.translate([0.17, 0.001, 0])).volume(), cover).toBeLessThan(0.05);
        expect(housing.intersect(plate.translate([0.3, 0.001, 0])).volume(), cover).toBeGreaterThan(0.5);
      }
      const held = await lightLettersShape(set({ text: "O", cover, wall: 2, clearance: 0.2, grip: 0.15, layout: "assembled" }), null);
      const [housing, plate] = restoreGroupedChildren(held).map(solidOf);
      const pressed = housing.intersect(plate);
      expect(pressed.volume(), cover).toBeGreaterThan(0.05);
      expect(pressed.volume(), cover).toBeLessThan(8);
    }
  });

  it("print flat side by side: nothing overlaps, everything on the plate, in rows no wider than it", async () => {
    const sign = await lightLettersShape(set({ text: "Sun\nset", height: 80, cover: "on" }), null, { plateWidth: 180 });
    const parts = restoreGroupedChildren(sign);
    const boxes = parts.map((part) => ({ minX: part.x - part.width / 2, maxX: part.x + part.width / 2, minZ: part.z - part.depth / 2, maxZ: part.z + part.depth / 2, floor: part.elevation ?? 0 }));
    boxes.forEach((a, index) => {
      expect(a.floor).toBeCloseTo(0, 3);
      for (const b of boxes.slice(index + 1)) expect(a.minX >= b.maxX + 4.9 || b.minX >= a.maxX + 4.9 || a.minZ >= b.maxZ + 4.9 || b.minZ >= a.maxZ + 4.9).toBe(true);
    });
    expect(sign.width).toBeLessThanOrEqual(180);
    const result = await checkPrint([sign], {});
    expect(result.openMeshes ?? []).toHaveLength(0);
  });

  it("glow when they are put together, and only as long as it is wanted", async () => {
    const looks = async (patch: Partial<LightLettersSettings>) => bodies(await lightLettersShape(set({ text: "I", ...patch }), null)).map(({ finish }) => finish);
    expect(await looks({ layout: "assembled" })).toEqual([undefined, "glow"]);
    expect(await looks({ layout: "assembled", lit: false })).toEqual([undefined, undefined]);
    expect(await looks({ layout: "assembled", cover: "fused" })).toEqual([undefined, "glow", undefined]);
  });

  it("in one piece have a front of two bodies that touch without a gap, and a loose back", async () => {
    const sign = await lightLettersShape(set({ text: "U", cover: "fused", layout: "assembled" }), null);
    const [front, back] = sign.groupedShapes!;
    expect(front).toMatchObject({ groupOperation: "group", multicolor: true });
    expect(front.groupedShapes!.map(({ name, color }) => [name, color])).toEqual([["Wall U", LIGHT_HOUSING_COLOR], ["Cover U", LIGHT_COVER_COLOR]]);
    expect(back.name).toBe("Back U");
    const [wall, face] = front.groupedShapes!;
    expect((wall.elevation ?? 0) + wall.height).toBeCloseTo(face.elevation ?? 0, 3);
    // To print it lies on its face, the light colour first.
    const print = await lightLettersShape(set({ text: "U", cover: "fused" }), null);
    const [printWall, printFace] = print.groupedShapes![0].groupedShapes!;
    expect(printFace.elevation ?? 0).toBeCloseTo(0, 3);
    expect(printWall.elevation ?? 0).toBeCloseTo(1.2, 3);
  });

  it("turn over what is printed on its face instead of mirroring it", async () => {
    // An F, whose arms point right: seen from above, its cover lies on its face with the arms still right, and the foot at the back.
    const plan = lightLettersPlan(runtime, set({ text: "F" }));
    const poses = lightLetterPoses(plan, set({ text: "F" }));
    const [housing, cover] = plan.parts.map((part) => poses.get(part)!);
    expect([housing.over, cover.over]).toEqual([false, true]);
    const flat = await lightLettersShape(set({ text: "F", grip: 0 }), null);
    const together = await lightLettersShape(set({ text: "F", grip: 0, layout: "assembled" }), null);
    const [printed, placed] = [flat, together].map((sign) => solidOf(restoreGroupedChildren(sign)[1]));
    const middle = (solid: ReturnType<typeof solidOf>) => {
      const { min, max } = solid.boundingBox();
      return solid.translate([-(min[0] + max[0]) / 2, -(min[1] + max[1]) / 2, -(min[2] + max[2]) / 2]);
    };
    const turned = middle(printed).rotate([180, 0, 0]);
    expect(turned.subtract(middle(placed)).volume()).toBeLessThan(0.01 * printed.volume());
  });
});

describe("a sign of light letters in the design", () => {
  it("is made anew where it stands, with its name, turn and colours", async () => {
    const first = await lightLettersShape(set({ text: "A" }), null);
    const parts = first.groupedShapes!.map((part) => ({ ...part, color: part.name.startsWith("Housing") ? "#112233" : "#ff00aa" }));
    const old: WorkplaneShape = { ...first, groupedShapes: parts, id: "sign", name: "My sign", x: 30, z: -12, elevation: 4, rotation: 35, mirrorX: true };
    expect(lightLetterColors(old)).toEqual({ housing: "#112233", cover: "#ff00aa" });
    const next = await regeneratedLightLettersShape(old, set({ text: "AB", depth: 30 }), null);
    expect(next).toMatchObject({ id: "sign", name: "My sign", x: 30, z: -12, elevation: 4, rotation: 35, mirrorX: true });
    expect(bodies(next).map(({ name, color }) => [name, color])).toEqual([["Housing A", "#112233"], ["Housing B", "#112233"], ["Cover A", "#ff00aa"], ["Cover B", "#ff00aa"]]);
    expect(lightLettersOf(next)!.settings).toMatchObject({ text: "AB", depth: 30 });
    // Lying on its side it still stands on the level it stood on.
    const lying = { ...old, mirrorX: undefined, rotation: 0, rotationX: 90 };
    const tilted = await regeneratedLightLettersShape(lying, set({ text: "A", height: 60 }), null);
    expect(tilted.rotationX).toBe(90);
    expect(meshAabb(tilted).minY).toBeCloseTo(meshAabb(lying).minY, 3);
    expect(meshAabb(tilted).maxY).toBeLessThan(meshAabb(lying).maxY - 20);
    // A front in one piece hands both of its colours on too.
    const fused = await regeneratedLightLettersShape(old, set({ text: "A", cover: "fused" }), null);
    expect(lightLetterColors(fused)).toEqual({ housing: "#112233", cover: "#ff00aa" });
  });

  it("is saved and opened with its settings, and told to an AI", async () => {
    const { outline } = lightOutlineFromSvg('<svg xmlns="http://www.w3.org/2000/svg" width="60mm" height="60mm" viewBox="0 0 60 60"><path d="M30 5 L55 55 L5 55 Z"/></svg>');
    const sign = await lightLettersShape(set({ source: "outline", height: 90, cover: "in", wall: 2 }), outline);
    const file = await exportLylProject({ projectId: "sign", projectName: "Sign", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000, shapes: [sign], history: [editorHistoryEntry([sign], [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    const [opened] = (await importLylProject(file)).shapes;
    expect(lightLettersOf(opened)).toEqual(lightLettersOf(sign));
    expect(bodies(opened).every((body) => body.cadBrep)).toBe(true);
    expect(mcpShapeSummary(opened).lightLetters).toEqual({ settings: lightLettersOf(sign)!.settings, outline: true });
    expect(groupMarksOf(opened).lightLetters).toEqual(sign.lightLetters);
    expect(workplaneShapesEqual(opened, { ...opened, lightLetters: { ...opened.lightLetters!, settings: { ...opened.lightLetters!.settings, depth: 40 } } })).toBe(false);
  });

  it("is in a STEP file with a body for every part, their round walls true cylinders", async () => {
    const sign = await lightLettersShape(set({ text: "iO", height: 60 }), null);
    const { blob, skipped } = await exportShapesToStep([sign]);
    expect(skipped).toEqual([]);
    const step = await blob.text();
    // The i's cover is two plates, one for its dot.
    expect(step.match(/MANIFOLD_SOLID_BREP/g)).toHaveLength(5);
    expect(step.match(/CYLINDRICAL_SURFACE/g)!.length).toBeGreaterThan(20);
    expect(step).not.toMatch(/TRIANGULATED_FACE|FACETED_BREP/);
    expect(step).toMatch(/Housing O/);
  });
});

describe("the outline of a sign", () => {
  it("is read from an SVG with its size, and refused without one", () => {
    const { outline, height } = lightOutlineFromSvg('<svg xmlns="http://www.w3.org/2000/svg" width="80mm" height="40mm" viewBox="0 0 80 40"><rect x="10" y="5" width="50" height="30"/><circle cx="35" cy="20" r="8"/></svg>');
    expect(height).toBeCloseTo(30, 1);
    expect(lightOutlineSize(outline).width / lightOutlineSize(outline).height).toBeCloseTo(50 / 30, 2);
    expect(outline.rings).toHaveLength(2);
    expect(() => lightOutlineFromSvg("<svg></svg>")).toThrow();
    expect(() => lightOutlineFromSvg("no drawing")).toThrow();
  });

  it("is solid where shapes of a drawing lie over one another, a hole staying a hole", async () => {
    const svg = (inside: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="100mm" viewBox="0 0 100 100">${inside}</svg>`;
    const area = async (source: string, height: number) => {
      const { outline } = lightOutlineFromSvg(source);
      const plan = lightLettersPlan(runtime, set({ source: "outline", height }), outline);
      return new runtime.CrossSection(plan.picture.letters as [number, number][][], "EvenOdd").area();
    };
    expect(await area(svg('<rect x="40" y="5" width="20" height="90"/><rect x="5" y="40" width="90" height="20"/>'), 90)).toBeCloseTo(3200, 0);
    expect(await area(svg('<rect x="20" y="20" width="60" height="60"/><rect x="20" y="20" width="60" height="60"/>'), 60)).toBeCloseTo(3600, 0);
    expect(await area(svg('<path fill-rule="evenodd" d="M10 10H90V90H10Z M30 30H70V70H30Z"/>'), 80)).toBeCloseTo(6400 - 1600, 0);
  });

  it("takes a drawing with thousands of curves, and says when one is too detailed", () => {
    const wavy = (count: number) => {
      const at = (index: number, radius: number) => `${(50 + radius * Math.cos((index / count) * 2 * Math.PI)).toFixed(4)} ${(50 + radius * Math.sin((index / count) * 2 * Math.PI)).toFixed(4)}`;
      return `<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="100mm" viewBox="0 0 100 100"><path d="M${at(0, 40)}${Array.from({ length: count }, (_, index) => `Q${at(index + 0.5, index % 2 ? 41 : 39)} ${at(index + 1, 40)}`).join("")}Z"/></svg>`;
    };
    const { outline } = lightOutlineFromSvg(wavy(2400));
    expect(outline.rings).toHaveLength(1);
    expect(outline.rings[0].length).toBeLessThanOrEqual(MAX_LIGHT_OUTLINE_POINTS);
    expect(() => lightOutlineFromSvg(wavy(10_400))).toThrow(t("error.svgTooComplex"));
  });

  it("finds the circle again in a round body's facets, so it stays round when it is made large", () => {
    const facets = Array.from({ length: 48 }, (_, index): [number, number] => [10 * Math.cos((index / 48) * 2 * Math.PI), 10 * Math.sin((index / 48) * 2 * Math.PI)]);
    const outline = lightOutlineFromLoops([facets])!;
    expect(outline.rings[0].length).toBeGreaterThan(60);
    for (const [x, z] of outline.rings[0]) expect(Math.hypot(x, z)).toBeCloseTo(10, 2);
  });
});
