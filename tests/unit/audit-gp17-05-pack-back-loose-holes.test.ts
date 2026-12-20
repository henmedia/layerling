import { describe, expect, it } from "vitest";
import { packBackOntoPlates, type PlateWorkspace } from "@/lib/buildPlates";
import type { WorkplaneShape } from "@/types/layerling";

function box(id: string, x: number, z: number, width: number, depth: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#e03131",
    x,
    z,
    size: Math.max(width, depth),
    width,
    depth,
    height: 10,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    locked: false,
    hidden: false,
    ...extra,
  };
}

describe("audit gp17-05: packBackOntoPlates with loose holes", () => {
  it("moves a loose hole in ids along with its host body instead of stranding it", () => {
    const workspace: PlateWorkspace = { width: 200, depth: 200 };
    const host = box("host", 120, 0, 40, 40);
    const hole = box("hole", 125, -5, 10, 10, { hole: true });

    const packed = packBackOntoPlates(workspace, [host, hole], new Set(["host", "hole"]));
    const movedHost = packed.shapes.find((s) => s.id === "host")!;
    const movedHole = packed.shapes.find((s) => s.id === "hole")!;

    expect(Math.abs(movedHost.x)).toBeLessThan(workspace.width / 2);
    expect(movedHole.x - movedHost.x).toBeCloseTo(5, 6);
    expect(movedHole.z - movedHost.z).toBeCloseTo(-5, 6);
  });

  it("leaves a loose hole not in ids untouched and behaves identically when no loose holes are passed", () => {
    const workspace: PlateWorkspace = { width: 200, depth: 200 };
    const host = box("host", 120, 0, 40, 40);
    const hole = box("hole", 125, -5, 10, 10, { hole: true });

    const packed = packBackOntoPlates(workspace, [host, hole], new Set(["host"]));
    const movedHost = packed.shapes.find((s) => s.id === "host")!;
    const keptHole = packed.shapes.find((s) => s.id === "hole")!;

    expect(Math.abs(movedHost.x)).toBeLessThan(workspace.width / 2);
    expect(keptHole.x).toBe(125);
    expect(keptHole.z).toBe(-5);
  });
});
