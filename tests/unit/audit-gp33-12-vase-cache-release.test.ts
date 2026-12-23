import { describe, expect, it } from "vitest";
import { normalizeVaseSettings } from "@/lib/vaseSettings";
import { fittedVaseMesh, releaseIdleVaseWorker, vasePrintReport } from "@/lib/vaseShape";

describe("Audit gp33-12: releaseIdleVaseWorker clears fitted mesh and print report caches", () => {
  it("drops cached FittedVase meshes and VasePrintReports when idle and rebuilds bit-identical data on demand", () => {
    const shape = {
      id: "vase-cache-1",
      width: 80,
      depth: 80,
      height: 120,
      vase: normalizeVaseSettings({ section: "vieleck", polySides: 6, quality: "entwurf" }),
    };

    const fittedBefore = fittedVaseMesh(shape);
    const reportBefore = vasePrintReport(shape);
    // Warm hits return the exact cached references.
    expect(fittedVaseMesh(shape)).toBe(fittedBefore);
    expect(vasePrintReport(shape)).toBe(reportBefore);

    releaseIdleVaseWorker();

    // After releasing idle vase resources, old cache entries must be gone, while rebuilt data is bit-identical.
    const fittedAfter = fittedVaseMesh(shape);
    const reportAfter = vasePrintReport(shape);
    expect(fittedAfter).not.toBe(fittedBefore);
    expect(reportAfter).not.toBe(reportBefore);
    expect(fittedAfter.triangleCount).toBe(fittedBefore.triangleCount);
    expect(fittedAfter.vertices).toEqual(fittedBefore.vertices);
    expect(fittedAfter.indices).toEqual(fittedBefore.indices);
    expect(fittedAfter.map).toEqual(fittedBefore.map);
    expect(reportAfter).toEqual(reportBefore);
  }, 20000);
});
