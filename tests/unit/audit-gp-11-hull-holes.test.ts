import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { buildHullShapeFromSelection } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  kernel.runtime = Promise.resolve(runtime);
});

function makeBox(id: string, x: number, width: number, depth: number, height: number, hole = false): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x,
    z: 0,
    elevation: 0,
    width,
    depth,
    height,
    size: Math.max(width, depth),
    rotation: 0,
    hole,
    locked: false,
    hidden: false,
  };
}

function positionsVolume(positions: number[]) {
  let total = 0;
  for (let i = 0; i + 8 < positions.length; i += 9) {
    const ax = positions[i], ay = positions[i + 1], az = positions[i + 2];
    const bx = positions[i + 3], by = positions[i + 4], bz = positions[i + 5];
    const cx = positions[i + 6], cy = positions[i + 7], cz = positions[i + 8];
    total += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  return Math.abs(total) / 6;
}

describe("Audit gp-11: buildHullShapeFromSelection pads flush hole cutters", () => {
  it("cuts a flush through-hole cleanly out of a hull with exact expected volume and height", async () => {
    // Two 10x10x10 boxes at x=-10 and x=+10 -> hull is 30x10x10 (volume 3000 mm^3).
    // Flush hole 10x10x10 at x=0 -> remaining volume must be 2000 mm^3, height still 10 mm.
    const left = makeBox("left", -10, 10, 10, 10);
    const right = makeBox("right", 10, 10, 10, 10);
    const hole = makeBox("hole", 0, 10, 10, 10, true);

    const outcome = await buildHullShapeFromSelection([left, right, hole], 500_000);
    expect(outcome.group).not.toBeNull();
    const group = outcome.group!;
    expect(group.height).toBeCloseTo(10, 3);
    expect(group.width).toBeCloseTo(30, 3);
    expect(group.depth).toBeCloseTo(10, 3);

    const volume = positionsVolume(group.importedMesh!.positions);
    expect(volume).toBeCloseTo(2000, 0);
  });

  it("cuts a flush cylindrical hole through a cylindrical hull without leaving coplanar end-cap skins", async () => {
    const cylA: WorkplaneShape = { ...makeBox("a", -12, 12, 12, 10), kind: "cylinder" };
    const cylB: WorkplaneShape = { ...makeBox("b", 12, 12, 12, 10), kind: "cylinder" };
    const hole: WorkplaneShape = { ...makeBox("h", 0, 6, 6, 10, true), kind: "cylinder" };

    const outcome = await buildHullShapeFromSelection([cylA, cylB, hole], 500_000);
    expect(outcome.group).not.toBeNull();
    const group = outcome.group!;
    expect(group.height).toBeCloseTo(10, 3);
    // Expected volume: hull of two r=6 cylinders spaced 24mm apart = (24*12 + pi*36)*10 ≈ 4010.97 mm^3
    // Minus r=3 cylinder hole (pi*9*10 ≈ 282.74 mm^3) ≈ 3728.2 mm^3 (faceted slightly lower).
    const volume = positionsVolume(group.importedMesh!.positions);
    expect(volume).toBeGreaterThan(3600);
    expect(volume).toBeLessThan(3800);
  });
});
