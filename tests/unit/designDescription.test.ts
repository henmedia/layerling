import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DESIGN_DESCRIPTION_MAX_LENGTH, normalizeDesignDescription, readDesignDescription, writeDesignDescription } from "@/lib/designDescription";
import { removeDesignStorage } from "@/lib/designStorageCleanup";
import { exportLylProject, importLylProject, withLylProjectName } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

// Discussion #2278: a few lines about a design, read on the start page without opening it.

const box = { id: "box-1", name: "Box", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;

function pack(projectId: string, description?: string | null) {
  return exportLylProject({
    projectId,
    projectName: "Stock cube dispenser",
    ...(description === undefined ? {} : { description }),
    createdAt: Date.UTC(2026, 10, 1),
    modifiedAt: Date.UTC(2026, 10, 2),
    shapes: [box],
    history: [],
    historyIndex: 0,
    assets: [],
    compressionLevel: 1,
  });
}

// The tests run without a browser: a small store stands in for localStorage.
let store: Map<string, string>;
beforeEach(() => {
  store = new Map();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, String(value)),
      removeItem: (key: string) => void store.delete(key),
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("the description of a design (Discussion #2278)", () => {
  it("keeps its lines as typed, without control characters or empty lines at the ends, and no longer than the limit", () => {
    expect(normalizeDesignDescription("\n\nPLA, 0.2 mm   \r\n\r\nPrinted twice\t\u0007ok\n\n")).toBe("PLA, 0.2 mm\n\nPrinted twice\t ok");
    expect(Array.from(normalizeDesignDescription("ä".repeat(DESIGN_DESCRIPTION_MAX_LENGTH + 50)))).toHaveLength(DESIGN_DESCRIPTION_MAX_LENGTH);
    expect(normalizeDesignDescription(12)).toBe("");
  });

  it("is kept per design in the browser, and an empty one removes it", () => {
    writeDesignDescription("p1", "  Lid prints separately  ");
    expect(readDesignDescription("p1")).toBe("Lid prints separately");
    expect(readDesignDescription("p2")).toBe("");
    writeDesignDescription("p1", "   ");
    expect(store.has("layerling.designDescription.p1")).toBe(false);
  });

  it("goes away with its design", () => {
    writeDesignDescription("p1", "Some notes");
    removeDesignStorage(["p1"]);
    expect(readDesignDescription("p1")).toBe("");
  });

  it("goes into the .lyl file and comes back from it", async () => {
    expect((await importLylProject(await pack("p1", "Two parts\nPETG"))).description).toBe("Two parts\nPETG");
    expect((await importLylProject(await pack("p1", null))).description).toBeUndefined();
  });

  it("is taken from the browser when the editor saves without naming it", async () => {
    writeDesignDescription("p1", "Version 3, printed");
    expect((await importLylProject(await pack("p1"))).description).toBe("Version 3, printed");
  });

  it("written on the start page, goes into the package that is handed on, and an emptied one leaves it", async () => {
    const saved = await pack("p1", "Old text");
    const changed = await withLylProjectName(saved, "Stock cube dispenser", "New text");
    expect((await importLylProject(changed)).description).toBe("New text");
    expect((await importLylProject(changed)).projectName).toBe("Stock cube dispenser");
    const emptied = await withLylProjectName(saved, "Stock cube dispenser", "");
    expect((await importLylProject(emptied)).description).toBeUndefined();
    // Nothing to change: the same bytes come back, and without a description given it is left as it is.
    expect(await withLylProjectName(saved, "Stock cube dispenser", "Old text")).toEqual(saved);
    expect(await withLylProjectName(saved, "Stock cube dispenser")).toEqual(saved);
  });
});
