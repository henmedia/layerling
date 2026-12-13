import { describe, expect, it } from "vitest";
import { createHirthGeometry } from "@/lib/hirthGeometry";

describe("hirthGeometry scalar normal/winding parity", () => {
  const cases = [
    { name: "default symmetric", width: 40, height: 10, depth: 40, shape: { teeth: 24, centerHoleSize: 10 } },
    { name: "oval no bore", width: 50, height: 12, depth: 36, shape: { teeth: 18, centerHoleSize: 0 } },
    { name: "saw teeth 90 deg step", width: 40, height: 10, depth: 40, shape: { teeth: 16, centerHoleSize: 8, hirthSteepFlank: 90 } },
    { name: "saw teeth reversed 75 deg", width: 44, height: 11, depth: 40, shape: { teeth: 20, centerHoleSize: 10, hirthSteepFlank: 75, hirthReverse: true } },
    { name: "D-flat bore", width: 40, height: 10, depth: 40, shape: { teeth: 24, centerHoleSize: 12, boreFlat: "single" as const, boreFlatDepth: 2 } },
    { name: "double-D bore", width: 40, height: 10, depth: 40, shape: { teeth: 24, centerHoleSize: 12, boreFlat: "double" as const, boreFlatDepth: 1.5 } },
  ];

  it("builds valid finite geometry with unit normals and positive volume for all variants", () => {
    for (const c of cases) {
      const geo = createHirthGeometry(c.width, c.height, c.depth, c.shape);
      try {
        const pos = geo.getAttribute("position");
        const norm = geo.getAttribute("normal");
        expect(pos.count, c.name).toBeGreaterThan(0);
        expect(norm.count, c.name).toBe(pos.count);
        let volume6 = 0;
        for (let i = 0; i < pos.count; i += 3) {
          const ax = pos.getX(i), ay = pos.getY(i), az = pos.getZ(i);
          const bx = pos.getX(i + 1), by = pos.getY(i + 1), bz = pos.getZ(i + 1);
          const cx = pos.getX(i + 2), cy = pos.getY(i + 2), cz = pos.getZ(i + 2);
          volume6 += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
          for (let k = 0; k < 3; k += 1) {
            const nx = norm.getX(i + k), ny = norm.getY(i + k), nz = norm.getZ(i + k);
            const len = Math.hypot(nx, ny, nz);
            expect(Math.abs(len - 1), `${c.name} normal ${i + k}`).toBeLessThan(1e-5);
          }
        }
        expect(volume6 / 6, c.name).toBeGreaterThan(0);
      } finally {
        geo.dispose();
      }
    }
  });
});
