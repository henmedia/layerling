import { describe, expect, it } from "vitest";
import { readSplitConnectorMemory, rememberSplitConnectors, splitConnectorStart } from "@/lib/splitConnectorMemory";
import { SPLIT_CONNECTOR_DEFAULTS, splitConnectorDefaults } from "@/lib/splitConnectors";

function storage(initial?: string) {
  const items = new Map<string, string>();
  if (initial !== undefined) items.set("layerling.splitConnectors", initial);
  return { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value) };
}

describe("the Split tool remembers its connector settings (Discussion #2428)", () => {
  it("opens with the built-in options when nothing was changed", () => {
    expect(splitConnectorStart(SPLIT_CONNECTOR_DEFAULTS, storage())).toEqual(SPLIT_CONNECTOR_DEFAULTS);
  });

  it("keeps what was changed, next to earlier changes, and leaves the rest at the start", () => {
    const store = storage();
    rememberSplitConnectors({ kind: "dovetail" }, store);
    rememberSplitConnectors({ dovetailChamfers: false }, store);
    const start = splitConnectorStart(SPLIT_CONNECTOR_DEFAULTS, store);
    expect(start.kind).toBe("dovetail");
    expect(start.dovetailChamfers).toBe(false);
    expect(start.dovetailWidth).toBe(SPLIT_CONNECTOR_DEFAULTS.dovetailWidth);
  });

  it("lets the clearance follow the printer's play until it is changed by hand", () => {
    const store = storage();
    rememberSplitConnectors({ dovetailChamfers: false }, store);
    expect(splitConnectorStart(splitConnectorDefaults(0.1), store).clearance).toBe(0.1);
    rememberSplitConnectors({ clearance: 0.3 }, store);
    expect(splitConnectorStart(splitConnectorDefaults(0.1), store).clearance).toBe(0.3);
  });

  it("ignores unreadable, unknown or wrongly typed memory", () => {
    expect(readSplitConnectorMemory(storage("{broken"))).toEqual({});
    expect(readSplitConnectorMemory(storage("[1,2]"))).toEqual({});
    expect(readSplitConnectorMemory(storage(JSON.stringify({ dovetailChamfers: "no", other: 1, count: 3 })))).toEqual({ count: 3 });
    expect(readSplitConnectorMemory(null)).toEqual({});
  });
});
