import { afterEach, describe, expect, it, vi } from "vitest";
import { renameServerCustomShape } from "@/lib/customShapesServer";
import { getPrinterPlayFor, PRINTER_PLAY_STORAGE_KEY, PRINTER_PLAYS_STORAGE_KEY, replacePrinterPlays, setPrinterPlayFor } from "@/lib/printerPlay";
import { buildSettingsFile, parseSettingsFile, readBrowserSettings, settingsFileText } from "@/lib/settingsFile";
import { notesWithSketchNotes, sketchNoteFrame } from "@/lib/sketchNotes";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { SketchProfile, WorkplaneNote, WorkplaneShape } from "@/types/layerling";

/* Antigravity round 27, part A: the findings that are pure functions (#2, #3, #4). */

function memoryStorage(items: Record<string, string> = {}) {
  const map = new Map(Object.entries(items));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
    map,
  } as unknown as Storage & { map: Map<string, string> };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("#2 the play kept without a printer in the settings file", () => {
  it("is written and read back", () => {
    const browser = readBrowserSettings(memoryStorage({ [PRINTER_PLAY_STORAGE_KEY]: "0.15", [PRINTER_PLAYS_STORAGE_KEY]: JSON.stringify({ x1: 0.2 }) }));
    expect(browser.printerPlay).toBe(0.15);
    expect(browser.printerPlays).toEqual({ x1: 0.2 });
    const parsed = parseSettingsFile(settingsFileText(buildSettingsFile(DEFAULT_WORKPLANE_WORKSPACE, "1.0 mm", browser, new Date())));
    expect(parsed!.browser.printerPlay).toBe(0.15);
  });

  it("is written as null when none is measured, which clears it on import", () => {
    const browser = readBrowserSettings(memoryStorage());
    expect(browser.printerPlay).toBeNull();
    const parsed = parseSettingsFile(settingsFileText(buildSettingsFile(DEFAULT_WORKPLANE_WORKSPACE, "1.0 mm", browser, new Date())));
    expect(parsed!.browser).toHaveProperty("printerPlay", null);
  });

  it("is left out of an older file that does not have it, so importing it leaves this browser's alone", () => {
    const old = JSON.stringify({ format: "layerling-settings", version: 1, savedAt: "", workspace: {}, browser: { printerPlays: { x1: 0.2 } } });
    const parsed = parseSettingsFile(old);
    expect(parsed).not.toBeNull();
    expect("printerPlay" in parsed!.browser).toBe(false);
    expect(parsed!.browser.printerPlays).toEqual({ x1: 0.2 });
  });

  it("the plays per printer of a file take the place of this browser's, the general play stays", () => {
    const storage = memoryStorage();
    vi.stubGlobal("window", { localStorage: storage, addEventListener: () => {}, removeEventListener: () => {} });
    setPrinterPlayFor("", 0.1);
    setPrinterPlayFor("old", 0.3);
    setPrinterPlayFor("kept", 0.25);
    replacePrinterPlays({ kept: 0.2, fresh: 0.05 });
    expect(getPrinterPlayFor("old")).toBe(0.1);
    expect(getPrinterPlayFor("kept")).toBe(0.2);
    expect(getPrinterPlayFor("fresh")).toBe(0.05);
    expect(getPrinterPlayFor("")).toBe(0.1);
    replacePrinterPlays({});
    expect(storage.map.has(PRINTER_PLAYS_STORAGE_KEY)).toBe(false);
    expect(getPrinterPlayFor("kept")).toBe(0.1);
  });
});

describe("#3 finishing a sketch keeps a note's request for the AI and its answer", () => {
  const square: SketchProfile = {
    points: [{ id: "a", x: 10, z: 10 }, { id: "b", x: 50, z: 10 }, { id: "c", x: 50, z: 30 }, { id: "d", x: 10, z: 30 }],
    segments: [
      { id: "ab", startId: "a", endId: "b", kind: "line" },
      { id: "bc", startId: "b", endId: "c", kind: "line" },
      { id: "cd", startId: "c", endId: "d", kind: "line" },
      { id: "da", startId: "d", endId: "a", kind: "line" },
    ],
  };
  const body: WorkplaneShape = {
    id: "body", name: "Sketch", kind: "mesh", color: "#78b96b", x: 30, z: -20, elevation: 0, size: 40, width: 40, depth: 20, height: 10, rotation: 0,
    sketchProfile: square,
    cadBrep: "brep",
    cadBrepFrame: { x: 30, z: 20, elevation: 0, width: 40, depth: 20, height: 10 },
  };
  const frame = sketchNoteFrame(body, "extrude", square);

  it("takes forAi and reply over from the note the sketch showed", () => {
    const notes: WorkplaneNote[] = [
      { id: "n1", text: "make it round", x: 0, y: 0, z: 0, forAi: true, reply: "Done", anchor: { shapeId: "body", normalized: [0, 0.5, 0] } },
      { id: "n2", text: "plain", x: 0, y: 0, z: 0, anchor: { shapeId: "body", normalized: [0, 0.5, 0] } },
    ];
    const next = notesWithSketchNotes(notes, "body", body, [
      { id: "n1", text: "make it round", x: 20, z: 20 },
      { id: "n2", text: "plain", x: 30, z: 20 },
      { id: "n9", text: "new", x: 10, z: 10 },
    ], frame);
    expect(next.find((note) => note.id === "n1")).toMatchObject({ forAi: true, reply: "Done" });
    const plain = next.find((note) => note.id === "n2")!;
    expect("forAi" in plain || "reply" in plain).toBe(false);
    const fresh = next.find((note) => note.id === "n9")!;
    expect("forAi" in fresh || "reply" in fresh).toBe(false);
  });
});

describe("#4 renaming a custom shape on the server", () => {
  const shape = { fileName: "halter.lyl", folder: "Brackets", revision: "r1" };

  it("renames the file in one request, a change of case included", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ project: { fileName: "Halter.lyl" } }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await renameServerCustomShape(shape, "Halter", "taken");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const params = new URL(url, "http://localhost").searchParams;
    expect(params.get("renameFileTo")).toBe("Halter.lyl");
    expect(params.get("fileName")).toBe("halter.lyl");
    expect(params.get("path")).toBe("Custom shapes/Brackets");
    expect(params.has("copyTo")).toBe(false);
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["If-Match"]).toBe('"r1"');
  });

  it("says the name is taken only when it is, not when the file changed", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "A project of that name is already in this folder" }), { status: 409 })));
    await expect(renameServerCustomShape(shape, "Other", "taken")).rejects.toThrow("taken");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "The shared project changed after you loaded it.", currentRevision: "r2" }), { status: 409 })));
    await expect(renameServerCustomShape(shape, "Other", "taken")).rejects.toThrow("changed after you loaded it");
  });

  it("does nothing when the name gives the same file", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await renameServerCustomShape(shape, "halter", "taken");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
