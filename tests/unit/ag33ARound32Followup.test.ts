import { readFileSync } from "node:fs";
import { join } from "node:path";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { historyViewMcpCommand } from "@/components/workplane/historyViewMcp";
import { builtDraft, patchKeepingWorldCenter } from "@/components/workplane/viewportResize";
import { typefaceFromFontFile } from "@/lib/customFonts";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { chosenLanguage, getLanguage, setLanguage } from "@/lib/i18n";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { MIN_SKADIS_JOINER } from "@/lib/skadisGeometry";
import { splitFitPlan, type SplitFitBed } from "@/lib/splitFit";
import { SURFACE_TEXTURE_DEFAULTS } from "@/lib/surfaceTexture";
import { customFontEntry, loadTextFonts, registerCustomFont, resetCustomFontsForTests } from "@/lib/textFonts";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 33, part A: what round 32 left on its twin paths. Old designs with a NaN metric open again (1), the
 * MCP clear_history refuses while busy (4.3), a joiner measured as it is built (6), an English choice is kept (7), and a
 * round plate's own refusal wins over the square's (8).
 */

const pixelPath = join(process.cwd(), "node_modules/three/examples/fonts/ttf/kenpixel.ttf");
const fileBytes = (path: string) => {
  const buffer = readFileSync(path);
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
};

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  await loadTextFonts();
});

beforeEach(() => resetCustomFontsForTests());

describe("old designs with a broken font metric (1)", () => {
  it("opens a design whose embedded font has ascender: null and an oversized glyph, mended", async () => {
    const clean = await typefaceFromFontFile(fileBytes(pixelPath), "kenpixel.ttf", runtime);
    registerCustomFont(clean, true);
    const part = {
      id: "b1", name: "Box", kind: "box", color: "#888888", x: 0, z: 0, size: 20, width: 20, depth: 20, height: 5, rotation: 0,
      surfaceTexture: { ...SURFACE_TEXTURE_DEFAULTS, pattern: "text", textContent: "HELLO", textFont: clean.id, textSize: 4 },
    } as WorkplaneShape;
    const bytes = await exportLylProject({
      projectName: "Old", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000, shapes: [part],
      history: [editorHistoryEntry([part], [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const files = unzipSync(bytes);
    const project = JSON.parse(strFromU8(files["project.json"]!));
    expect(project.fonts?.length).toBe(1);
    // As an earlier version wrote it: NaN became null, and one glyph's outline was past the limit.
    project.fonts[0].typeface.ascender = null;
    project.fonts[0].typeface.glyphs["✦"] = { ha: 600, x_min: 0, x_max: 600, o: "m 0 0" + " l 10 10".repeat(55_000) };
    files["project.json"] = strToU8(JSON.stringify(project));
    resetCustomFontsForTests();
    const restored = await importLylProject(zipSync(files));
    expect(restored.shapes.map((shape) => shape.id)).toEqual(["b1"]);
    const entry = customFontEntry(clean.id);
    expect(entry).toBeTruthy();
    expect(Number.isFinite((entry!.data as unknown as { ascender: number }).ascender)).toBe(true);
    expect((entry!.data.glyphs as Record<string, unknown>)["✦"]).toBeUndefined();
    expect((entry!.data.glyphs as Record<string, { o: string }>).H?.o.length).toBeGreaterThan(0);
  });
});

describe("MCP clear_history while busy (4.3)", () => {
  it("refuses instead of reporting cleared", () => {
    let cleared = 0;
    const context = {
      entries: () => [editorHistoryEntry([], []), editorHistoryEntry([], [])],
      current: () => 1,
      showing: () => null,
      openView: () => undefined,
      closeView: () => undefined,
      showState: () => undefined,
      goToState: () => true,
      busy: () => true,
      clearHistory: () => { cleared += 1; return 0; },
      deleteSteps: () => 0,
      bringBack: () => [],
      openGroups: 0,
      summary: () => ({}),
    } as unknown as Parameters<typeof historyViewMcpCommand>[2];
    expect(() => historyViewMcpCommand("clear_history", { confirm: true }, context)).toThrow(/Finish the current action/);
    expect(cleared).toBe(0);
  });
});

describe("a Nordic Joiner is measured as it is built (6)", () => {
  const joiner = () => canonicalizeShape({
    id: "j", name: "Joiner", kind: "skadis", skadisPart: "joiner", skadisBoard: 5, x: 0, z: 0, elevation: 0,
    width: 60, height: 60, depth: 8, size: 60, color: "#888888", rotation: 0,
  } as WorkplaneShape);

  it("builtDraft gives the least size canonicalizeShape keeps", () => {
    const shape = joiner();
    expect(builtDraft(shape, { width: 10 }).width).toBe(MIN_SKADIS_JOINER);
    // Other bodies are measured as asked.
    const box = { id: "b", name: "Box", kind: "box", x: 0, z: 0, width: 20, depth: 20, height: 20, size: 20, color: "#888888", rotation: 0 } as WorkplaneShape;
    expect(builtDraft(box, { width: 3 }).width).toBe(3);
  });

  it("Alt+Enter below the least size keeps the joiner where it stood", () => {
    const shape = joiner();
    const patch = patchKeepingWorldCenter(shape, { width: 10, height: 10 });
    const after = canonicalizeShape({ ...shape, ...patch } as WorkplaneShape);
    expect(after.height).toBe(MIN_SKADIS_JOINER);
    // Its middle stays: it neither floats nor sinks for the height it was not built at.
    expect(after.x).toBeCloseTo(shape.x, 6);
    expect((after.elevation ?? 0) + after.height / 2).toBeCloseTo((shape.elevation ?? 0) + shape.height / 2, 6);
  });
});

describe("English chosen by hand is kept (7)", () => {
  it("stores the choice also when English is already shown", async () => {
    const stored = new Map<string, string>();
    vi.stubGlobal("window", { localStorage: { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => stored.set(key, value) } });
    expect(getLanguage()).toBe("en");
    await setLanguage("en", true);
    expect(stored.get("layerling.language")).toBe("en");
    expect(chosenLanguage()).toBe("en");
    vi.unstubAllGlobals();
  });
});

describe("a round plate's own refusal (8)", () => {
  const bed = (diameter: number, height: number): SplitFitBed => ({ width: diameter, depth: diameter, height, round: true });

  it("does not answer with the inscribed square's 'no room' across when the circle has room", () => {
    // 100 mm round plate, 5 mm margin, 61 mm connector: an 80 x 10 mm part lies on the circle whole, but in its square
    // (60.7 mm) it would need a cut with no room for the connector. It is too tall for the 50 mm high printer: that is the answer.
    const points: Array<[number, number, number]> = [[-40, 0, -5], [40, 400, 5]];
    const plan = splitFitPlan(points, bed(100, 50), 5, 61);
    expect(plan).toMatchObject({ status: "noRoom", axis: "y" });
  });
});
