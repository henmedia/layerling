import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  emptySpaceSelectionAction,
  PROPERTIES_PINNED_STORAGE_KEY,
  readPropertiesPinned,
  writePropertiesPinned,
  type EmptySpaceGesture,
} from "@/lib/propertiesPin";

const KEPT_GESTURES: EmptySpaceGesture[] = ["click", "touchTap", "slicerClick", "groupGapClick"];
const ALWAYS_CLEAR_GESTURES: EmptySpaceGesture[] = ["emptyMarquee", "escape", "touchMultiOff", "tapeMove"];

describe("emptySpaceSelectionAction (Discussion #3114)", () => {
  it("clears selection for every gesture when unpinned", () => {
    for (const gesture of [...KEPT_GESTURES, ...ALWAYS_CLEAR_GESTURES]) {
      expect(emptySpaceSelectionAction({ pinned: false, inspectorShown: true, toolOpen: false, gesture })).toBe("clear");
    }
  });

  it("keeps selection for plain empty-space clicks/taps when pinned and inspector is shown with no tool open", () => {
    for (const gesture of KEPT_GESTURES) {
      expect(emptySpaceSelectionAction({ pinned: true, inspectorShown: true, toolOpen: false, gesture })).toBe("keep");
    }
  });

  it("still clears selection for deliberate clear gestures even when pinned", () => {
    for (const gesture of ALWAYS_CLEAR_GESTURES) {
      expect(emptySpaceSelectionAction({ pinned: true, inspectorShown: true, toolOpen: false, gesture })).toBe("clear");
    }
  });

  it("ignores the pin when the properties panel is not shown (e.g. split, edge tools, tape, empty selection)", () => {
    for (const gesture of [...KEPT_GESTURES, ...ALWAYS_CLEAR_GESTURES]) {
      expect(emptySpaceSelectionAction({ pinned: true, inspectorShown: false, toolOpen: false, gesture })).toBe("clear");
    }
  });

  it("ignores the pin while a selection-bound tool or pick mode is open", () => {
    for (const gesture of [...KEPT_GESTURES, ...ALWAYS_CLEAR_GESTURES]) {
      expect(emptySpaceSelectionAction({ pinned: true, inspectorShown: true, toolOpen: true, gesture })).toBe("clear");
    }
  });
});

describe("propertiesPinned storage helpers", () => {
  it("defaults to false and round-trips through storage", () => {
    const map = new Map<string, string>();
    const storage = {
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => {
        map.set(key, value);
      },
    };
    expect(readPropertiesPinned(storage)).toBe(false);
    writePropertiesPinned(true, storage);
    expect(map.get(PROPERTIES_PINNED_STORAGE_KEY)).toBe("true");
    expect(readPropertiesPinned(storage)).toBe(true);
    writePropertiesPinned(false, storage);
    expect(map.get(PROPERTIES_PINNED_STORAGE_KEY)).toBe("false");
    expect(readPropertiesPinned(storage)).toBe(false);
  });

  it("handles blocked storage without throwing", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readPropertiesPinned(blocked)).toBe(false);
    expect(() => writePropertiesPinned(true, blocked)).not.toThrow();
    expect(readPropertiesPinned(null)).toBe(false);
    expect(() => writePropertiesPinned(true, null)).not.toThrow();
  });
});

describe("properties pin wiring", () => {
  it("routes all four empty-click sites through one handler in WorkplaneViewport", () => {
    const viewport = readFileSync(path.resolve("apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    expect(viewport).toContain('handleEmptySpaceClickRef.current("touchTap")');
    expect(viewport).toContain('handleEmptySpaceClickRef.current("slicerClick")');
    expect(viewport).toContain('handleEmptySpaceClickRef.current("click")');
    expect(viewport).toContain('handleEmptySpaceClickRef.current("groupGapClick")');
  });

  it("renders the pin button in both ShapeInspector and SelectionInspector", () => {
    const inspector = readFileSync(path.resolve("apps/web/src/components/workplane/ShapeInspector.tsx"), "utf8");
    const matches = inspector.match(/data-testid="inspector-pin-button"/g) ?? [];
    expect(matches.length).toBe(2);
  });

  it("keeps selectionToolOpen in sync with the other-tool-open checks in LayerlingEditor", () => {
    const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

    // Collect every tool state variable referenced in the existing `const otherToolOpen = Boolean(...)` checks
    // (including `otherForArray` / `otherForScale`). Taking their union captures every tool (since each tool's
    // own check omits itself, while the other checks include it).
    const otherChecks = [...editor.matchAll(/const (?:otherToolOpen|otherForArray|otherForScale) = Boolean\(([\s\S]*?)\);/g)];
    expect(otherChecks.length).toBeGreaterThanOrEqual(5);

    const otherTools = new Set<string>();
    for (const match of otherChecks) {
      for (const token of match[1].match(/\b[a-z][A-Za-z0-9]*\b/g) ?? []) {
        otherTools.add(token);
      }
    }

    // Extract the `selectionToolOpen={Boolean(...)}` expression passed to WorkplaneViewport.
    const pinPropMatch = editor.match(/selectionToolOpen=\{Boolean\(([\s\S]*?)\)\}/);
    expect(pinPropMatch).not.toBeNull();
    const selectionTools = new Set<string>(pinPropMatch![1].match(/\b[a-z][A-Za-z0-9]*\b/g) ?? []);

    // Named exceptions:
    // - alignMode, mirrorMode: exited on empty-space click via onExitAlignOrMirror while keeping selection
    // - splitSession, edgeModifier (incl. Moulding): hide the properties panel, so inspectorShown is false
    const NAMED_EXCEPTIONS = new Set(["alignMode", "mirrorMode", "splitSession", "edgeModifier"]);
    for (const exception of NAMED_EXCEPTIONS) {
      expect(otherTools.has(exception)).toBe(true);
    }

    const missing = [...otherTools].filter((tool) => !NAMED_EXCEPTIONS.has(tool) && !selectionTools.has(tool)).sort();
    expect(missing).toEqual([]);
  });
});
