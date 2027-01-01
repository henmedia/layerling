import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { adapterForShapes } from "@/lib/adapterBody";
import { ADAPTER_DEFAULTS } from "@/lib/adapterOptions";
import { manifoldFromMeshData } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape } from "@/lib/editorMeshCore";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as unknown as { window: unknown }).window = {
  location: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
};

const body = (kind: WorkplaneShape["kind"], more: Partial<WorkplaneShape>): WorkplaneShape => canonicalizeShape({
  id: `${kind}-${more.id ?? "a"}`, name: kind, kind, color: "#d97706", x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 40, height: 20, rotation: 0, ...more,
} as WorkplaneShape);

describe("Adapter joins on tilted bodies", () => {
  it("drops zero-volume union slivers when joining a plug or sleeve onto a tilted body with straight walls", async () => {
    const rt = await getManifoldRuntime();
    const tiltedA = body("tube", { id: "tiltedA", width: 40, depth: 40, height: 20, rotationX: 25, rotationZ: -30, rotation: 40 });
    const tiltedB = body("tube", { id: "tiltedB", width: 40, depth: 40, height: 20, elevation: 70, x: 40, rotationX: -20, rotationZ: 25, rotation: 15 });
    const solidA = manifoldFromMeshData(rt, meshForShape(tiltedA));
    const solidB = manifoldFromMeshData(rt, meshForShape(tiltedB));
    try {
      for (const opts of [
        { inside: "solid" as const, joinA: "plug" as const, joinB: "sleeve" as const },
        { inside: "wall" as const, joinA: "plug" as const, joinB: "sleeve" as const },
        { inside: "wall" as const, joinA: "plug" as const, joinB: "plug" as const },
        { inside: "wall" as const, joinA: "sleeve" as const, joinB: "sleeve" as const },
      ]) {
        const result = await adapterForShapes([tiltedA, tiltedB], {
          ...ADAPTER_DEFAULTS,
          ...opts,
          smooth: 0,
          sideA: "top",
          sideB: "bottom",
          joinDepth: 8,
          joinWall: 2,
        });
        expect(result.adapter).toBeTruthy();
        const solid = manifoldFromMeshData(rt, meshForShape(result.adapter!));
        try {
          expect(solid.status()).toBe("NoError");
          expect(solid.decompose()).toHaveLength(1);
          expect(solid.genus()).toBe(opts.inside === "solid" ? 0 : 1);
          const overlapA = solid.intersect(solidA);
          const overlapB = solid.intersect(solidB);
          expect(overlapA.volume()).toBeLessThan(0.01);
          expect(overlapB.volume()).toBeLessThan(0.01);
          overlapA.delete?.();
          overlapB.delete?.();
        } finally {
          solid.delete?.();
        }
      }
    } finally {
      solidA.delete?.();
      solidB.delete?.();
    }
  });
});
