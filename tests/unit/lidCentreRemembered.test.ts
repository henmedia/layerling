import { afterEach, describe, expect, it, vi } from "vitest";
import { LID_CENTRE_STORAGE_KEY, readLidCentreOnPlate, storeLidCentreOnPlate } from "@/lib/lidTool";

/**
 * Discussion #2308: "Move box and lid to the middle of the plate" keeps the last choice in this browser, so a box that
 * should stay where it is is not moved with the next lid either.
 */
function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    values,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the lid's middle of the plate, remembered", () => {
  it("is on until it is switched off", () => {
    vi.stubGlobal("localStorage", memoryStorage());
    expect(readLidCentreOnPlate()).toBe(true);
  });

  it("keeps the last choice, off and on again", () => {
    const storage = memoryStorage();
    vi.stubGlobal("localStorage", storage);
    storeLidCentreOnPlate(false);
    expect(storage.values.get(LID_CENTRE_STORAGE_KEY)).toBe("off");
    expect(readLidCentreOnPlate()).toBe(false);
    storeLidCentreOnPlate(true);
    expect(readLidCentreOnPlate()).toBe(true);
  });

  it("starts on and does not throw where the browser keeps nothing", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("blocked"); },
    });
    expect(() => storeLidCentreOnPlate(false)).not.toThrow();
    expect(readLidCentreOnPlate()).toBe(true);
    vi.stubGlobal("localStorage", undefined);
    expect(readLidCentreOnPlate()).toBe(true);
  });
});
