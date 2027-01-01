import { describe, expect, it, vi } from "vitest";
import { createRoundRoofGeometry } from "@/components/workplane/viewportShapeObjects";

describe("createRoundRoofGeometry (Audit gp56-08)", () => {
  it("does not call toNonIndexed() on an already non-indexed ExtrudeGeometry", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const geometry = createRoundRoofGeometry(20, 10, 20, 32);
      expect(geometry.index).toBeNull();
      expect(geometry.getAttribute("position").count).toBeGreaterThan(0);
      expect(warn).not.toHaveBeenCalledWith(expect.stringContaining("already non-indexed"));
      geometry.dispose();
    } finally {
      warn.mockRestore();
    }
  });
});
