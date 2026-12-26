// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { strFromU8, unzipSync } from "fflate";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { availableTextFont, customFontEntry, customFontList, loadTextFonts, readingPassingFonts, registerCustomFont, resetCustomFontsForTests, textFontLabel } from "@/lib/textFonts";
import { useCustomShapes } from "@/lib/useCustomShapes";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The letters designs bring along that are only read, not opened (gp37 D5): custom shapes loaded from files, and those
 * of the server on their way into a backup. They stayed for the session as fonts "from this design", with letters
 * missing. Two readers can overlap, a backup being put in while another one is written: the first one done must not take
 * the letters of the other.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const kept = vi.hoisted(() => ({ shapes: [] as { bytes: Uint8Array }[], server: [] as { name: string; bytes: () => Promise<Uint8Array> }[] }));
vi.mock("@/lib/myShapes", async (original) => ({
  ...(await original<object>()),
  listMyShapes: async () => [],
  listMyShapeFolders: async () => [],
  saveMyShape: async (_meta: object, bytes: Uint8Array) => void kept.shapes.push({ bytes }),
}));
vi.mock("@/lib/customShapesServer", async (original) => ({
  ...(await original<object>()),
  listServerCustomShapes: async () => ({ shapes: kept.server.map(({ name }) => ({ name, fileName: `${name}.lyl`, folder: "", updatedAt: 1 })), folders: [] }),
  readServerCustomShapeWithRevision: async (shape: { name: string }) => ({ bytes: await kept.server.find(({ name }) => name === shape.name)!.bytes(), revision: undefined }),
}));

const fontId = (letter: string) => `custom:${letter.repeat(16)}`;
const glyph = { ha: 700, x_min: 0, x_max: 600, o: "m 0 0 l 600 0 l 300 700 l 0 0 " };
/** A design of one text "Ab" in a font of its own. */
async function design(letter: string) {
  const id = fontId(letter);
  registerCustomFont({ id, name: `Font ${letter}`, data: { glyphs: { A: glyph, b: glyph, " ": { ...glyph, o: "" } }, familyName: "Mine", ascender: 800, descender: -200, underlinePosition: -100, underlineThickness: 50, boundingBox: { xMin: 0, xMax: 600, yMin: 0, yMax: 700 }, resolution: 1000, original_font_information: {} } as never }, true);
  const text = { id: "t", name: "Text", kind: "text", color: "#d99000", x: 0, y: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 8, height: 3, rotation: 0, text: "Ab", font: id } as unknown as WorkplaneShape;
  const bytes = await exportLylProject({ projectName: `Text ${letter}`, createdAt: 1, modifiedAt: 1, shapes: [text], notes: [], history: [], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
  return bytes;
}
const fontsOf = (lyl: Uint8Array) => (JSON.parse(strFromU8(unzipSync(lyl)["project.json"])).fonts ?? []).map((font: { id: string }) => font.id);

const cleanups: (() => void)[] = [];
beforeAll(async () => { await loadTextFonts(); });
beforeEach(() => {
  resetCustomFontsForTests();
  kept.shapes = [];
  kept.server = [];
});
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  vi.restoreAllMocks();
});

function mountHook() {
  let api!: ReturnType<typeof useCustomShapes>;
  const setNotice = vi.fn();
  const ref = <T,>(current: T) => ({ current });
  const Harness = () => {
    api = useCustomShapes({
      sharedProjectsEnabled: false, setNotice, commitShapes: vi.fn(), setProjectAssets: vi.fn(), downloadBlob: vi.fn(async () => undefined),
      shapesRef: ref([]), selectedIdsRef: ref([]), notesRef: ref([]), historyViewStateRef: ref(null), projectAssetsRef: ref([]),
      workspaceSettingsRef: ref(DEFAULT_WORKPLANE_WORKSPACE), snapGridRef: ref(DEFAULT_SNAP_GRID), projectInfoRef: ref({ projectId: "p" }),
      placementWorkplaneRef: ref(horizontalPlacementWorkplane(0)),
    } as never);
    return null;
  };
  const host = document.createElement("div");
  const root = createRoot(host);
  cleanups.push(() => act(() => root.unmount()));
  act(() => root.render(createElement(Harness)));
  return { load: (files: File[]) => act(async () => { await api.loadMyShapeFiles(files); }), setNotice };
}
const file = (bytes: Uint8Array, name = "Text.lyl") => new File([bytes as Uint8Array<ArrayBuffer>], name);

describe("gp37 D5: the letters of designs only read", () => {
  it("are gone once the last of several readers is done, and are in no list meanwhile", async () => {
    const bytes = await design("a");
    resetCustomFontsForTests();
    const [first, second] = [readingPassingFonts(), readingPassingFonts()];
    await importLylProject(bytes, { inPassing: true });
    first();
    first();
    expect([customFontEntry(fontId("a"))?.id, customFontList()]).toEqual([fontId("a"), []]);
    // Nor is it the font of a new text where it is the saved default.
    expect([availableTextFont(fontId("a")), textFontLabel(fontId("a"))]).toEqual([undefined, null]);
    second();
    expect(customFontEntry(fontId("a"))).toBeNull();
  });

  it("stay when the design is opened while it is read in passing", async () => {
    const bytes = await design("a");
    resetCustomFontsForTests();
    const done = readingPassingFonts();
    await importLylProject(bytes, { inPassing: true });
    await importLylProject(bytes);
    expect(availableTextFont(fontId("a"))).toBe(fontId("a"));
    done();
    expect(customFontList().map((font) => font.id)).toEqual([fontId("a")]);
  });

  it("custom shapes loaded from files: each is kept with its letters, the session does not", async () => {
    const [one, two] = [await design("a"), await design("b")];
    resetCustomFontsForTests();
    const { load } = mountHook();
    await load([file(one, "One.lyl"), file(two, "Two.lyl"), file(new Uint8Array([1, 2, 3]), "Broken.lyl")]);
    expect(kept.shapes.map(({ bytes }) => fontsOf(bytes))).toEqual([[fontId("a")], [fontId("b")]]);
    expect([customFontEntry(fontId("a")), customFontEntry(fontId("b"))]).toEqual([null, null]);
  });

  it("a file that ends the loading early lets them go as well", async () => {
    const bytes = await design("a");
    resetCustomFontsForTests();
    const { load, setNotice } = mountHook();
    const tooLarge = Object.assign(new Error("Too large"), { name: "BackupTooLargeError" });
    await load([file(bytes), { name: "Big.zip", arrayBuffer: async () => { throw tooLarge; } } as unknown as File]);
    expect(setNotice).toHaveBeenLastCalledWith("Too large");
    expect(kept.shapes).toHaveLength(1);
    expect(customFontEntry(fontId("a"))).toBeNull();
  });

  it("custom shapes of the server on their way into a backup: gone afterwards, and another reader's stay until it is done", async () => {
    const [one, two] = [await design("a"), await design("b")];
    resetCustomFontsForTests();
    const other = readingPassingFonts();
    await importLylProject(two, { inPassing: true });
    kept.server = [{ name: "One", bytes: async () => one }, { name: "Gone", bytes: async () => { throw new Error("404"); } }];
    const { serverCustomShapesBackupEntries } = await import("@/lib/backupDownload");
    const packed = await serverCustomShapesBackupEntries();
    expect([packed.count, packed.skipped]).toEqual([1, ["Gone"]]);
    expect(customFontEntry(fontId("b"))?.id).toBe(fontId("b"));
    other();
    expect([customFontEntry(fontId("a")), customFontEntry(fontId("b"))]).toEqual([null, null]);
    await serverCustomShapesBackupEntries();
    expect(customFontEntry(fontId("a"))).toBeNull();
  });
});
