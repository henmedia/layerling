import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import { strFromU8, unzipSync } from "fflate";
// The exact kernel (Manifold) loads its files relative to the page; in node they are the public folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };
import { buildGroupedShapeFromSelection, exportColorOrder } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshExportFile } from "@/lib/meshExportFile";
import { normalizePaintStroke } from "@/lib/paint";
import { clearPaintedMeshCache } from "@/lib/paintMesh";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));
beforeAll(async () => {
  kernel.runtime = manifoldModule().then((runtime) => { runtime.setup(); rememberManifoldRuntime(runtime); return runtime; });
  await kernel.runtime;
  clearPaintedMeshCache();
});

const BLUE = "#0098C7";
const RED = "#D41721";
const GREEN = "#16A34A";

function box(id: string, color: string, x: number, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, ...overrides } as unknown as WorkplaneShape;
}

/** A Multicolor group of a red and a green box, its own (hidden) colour blue, standing at x = 0..40 round x = 20. */
async function redGreenGroup(partColors: [string, string] = [RED, GREEN]) {
  const built = await buildGroupedShapeFromSelection([box("r", partColors[0], 10), box("g", partColors[1], 30)], 250_000);
  return { ...built.group!, color: BLUE, multicolor: true } as WorkplaneShape;
}

function model(bytes: Uint8Array) {
  return strFromU8(unzipSync(bytes)["3D/3dmodel.model"]);
}
const baseColors = (xml: string) => [...xml.matchAll(/<base name="[^"]*" displaycolor="([^"]+)"\/>/g)].map((match) => match[1]);
const objectCount = (xml: string) => (xml.match(/<object /g) ?? []).length;

describe("3MF and OBJ keep the colours of a Multicolor group and of paint (round 16, point 5)", () => {
  it("a blue box touching a Multicolor group with a blue base keeps the group's colours", async () => {
    const group = await redGreenGroup();
    const touching = box("blue", BLUE, -10 + 0.001);
    const xml = model((await meshExportFile([touching, group], "3mf", "t")).bytes);
    expect(new Set(baseColors(xml))).toEqual(new Set([BLUE, RED, GREEN]));
    expect(objectCount(xml)).toBe(2);
  });

  it("a blue box touching a red-painted blue box keeps the paint", async () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
    const painted = canonicalizeShape({
      ...makeShapeFromAsset(asset, { x: 20, z: 0 }),
      id: "painted", name: "painted", color: BLUE, width: 20, depth: 20, size: 20, height: 10,
      paint: [normalizePaintStroke({ mode: "fill", size: [20, 10, 20], color: RED, point: [0, 10, 0], normal: [0, 1, 0] })!],
    } as WorkplaneShape);
    const alone = model((await meshExportFile([painted], "3mf", "t")).bytes);
    expect(new Set(baseColors(alone))).toEqual(new Set([BLUE, RED]));
    const xml = model((await meshExportFile([box("blue", BLUE, 0), painted], "3mf", "t")).bytes);
    expect(new Set(baseColors(xml))).toEqual(new Set([BLUE, RED]));
    expect(objectCount(xml)).toBe(2);
  });

  it("a Multicolor group alone writes no filament for its hidden base colour", async () => {
    const group = await redGreenGroup();
    const xml = model((await meshExportFile([group], "3mf", "t")).bytes);
    expect(baseColors(xml)).toEqual(exportColorOrder([group]));
    expect(baseColors(xml)).toEqual([RED, GREEN]);
  });

  it("a Multicolor group whose parts share one colour goes out in that colour, as it is shown", async () => {
    const group = await redGreenGroup([RED, RED]);
    const xml = model((await meshExportFile([group], "3mf", "t")).bytes);
    expect(baseColors(xml)).toEqual([RED]);
    expect(exportColorOrder([group])).toEqual([RED]);
    const obj = strFromU8((await meshExportFile([group], "obj", "t")).bytes);
    expect(obj).toContain("0.8314 0.0902 0.1294");
    expect(obj).not.toContain("0 0.5961 0.7804");
  });

  it("the filaments follow the export window's order when the base colour is used", async () => {
    const shapes = [box("blue", BLUE, -40), await redGreenGroup(), box("green", GREEN, 80)];
    const xml = model((await meshExportFile(shapes, "3mf", "t")).bytes);
    expect(baseColors(xml)).toEqual(exportColorOrder(shapes));
  });
});

describe("a Multicolor group grouped on stays whole where opening it would lose something (round 16, point 4)", () => {
  it("keeps the twist of a twisted Multicolor group", async () => {
    const twisted = { ...(await redGreenGroup()), extrudeTwist: 45 } as WorkplaneShape;
    const built = await buildGroupedShapeFromSelection([twisted, box("other", BLUE, 80)], 250_000);
    const nested = built.group!.groupedShapes!.find((part) => part.groupedShapes?.length);
    expect(nested?.extrudeTwist).toBe(45);
  });

  it("keeps the hole of a Multicolor group inside it, off a part grouped with it later", async () => {
    const inner = await buildGroupedShapeFromSelection([
      box("plate", RED, 0, { width: 40, depth: 40, size: 40 }),
      box("pocket", "#999999", 0, { hole: true, width: 10, depth: 10, size: 10, elevation: 5, height: 10 }),
      box("rim", GREEN, 25, { width: 10, size: 10 }),
    ], 250_000);
    const multicolor = { ...inner.group!, multicolor: true } as WorkplaneShape;
    const inlay = box("inlay", BLUE, 0, { width: 10, depth: 10, size: 10, elevation: 5, height: 10 });
    const built = await buildGroupedShapeFromSelection([multicolor, inlay], 250_000);
    const children = built.group!.groupedShapes!;
    // The pocket stays a part of the inner group, so it cannot cut the inlay that now fills it.
    expect(children.some((part) => part.hole)).toBe(false);
  });

  it("still opens a plain Multicolor group into its parts (#418)", async () => {
    const built = await buildGroupedShapeFromSelection([await redGreenGroup(), box("hole", "#999999", 20, { hole: true, width: 6, depth: 6, size: 6, height: 30 })], 250_000);
    expect(built.group!.groupedShapes!.map((part) => part.color)).toEqual(expect.arrayContaining([RED, GREEN]));
  });
});
