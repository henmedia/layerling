// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { cadShapeFromSketchProfile } from "@/lib/editorSketchCad";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { svgIconArea } from "@/lib/editorTextTags";
import { importModelFiles } from "@/lib/modelImport";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import { svgBarOverlap, svgSketchIsClosed, svgSketchMatchesMesh, svgSketchTrimmedInMesh } from "@/lib/svgSketch";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * An SVG whose outline runs out into a hair-thin tip, the rib at a ship's bow (Discussion #3164): the mesh loses the tip,
 * and the sketch was refused because it had it. Built with the real kernels.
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
});

const drawing = (width: number, height: number, content: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}mm" height="${height}mm">${content}</svg>`;
const RIB = drawing(6, 26, `<path d="M1.5 0 L4.5 0 Q4 16 3 26 Q2 16 1.5 0 Z"/>`);

type Options = NonNullable<Parameters<typeof importModelFiles>[1]>;
let trimmedBodies = 0;
let lastNotes: string[] = [];
/** As the editor reads it in (svgAsSketch in LayerlingEditor.tsx). */
async function imported(source: string, options: Options = {}): Promise<WorkplaneShape[]> {
  trimmedBodies = 0;
  const result = (await importModelFiles([new File([source], "rib.svg", { type: "image/svg+xml" })], {
    svgAsSketch: async (mesh, profile, keepsPlace) => {
      const built = await cadShapeFromSketchProfile(profile, mesh.height).catch(() => null);
      if (!built || !svgSketchIsClosed(built)) return null;
      const runtime = await getManifoldRuntime();
      const overlap = svgBarOverlap(runtime, profile);
      const matches = svgSketchMatchesMesh(built, mesh, undefined, overlap);
      const shorter = Math.max(Math.abs(built.width - mesh.width), Math.abs(built.depth - mesh.depth)) > 0.01;
      const trimmed = matches && !(keepsPlace && shorter) ? null : svgSketchTrimmedInMesh(runtime, profile, built, mesh, overlap);
      if (!matches && !trimmed) return null;
      if (!matches) trimmedBodies += 1;
      const moved = keepsPlace && trimmed ? trimmed : { x: 0, z: 0 };
      return { ...built, color: mesh.color, x: mesh.x + moved.x, z: mesh.z + moved.z };
    },
    ...options,
  }))!;
  expect(result.failures).toEqual([]);
  lastNotes = result.notes;
  return result.shapes;
}
const area = (shape: WorkplaneShape) => Math.abs(analyzeTriangleSoup(shape.importedMesh!.positions).volume) / shape.height;

describe("an SVG with a hair-thin tip (Discussion #3164)", () => {
  it("comes in as a sketch, the tip in its full length", async () => {
    const [rib] = await imported(RIB, { svgKeepPagePosition: false });
    expect(rib.sketchProfile).toBeTruthy();
    expect([rib.width, rib.depth]).toEqual([expect.closeTo(3, 3), expect.closeTo(26, 3)]);
    expect(trimmedBodies).toBe(1);
    // Where every import lands, centred on itself.
    const [plain] = await imported(drawing(20, 20, `<path d="M0 0H20V20H0Z"/>`), { svgKeepPagePosition: false });
    expect([rib.x, rib.z]).toEqual([plain.x, plain.z]);
  });

  it("keeps its place on the page and beside its other colours", async () => {
    const [rib] = await imported(drawing(60, 40, `<path d="M11.5 4 L14.5 4 Q14 20 13 30 Q12 20 11.5 4 Z"/>`), { svgKeepPagePosition: true });
    // A square with the same middle, which loses nothing.
    const [square] = await imported(drawing(60, 40, `<path d="M8 12H18V22H8Z"/>`), { svgKeepPagePosition: true });
    expect(Math.abs(rib.x - square.x)).toBeLessThan(0.01);
    expect(Math.abs(rib.z - square.z)).toBeLessThan(0.01);
    expect(rib.depth).toBeCloseTo(26, 3);
    const colours = await imported(drawing(60, 40, `<path fill="#f00" d="M11.5 4 L14.5 4 Q14 20 13 30 Q12 20 11.5 4 Z"/><path fill="#00f" d="M30 4H50V30H30Z"/>`), { svgKeepPagePosition: true });
    expect(colours).toHaveLength(2);
    expect(colours.every((shape) => shape.sketchProfile)).toBe(true);
    // Both reach from 4 to 30 down the page.
    expect(Math.abs(colours[0].z - colours[1].z)).toBeLessThan(0.01);
  });

  it("keeps its place where the lost tip is a small part of its length", async () => {
    const [rib] = await imported(drawing(60, 80, `<path d="M11.5 4 L14.5 4 Q14 54 13 64 Q12 54 11.5 4 Z"/>`), { svgKeepPagePosition: true });
    const [square] = await imported(drawing(60, 80, `<path d="M8 29H18V39H8Z"/>`), { svgKeepPagePosition: true });
    expect(rib.depth).toBeCloseTo(60, 3);
    expect(Math.abs(rib.x - square.x)).toBeLessThan(0.01);
    expect(Math.abs(rib.z - square.z)).toBeLessThan(0.01);
  });

  it("the editor reads it in as this test does", () => {
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    expect(editor).toContain("svgSketchTrimmedInMesh(await getManifoldRuntime(), drawn, built, mesh, overlap)");
    expect(editor).toContain("const moved = keepsPlace && trimmed ? trimmed : { x: 0, z: 0 };");
  });

  it("meets a typed size with the tip", async () => {
    for (const [options, size] of [[{ svgHeight: 52 }, [6, 52]], [{ svgHeight: 13 }, [1.5, 13]], [{ svgWidth: 6 }, [6, 52]]] as const) {
      const [rib] = await imported(RIB, options);
      expect(rib.sketchProfile).toBeTruthy();
      expect(Math.abs(("svgWidth" in options ? rib.width - size[0] : rib.depth - size[1]))).toBeLessThan(0.02);
      expect(Math.abs(rib.width / rib.depth - 3 / 26)).toBeLessThan(0.001);
    }
  });

  it("meets a typed size with the tip where the drawing has several colours", async () => {
    const ribs = drawing(40, 26, `<path fill="#f00" d="M1.5 0 L4.5 0 Q4 16 3 26 Q2 16 1.5 0 Z"/><path fill="#00f" d="M20 0H28V8H20Z"/>`);
    const bodies = await imported(ribs, { svgHeight: 52 });
    expect(bodies).toHaveLength(2);
    expect(bodies.every((shape) => shape.sketchProfile)).toBe(true);
    expect(Math.abs(bodies[0].depth - 52)).toBeLessThan(0.02);
    // Both begin at the top edge.
    expect(Math.abs((bodies[0].z - bodies[0].depth / 2) - (bodies[1].z - bodies[1].depth / 2))).toBeLessThan(0.02);
  });

  it("still names an outline left out when the size is typed", async () => {
    const source = drawing(40, 26, `<path d="M1.5 0 L4.5 0 Q4 16 3 26 Q2 16 1.5 0 Z"/><path d="M20 4 L22 6 L22 4 L20 6 Z"/>`);
    const notes = async (options: Options) => { await imported(source, options); return lastNotes.filter((note) => /did not build into a solid/.test(note)).length; };
    expect(await notes({})).toBe(await notes({ svgHeight: 52 }));
  });

  it("a thin bar beside the tip, which the mesh keeps as drawn", async () => {
    const [both] = await imported(drawing(10, 26, `<path d="M1.5 0 L4.5 0 Q4 16 3 26 Q2 16 1.5 0 Z"/><path d="M7 2H7.08V7H7Z"/>`));
    expect(both.sketchProfile).toBeTruthy();
    expect(both.depth).toBeCloseTo(26, 3);
  });

  it("several tips, and a tip on a hole, come in whole", async () => {
    const [star] = await imported(drawing(40, 40, `<path d="M20 0 L21 19 L40 20 L21 21 L20 40 L19 21 L0 20 L19 19 Z"/>`));
    expect(star.sketchProfile).toBeTruthy();
    expect([star.width, star.depth]).toEqual([expect.closeTo(40, 3), expect.closeTo(40, 3)]);
    const [holed] = await imported(drawing(6, 26, `<path fill-rule="evenodd" d="M1.5 0 L4.5 0 Q4 16 3 26 Q2 16 1.5 0 Z M2.5 2H3.5V4H2.5Z"/>`));
    expect(holed.sketchProfile).toBeTruthy();
    expect(area(holed)).toBeLessThan(area((await imported(RIB))[0]) - 1.9);
  });

  it("another body than the mesh stays the mesh", async () => {
    // Two squares that cross: the sketch has the overlap twice.
    const [crossed] = await imported(drawing(40, 40, `<path d="M0 0H20V20H0Z"/><path d="M12 8H32V28H12Z"/>`));
    expect(crossed.sketchProfile).toBeUndefined();
  });

  it("a hull that runs from its straight side into the bow comes in as drawn", async () => {
    // The side meets the bow's long curve at 7.6 degrees: made smooth, that curve would bulge by a millimetre.
    const hull = (width: number, depth: number, fill = "") => `<path ${fill} d="M0 0 L${width * 0.6} 0 Q${width} ${depth * 0.4} ${width} ${depth / 2} Q${width} ${depth * 0.6} ${width * 0.6} ${depth} L0 ${depth} Z"/>`;
    for (const depth of [8, 10, 12]) {
      const [body] = await imported(drawing(60, depth, hull(60, depth)));
      expect(body.sketchProfile).toBeTruthy();
      expect([body.width, body.depth]).toEqual([expect.closeTo(60, 3), expect.closeTo(depth, 3)]);
      expect(Math.abs(area(body) / (depth * 49.6) - 1)).toBeLessThan(0.003);
    }
    const [typed] = await imported(drawing(60, 8, hull(60, 8)), { svgWidth: 120 });
    expect(typed.sketchProfile).toBeTruthy();
    expect(typed.width).toBeCloseTo(120, 1);
    const colours = await imported(drawing(60, 30, `${hull(60, 8, `fill="#f00"`)}<path fill="#00f" d="M0 12H20V30H0Z"/>`));
    expect(colours.map((shape) => Boolean(shape.sketchProfile))).toEqual([true, true]);
    await expect(svgIconArea("hull.svg", drawing(60, 8, hull(60, 8)), 30)).resolves.toMatchObject({ name: "hull" });
  });

  it("an icon tag takes such a drawing too", async () => {
    await expect(svgIconArea("rib.svg", RIB, 30)).resolves.toMatchObject({ name: "rib" });
  });
});
