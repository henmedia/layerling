// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EDITOR_PROFILE_ELEMENT_ID, parseEditorProfile, profileBooleanValue, profileToolVisible } from "@/lib/editorProfile";
import { SIMPLE_MODE_BOOT_SCRIPT, SIMPLE_MODE_SHAPES, SIMPLE_MODE_STORAGE_KEY, SIMPLE_MODE_TOOLS, simpleModeKeepsShape, simpleModeKeepsTool } from "@/lib/simpleMode";

const src = (rel: string) => readFileSync(resolve(__dirname, "../../apps/web/src", rel), "utf8");

function sliceBetween(text: string, start: string, end: string) {
  const from = text.indexOf(start);
  expect(from, `anchor not found: ${start}`).toBeGreaterThan(-1);
  const to = text.indexOf(end, from + start.length);
  expect(to, `end not found: ${end}`).toBeGreaterThan(from);
  return text.slice(from, to);
}

/** Deterministic PRNG (mulberry32) for seeded property checks. */
function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("audit gp38-13: editorProfile and simpleMode enforcement", () => {
  afterEach(() => {
    document.getElementById(EDITOR_PROFILE_ELEMENT_ID)?.remove();
    delete document.documentElement.dataset.simpleMode;
    delete document.documentElement.dataset.simpleModeEnlarge;
    window.history.replaceState(null, "", "/");
    window.localStorage.clear();
  });

  it("seeded random editor profiles obey parse, visibility, and boolean-lock invariants", () => {
    const rand = mulberry32(381301);
    const toolIds = [...SIMPLE_MODE_TOOLS, "split", "bundle", "drop", "surfaceTexture", "import", "export", "attachments", "outliner", "toggle-hidden", "shapes-panel", "shape-box", "shape-gear"];
    for (let trial = 0; trial < 150; trial += 1) {
      const tools: Record<string, unknown> = {};
      const expectedVisible = new Map<string, boolean>();
      for (const id of toolIds) {
        const pick = rand();
        if (pick < 0.35) {
          const visible = rand() < 0.5;
          tools[id] = { visible };
          expectedVisible.set(id, visible);
        } else if (pick < 0.45) {
          tools[id] = { visible: "not-bool" };
        }
      }
      const hasDefault = rand() < 0.7;
      const defBool = rand() < 0.5;
      const locked = rand() < 0.5;
      tools.fillet = {
        ...(expectedVisible.has("fillet") ? { visible: expectedVisible.get("fillet") } : {}),
        options: {
          onlyVisibleEdges: {
            ...(hasDefault ? { default: defBool } : {}),
            locked,
            visible: rand() < 0.5,
          },
        },
      };
      const basePick = rand();
      const base = basePick < 0.33 ? "simple" : basePick < 0.66 ? "full" : undefined;
      const profile = parseEditorProfile(JSON.stringify({ version: 1, ...(base ? { base } : {}), tools }));
      expect(profile).not.toBeNull();
      for (const id of toolIds) {
        const fallback = rand() < 0.5;
        const expected = expectedVisible.has(id) ? expectedVisible.get(id)! : fallback;
        expect(profileToolVisible(profile, id, fallback)).toBe(expected);
      }
      const opt = profile!.tools.fillet?.options?.onlyVisibleEdges;
      expect(opt?.locked).toBe(hasDefault && locked);
      const remembered = rand() < 0.5;
      const resolved = profileBooleanValue(opt, remembered);
      if (hasDefault && locked) expect(resolved).toBe(defBool);
      else expect(resolved).toBe(remembered);
    }
  });

  it("ignores setSimpleMode writes when LAYERLING_SIMPLE_MODE is fixed to always", async () => {
    vi.resetModules();
    const mode = await import("@/lib/simpleMode");
    mode.setServerSimpleMode("always");
    mode.setSimpleMode(false);
    expect(mode.isSimpleModeFixed()).toBe(true);
    expect(mode.getSimpleMode()).toBe(true);
    expect(window.localStorage.getItem(SIMPLE_MODE_STORAGE_KEY)).toBeNull();
  });

  it("trims whitespace around ?mode= in SIMPLE_MODE_BOOT_SCRIPT like simpleModeFromParameter", () => {
    window.history.replaceState(null, "", "/?mode=%20simple%20");
    Function(SIMPLE_MODE_BOOT_SCRIPT)();
    expect(document.documentElement.dataset.simpleMode).toBe("on");
    expect(window.localStorage.getItem(SIMPLE_MODE_STORAGE_KEY)).toBe("on");
  });

  it("enforces editorProfile visibility for shapes, file tools, visibility tools, and favorites in SecondaryToolbar", () => {
    const toolbar = src("components/workplane/SecondaryToolbar.tsx");
    expect(toolbar).toContain("profileToolVisible(profile, `shape-${shape.id}`, !simpleMode || simpleModeKeepsShape(shape.id))");
    expect(toolbar).toContain('profileToolVisible(profile, "export", true)');
    expect(toolbar).toContain('profileToolVisible(profile, "attachments", true)');
    expect(toolbar).toContain('profileToolVisible(profile, "shapes-panel", true)');

    const visibilityBlock = sliceBetween(toolbar, "const clipboardTools =", "const combineShown =");
    expect(visibilityBlock).toContain("visibilityTools.filter(({ id }) => profileToolVisible(profile, id, true))");

    const dropdown = sliceBetween(toolbar, 'className="visibility-dropdown"', "visibility.showAllHidden");
    expect(dropdown).toContain('profileToolVisible(profile, "outliner", true)');

    const offered = sliceBetween(toolbar, "commandOfferedRef.current = (id: string) => {", "const favoriteItems");
    expect(offered).toContain('profileToolVisible(profile, id, !simpleMode || simpleModeKeepsShape(id.slice("shape-".length)))');

    const favs = sliceBetween(toolbar, "const favoriteItems: FavoriteItem[] =", "const onToolbarContextMenu =");
    expect(favs).toContain("profileToolVisible(profile, id, true)");
  });

  it("enforces editorProfile and simpleMode in LayerlingEditor context menus and built-in keyboard shortcuts", () => {
    const editor = src("components/LayerlingEditor.tsx");

    // Empty-workplane context menu filters paste/pasteHere via ribbonToolShownRef
    const emptyMenu = sliceBetween(editor, "if (!shapeContextMenu.onShape || !hasSelection) {", "const allHoles = selectedShapes.every");
    expect(emptyMenu).toContain('ribbonToolShownRef.current("paste")');

    // Selection context menu gates texture actions and ungroupAll
    const selectionMenu = sliceBetween(editor, "const items: ShapeContextMenuItem[] = [", "return items.filter((item) =>");
    expect(selectionMenu).toContain('ribbonToolShownRef.current("surfaceTexture")');
    expect(selectionMenu).toContain('ribbonToolShownRef.current("ungroup")');

    // Built-in keyboard shortcuts check tool availability
    const keyBlock = sliceBetween(editor, 'if (event.key === "Delete" || event.key === "Backspace") {', "window.addEventListener(\"keydown\", handleKeyDown);");
    expect(keyBlock).toContain('if (ribbonToolShownRef.current("delete")) deleteSelected();');
    expect(keyBlock).toContain('if (ribbonToolShownRef.current("undo")) undo();');
    expect(keyBlock).toContain('if (ribbonToolShownRef.current("redo")) redo();');
    expect(keyBlock).toContain('if (ribbonToolShownRef.current("copy")) copySelected();');
    expect(keyBlock).toContain('if (ribbonToolShownRef.current("copy") && ribbonToolShownRef.current("delete")) cutSelected();');
    expect(keyBlock).toContain('if (ribbonToolShownRef.current("paste"))');
    expect(keyBlock).toContain('if (textureKey && ribbonToolShownRef.current("surfaceTexture"))');
    expect(keyBlock).toContain('if (ribbonToolShownRef.current("duplicate")) duplicateSelected();');
    expect(keyBlock).toContain('if (ribbonToolShownRef.current("bundle")) bundleSelected();');
    expect(keyBlock).toContain('if (ribbonToolShownRef.current("ungroup")) ungroupSelected();');
    expect(keyBlock).toContain('if (ribbonToolShownRef.current("group")) groupSelected();');
    expect(keyBlock).toContain('if (profileToolVisible(getEditorProfile(), "export", true)) setTopPanel((panel) => (panel === "export" ? null : "export"));');
    expect(keyBlock).toContain('if (ribbonToolShownRef.current("drop")) dropSelectedToWorkplane(');
    expect(keyBlock).toContain('if (mirrorMode || ribbonToolShownRef.current("mirror")) toggleMirrorMode();');
    expect(keyBlock).toContain('if (alignMode || ribbonToolShownRef.current("align")) toggleAlignMode();');
    expect(keyBlock).toContain('else if (ribbonToolShownRef.current(kind)) startEdgeModifier(kind);');

    // History view Ctrl+E also respects profile export visibility
    const historyKeys = sliceBetween(editor, "if (historyViewIndex !== null) {", "if (sketchActive && toolbarMode === \"sketch\") {");
    expect(historyKeys).toContain('profileToolVisible(getEditorProfile(), "export", true)');
  });

  it("keeps SIMPLE_MODE_SHAPES and SIMPLE_MODE_TOOLS aligned with helpers", () => {
    for (const id of SIMPLE_MODE_TOOLS) expect(simpleModeKeepsTool(id)).toBe(true);
    for (const id of SIMPLE_MODE_SHAPES) expect(simpleModeKeepsShape(id)).toBe(true);
  });
});
