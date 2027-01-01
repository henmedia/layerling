import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compareSemver, isNewerVersion } from "@/lib/appUpdate";
import { shownVersion } from "@/lib/shownVersion.mjs";
import { localizedError } from "@/lib/userErrors";
import { compareVersions } from "@/lib/whatsNew";

describe("the version as people read it", () => {
  it("has one number after the point from 2.0 on, and keeps a small release's third", () => {
    expect(shownVersion("2.0.0")).toBe("2.0");
    expect(shownVersion("v2.0.0")).toBe("v2.0");
    expect(shownVersion("2.10.0")).toBe("2.10");
    expect(shownVersion("10.3.0")).toBe("10.3");
    expect(shownVersion("2.0.1")).toBe("2.0.1");
  });

  it("leaves the releases before 2.0, and anything else, as they are", () => {
    for (const version of ["1.220.0", "v1.0.0", "2.0", "2.0.0-rc.1", "", "0.9.0"]) expect(shownVersion(version)).toBe(version);
  });

  it("is only shown: what is compared keeps three numbers, which every installed 1.x needs", () => {
    expect(readFileSync("package.json", "utf8")).toMatch(/"version": "\d+\.\d+\.\d+"/);
    expect(isNewerVersion("v2.0.0", "1.220.0")).toBe(true);
    expect(compareSemver("2.1.0", "2.0.1")).toBeGreaterThan(0);
    expect(compareVersions("2.0.0", "1.220.0")).toBeGreaterThan(0);
  });

  it("stands in the message about a design of a newer layerling", () => {
    const text = localizedError("This design was saved with layerling 2.1.0, newer than this layerling 2.0.0, and holds something this version does not know yet (x)");
    expect(text).toContain("2.1");
    expect(text).not.toMatch(/2\.[01]\.0/);
  });
});
