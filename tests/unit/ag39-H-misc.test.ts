import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { MOLD_DEFAULTS, normalizeMoldOptions } from "@/lib/moldTool";
import { normalizePaintStroke } from "@/lib/paint";
import { clearPaintedMeshCache, paintedBodyMesh } from "@/lib/paintMesh";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { loadTextFonts, textFontsLoaded } from "@/lib/textFonts";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 39, fork H: "assembled" only for a two-part mold (14.1), a painted text laid again once the fonts are
 * there (23.2), restoring custom shapes keeps a shape of the same name in another folder (23.3), moving a favourite counts
 * favourites without a slot (23.4), "Save as default" keeps a VESA plate's pattern (27), the FAQ's sections line up with
 * the English ones (28.2), and the sketch's view bar leaves out the buttons taken out of the view bar (29).
 */

const root = process.cwd();
const source = (path: string) => readFileSync(join(root, path), "utf8");

beforeAll(async () => {
  const kernel = await manifoldModule();
  kernel.setup();
  rememberManifoldRuntime(kernel);
});

describe("14.1: a mold closed round the master is a two-part mold's setting", () => {
  it("keeps 'assembled' for a two-part mold only", () => {
    expect(normalizeMoldOptions({ kind: "twoPart", output: "assembled" }, MOLD_DEFAULTS).output).toBe("assembled");
    for (const kind of ["box", "tray", "skin", "core", "halves", "die"]) {
      expect(normalizeMoldOptions({ kind, output: "assembled" }, MOLD_DEFAULTS).output).toBe("print");
    }
  });
});

describe("23.2: a painted bin with letters before and after its fonts", () => {
  it("lays the strokes again once the fonts are there instead of keeping the bin without its letters", async () => {
    clearPaintedMeshCache();
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    const bin = { ...makeShapeFromAsset(asset), gridfinityLabelBack: true, gridfinityLabelBackText: "M3" } as WorkplaneShape;
    const stroke = normalizePaintStroke({ mode: "fill", color: "#e03131", size: [20, 20, 20], point: [0, 1, 0], normal: [0, -1, 0] })!;
    const painted = { ...bin, paint: [stroke] } as WorkplaneShape;
    expect(textFontsLoaded()).toBe(false);
    const before = paintedBodyMesh(painted);
    await loadTextFonts();
    const after = paintedBodyMesh(painted);
    expect(after).not.toBe(before);
    expect(after?.faces.length ?? 0).toBeGreaterThan(before?.faces.length ?? 0);
  });
});

describe("23.3 and 23.4: custom shapes restored, favourites moved", () => {
  it("compares the folder too when a restored shape is already there, and skips a date that is not finite", () => {
    const code = source("apps/web/src/lib/myShapes.ts");
    expect(code).toContain("shape.name === name && (shape.folderId ?? undefined) === folderId");
    expect(code).toContain('typeof entry.createdAt === "number" && Number.isFinite(entry.createdAt)');
  });

  it("moves a favourite by its place in the whole list", () => {
    const code = source("apps/web/src/components/workplane/FavoritesBar.tsx");
    expect(code).toContain("const without = readFavoriteTools().ids.filter((entry) => entry !== id);");
  });
});

describe("27: a VESA plate's pattern as a default", () => {
  it("saves the 100 pattern, which the one card starts at 75, and keeps it when the defaults are read", () => {
    const card = toolbarShapeAssets.find((entry) => entry.kind === "vesaPlate")!;
    const plate = makeShapeFromAsset(card, undefined, { vesaSpacing: 100 }) as WorkplaneShape;
    expect(plate.vesaSpacing).toBe(100);
    const saved = shapeDefaultsFromShape(plate);
    expect(saved).toEqual({ vesaSpacing: 100 });
    const read = normalizeShapeCustomizations({ vesaPlate: saved }).vesaPlate!;
    expect(read.vesaSpacing).toBe(100);
    expect(makeShapeFromAsset(card, undefined, read)).toMatchObject({ vesaSpacing: 100, width: 120, depth: 120 });
    // A plate of the card's own 75 pattern saves nothing, and anything but 75 or 100 is not kept.
    expect(shapeDefaultsFromShape(makeShapeFromAsset(card) as WorkplaneShape)).toBeNull();
    expect(normalizeShapeCustomizations({ vesaPlate: { vesaSpacing: 80 } }).vesaPlate?.vesaSpacing).toBeUndefined();
  });
});

describe("28.2: the FAQ in every language", () => {
  it("has its questions in the same sections and order as the English one", () => {
    const guide = join(root, "docs/guide");
    const headings = (dir: string) => {
      const file = readdirSync(join(guide, dir)).find((name) => name.startsWith("18-"))!;
      return readFileSync(join(guide, dir, file), "utf8").split("\n").filter((line) => line.startsWith("##")).map((line) => line.split(" ")[0]);
    };
    const english = headings("en");
    // The circle pattern question is the last but one of "Groups, holes and sizes", as in English.
    const languages = readdirSync(guide, { withFileTypes: true }).filter((entry) => entry.isDirectory() && entry.name !== "en" && readdirSync(join(guide, entry.name)).some((name) => name.startsWith("18-"))).map((entry) => entry.name);
    expect(languages.length).toBe(26);
    for (const language of languages) expect(headings(language), language).toEqual(english);
  });
});

describe("29: the sketch's view bar", () => {
  it("leaves out the buttons taken out of the view bar", () => {
    const code = source("apps/web/src/components/SketchWorkspace.tsx");
    expect(code).toContain("const viewBarHidden = useViewBarHidden();");
    for (const id of ["home", "focus", "scrollbars", "zoomIn", "zoomOut", "tape", "detail", "note", "noteVisible"]) expect(code).toContain(`barShows("${id}")`);
  });
});
