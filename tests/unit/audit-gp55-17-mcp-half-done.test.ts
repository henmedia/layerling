import { beforeEach, describe, expect, it } from "vitest";
import { readSelectionSets, writeSelectionSets, type SelectionSet } from "@/lib/selectionSets";
import { runMcpAction } from "./helpers/mcpActionHarness";

// A command of an assistant that ends in an error leaves everything as it was: what it had done before the error is not kept.
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  Object.assign(globalThis, { window: { localStorage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) }, dispatchEvent: () => true } });
});

const shapes = [{ id: "a", color: "#111111" }, { id: "b", color: "#222222" }];
const kept = () => readSelectionSets("one").map((set) => set.name);

function select(params: Record<string, unknown>) {
  writeSelectionSets("one", [{ name: "first", ids: ["a"] }, { name: "second", ids: ["b"] }]);
  const write = (change: (sets: SelectionSet[]) => SelectionSet[]) => writeSelectionSets("one", change(readSelectionSets("one")));
  return runMcpAction("select_objects", params, {
    readSelectionSets, writeSelectionSets, projectInfoRef: { current: { projectId: "one" } }, workspaceSettingsRef: { current: {} }, selectedIdsRef: { current: [] },
    currentShapes: () => shapes, mcpObjectIds: (ids: unknown) => (ids === undefined ? [] : [ids].flat()), mcpShapeSummary: (shape: unknown) => shape, sceneSummary: (shape: unknown) => shape, buildPlateCount: () => 2,
    selectionSets: { remove: (name: string) => kept().includes(name) && write((sets) => sets.filter((set) => set.name !== name)) },
    pickSelectionSet: (name: string) => readSelectionSets("one").find((set) => set.name === name)?.ids ?? null,
    saveSelectionSet: (name: string, ids: string[]) => write((sets) => [...sets, { name, ids }]), selectSetIds: () => undefined, selectSameColor: () => [], setSelectedIds: () => undefined,
  });
}

describe("select_objects with removeSet", () => {
  it.each([[{ set: "missing" }], [{ set: "first" }], [{ saveAs: "x" }], [{ plate: 99 }], [{ sameColor: true, ids: ["a"] }]])("keeps the named selection when the rest is refused: %j", async (rest) => {
    await expect(select({ removeSet: "first", ...rest })).rejects.toThrow();
    expect(kept()).toEqual(["first", "second"]);
  });

  it("removes it where the call goes through", async () => {
    await select({ removeSet: "first" });
    expect(kept()).toEqual(["second"]);
    await expect(select({ removeSet: "first", set: "second" })).resolves.toMatchObject({ selectedIds: ["b"] });
    expect(kept()).toEqual(["second"]);
    await select({ removeSet: "first", saveAs: "first", ids: ["b"] });
    expect(readSelectionSets("one")).toContainEqual({ name: "first", ids: ["b"] });
  });
});

describe("printer_play with makeFitTest", () => {
  const play = (params: Record<string, unknown>, made: unknown, playNow: { value: number | null }) => runMcpAction("printer_play", params, {
    MIN_PRINTER_PLAY: 0, MAX_PRINTER_PLAY: 1, FIT_TEST_PIN_DIAMETER: 8, FIT_TEST_CLEARANCES: [], PRINTER_PLAY_SETTINGS: [], normalizePrinterPlay: (value: number) => value,
    setPrinterPlay: (value: number | null) => { playNow.value = value; }, getPrinterPlay: () => playNow.value, placeFitTest: async () => made, mcpShapeSummary: (shape: unknown) => shape,
    fitTestPinBaseChosen: () => false, fitTestHoles: () => [], printerPlayPrinter: () => null, printerPresetById: () => null, printerPlaySource: () => null,
  });

  it("keeps the play as it was when the test piece could not be placed", async () => {
    for (const asked of [{ play: 0.2 }, { clear: true }]) {
      const now = { value: 0.1 as number | null };
      await expect(play({ ...asked, makeFitTest: true }, { error: "not placed" }, now)).rejects.toThrow("not placed");
      expect(now.value).toBe(0.1);
    }
  });

  it("keeps the new play once it stands", async () => {
    const now = { value: 0.1 as number | null };
    await expect(play({ play: 0.2, makeFitTest: true }, { shape: { id: "test" } }, now)).resolves.toMatchObject({ play: 0.2 });
    await expect(play({ clear: true }, null, now)).resolves.toMatchObject({ play: null, measured: false });
  });
});

describe("detail_level", () => {
  const detail = (params: Record<string, unknown>, calls: string[]) => runMcpAction("detail_level", params, {
    sketchOnScreenRef: { current: false }, isDetailLevel: (value: unknown) => typeof value === "number" && value >= 1 && value <= 5, detailItems: () => ["grid"],
    setDetailLevel: (_view: string, level: number) => calls.push(`level ${level}`), setDetail: (_view: string, item: string, shown: boolean) => calls.push(`${item} ${shown}`),
    detailSnapshot: () => ({ state: { level: 2 } }), detailFlags: () => ({}), isOwnDetail: () => false,
  });

  it("changes nothing when show names something unknown, and sets both otherwise", async () => {
    const calls: string[] = [];
    await expect(detail({ level: 2, show: { badKey: true } }, calls)).rejects.toThrow("show takes true or false for: grid");
    expect(calls).toEqual([]);
    await detail({ level: 2, show: { grid: false } }, calls);
    expect(calls).toEqual(["level 2", "grid false"]);
  });
});
