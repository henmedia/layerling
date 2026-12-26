import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { buildSupportRib, normalizeSupportRib, type SupportRibFace } from "@/lib/supportRib";

let runtime: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

function faceAtAngle(angle: number, high: number): SupportRibFace {
  const rad = (angle * Math.PI) / 180;
  return {
    point: { x: 0, y: 0, z: 0 },
    normal: { x: 0, y: -Math.cos(rad), z: Math.sin(rad) },
    angle,
    low: 0,
    high,
  };
}

describe("audit gp35-72: support rib bridges do not protrude past the back wall", () => {
  it("clamps upper bridges inside the rib back wall and rounded top", () => {
    const cases = [
      { angle: 75, high: 5, gap: 0.4, topRadius: 1, filletRadius: 0 },
      { angle: 30, high: 10, gap: 0.2, topRadius: 0, filletRadius: 0 },
      { angle: 15, high: 10, gap: 0.2, topRadius: 3, filletRadius: 1 },
      { angle: 60, high: 6, gap: 0.5, topRadius: 2, filletRadius: 1 },
    ];
    for (const c of cases) {
      const settings = normalizeSupportRib({
        height: c.high,
        thickness: 0.8,
        gap: c.gap,
        layerHeight: 0.2,
        footThickness: 0.6,
        topRadius: c.topRadius,
        filletRadius: c.filletRadius,
      });
      const built = buildSupportRib(runtime, faceAtAngle(c.angle, c.high), settings);
      expect(built.ok).toBe(true);
      if (!built.ok) continue;
      const rad = (c.angle * Math.PI) / 180;
      const back = (built.plan.measures.gap + Math.cos(rad) * built.plan.height) / Math.sin(rad);
      let maxSAboveFoot = -Infinity;
      for (let i = 0; i < built.positions.length; i += 3) {
        const y = built.positions[i + 1];
        const s = built.positions[i + 2];
        if (y > built.plan.measures.footThickness + 1e-4) {
          maxSAboveFoot = Math.max(maxSAboveFoot, s);
        }
      }
      expect(maxSAboveFoot).toBeLessThanOrEqual(back + 1e-4);
    }
  });
});
