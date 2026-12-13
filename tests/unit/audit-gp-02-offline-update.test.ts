import { describe, expect, it } from "vitest";
import { isNewerThanRunning, type VersionInfo } from "@/lib/newVersionWatch";

const versionInfo = (version: string, build = "b2"): VersionInfo => ({
  version,
  build,
  highlights: [],
});

describe("audit gp-02: offline-started page version check", () => {
  it("detects when the first fetched version.json is newer than the running page", () => {
    expect(isNewerThanRunning("1.199.0", versionInfo("1.200.0"))).toBe(true);
    expect(isNewerThanRunning("1.200.0", versionInfo("1.200.0"))).toBe(false);
    expect(isNewerThanRunning("1.200.0", versionInfo("1.199.0"))).toBe(false);
    expect(isNewerThanRunning("", versionInfo("1.200.0"))).toBe(false);
  });
});
