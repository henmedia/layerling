import { describe, expect, it } from "vitest";
import { screwBossMesh, screwBossPlan } from "@/lib/screwBoss";

// A boss at its lowest height with gussets: the gussets' top reached the post's top, and the post's wall between the two
// was a band of triangles with no area (Antigravity round 20).

function flatTriangles(positions: number[], indices: number[]) {
  let flat = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t], indices[t + 1], indices[t + 2]].map((i) => positions.slice(i * 3, i * 3 + 3));
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const cross = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
    if (cross < 1e-9) flat += 1;
  }
  return flat;
}

describe("screw boss at its lowest height with gussets", () => {
  for (const height of [0.5, 0.55, 0.6, 0.9, 2, 10]) {
    it(`keeps the gussets below the top at ${height} mm`, () => {
      const shape = { width: 12, height, screwBossGussets: 4 };
      const plan = screwBossPlan(shape);
      expect(plan.gussets).toBe(4);
      expect(plan.gussetHeight).toBeLessThan(plan.height - 1e-6);
      const { mesh } = screwBossMesh(shape);
      expect(flatTriangles(mesh.positions, mesh.indices)).toBe(0);
    });
  }

  it("does not change the gussets of a boss 0.6 mm or taller", () => {
    expect(screwBossPlan({ width: 12, height: 0.6, screwBossGussets: 4 }).gussetHeight).toBeCloseTo(0.5, 9);
    expect(screwBossPlan({ width: 12, height: 10, screwBossGussets: 4 }).gussetHeight).toBeCloseTo(6, 9);
    expect(screwBossPlan({ width: 12, height: 10, screwBossGussets: 4, screwBossGussetHeight: 20 }).gussetHeight).toBeCloseTo(9.6, 9);
  });
});
