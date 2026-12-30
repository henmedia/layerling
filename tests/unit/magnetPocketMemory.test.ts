import { describe, expect, it } from "vitest";
import { MAGNET_POCKET_TICKS_STORAGE_KEY, readMagnetPocketTicks, rememberMagnetPocketTicks } from "@/lib/magnetPocketMemory";

function storage(initial?: string) {
  const items = new Map<string, string>();
  if (initial !== undefined) items.set(MAGNET_POCKET_TICKS_STORAGE_KEY, initial);
  return { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value) };
}

describe("the Magnet pocket window remembers its two ticks (Discussion #2963)", () => {
  it("has both on until one is changed", () => {
    expect(readMagnetPocketTicks(storage())).toEqual({ well: true, both: true });
    expect(readMagnetPocketTicks(null)).toEqual({ well: true, both: true });
  });

  it("keeps each tick next to the other, switched off and on again", () => {
    const store = storage();
    rememberMagnetPocketTicks({ well: false }, store);
    expect(readMagnetPocketTicks(store)).toEqual({ well: false, both: true });
    rememberMagnetPocketTicks({ both: false }, store);
    expect(readMagnetPocketTicks(store)).toEqual({ well: false, both: false });
    rememberMagnetPocketTicks({ well: true }, store);
    expect(readMagnetPocketTicks(store)).toEqual({ well: true, both: false });
  });

  it("starts again from both on when what is kept cannot be read, or is no yes or no", () => {
    for (const broken of ["{broken", "null", "3", "[]", JSON.stringify({ well: "no", both: 0 })]) {
      expect(readMagnetPocketTicks(storage(broken))).toEqual({ well: true, both: true });
    }
  });

  it("goes on working where the browser keeps nothing", () => {
    const refusing = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("full"); } };
    expect(readMagnetPocketTicks(refusing)).toEqual({ well: true, both: true });
    expect(() => rememberMagnetPocketTicks({ well: false }, refusing)).not.toThrow();
  });
});
