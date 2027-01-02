import { afterEach, describe, expect, it, vi } from "vitest";
import { readRecentExportNames, rememberExportName } from "@/lib/exportNames";

// A browser that blocks storage throws on `window.localStorage` itself, before anything is read from it.
describe("recent export names where the browser blocks storage", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("never throws and keeps the names of this session", () => {
    vi.stubGlobal("window", { get localStorage(): Storage { throw new Error("SecurityError"); } });
    expect(readRecentExportNames()).toEqual([]);
    const first = rememberExportName("Box");
    expect(first).toEqual(["Box"]);
    expect(rememberExportName("Lid", undefined, first)).toEqual(["Lid", "Box"]);
  });
});
