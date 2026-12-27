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
});
