import { describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { MAX_SHELL_POCKETS, MIN_SHELL_POCKET_POINT_TARGET, normalizeShellPockets, SHELL_POCKET_POINT_BUDGET } from "@/lib/shellGridLimits";
import { shellPocketOutlines } from "@/lib/shellWalls";

const room = { width: 200, depth: 120 };
async function getManifoldRuntime() {
  const runtime = await manifoldModule();
  runtime.setup();
  return runtime;
}
const box = (x: number, z: number) => [{ x, z }, { x: x + 20, z }, { x: x + 20, z: z + 30 }, { x, z: z + 30 }];
const boxes = Array.from({ length: 14 }, (_entry, index) => box(4 + (index % 7) * 27, 4 + Math.floor(index / 7) * 40));
// A wavy round outline with far more corners than a pocket stores.
const wavy = Array.from({ length: 2000 }, (_entry, index) => {
  const angle = (2 * Math.PI * index) / 2000;
  const radius = 40 + 2 * Math.sin(40 * angle);
  return { x: 100 + radius * Math.cos(angle), z: 60 + radius * Math.sin(angle) };
});

describe("shaped pockets: how many, and how many corners (#2466)", () => {
  it("takes fourteen boxes as fourteen pockets of few corners", async () => {
    const outlines = shellPocketOutlines(await getManifoldRuntime(), boxes, 0.3, room);
    expect(outlines).toHaveLength(14);
    for (const outline of outlines) expect(outline.length).toBeLessThanOrEqual(24);
    expect(normalizeShellPockets(outlines.map((points) => ({ points, depth: 10 })))).toHaveLength(14);
  });

  it("keeps at most the limit", () => {
    const many = Array.from({ length: MAX_SHELL_POCKETS + 3 }, () => ({ points: box(1, 1), depth: 5 }));
    expect(normalizeShellPockets(many)).toHaveLength(MAX_SHELL_POCKETS);
  });

  it("thins a traced outline further once the box's pockets have used up the budget", async () => {
    const runtime = await getManifoldRuntime();
    const circle = Array.from({ length: 2000 }, (_entry, index) => ({ x: 100 + 50 * Math.cos((2 * Math.PI * index) / 2000), z: 60 + 50 * Math.sin((2 * Math.PI * index) / 2000) }));
    const [fresh] = shellPocketOutlines(runtime, [circle], 0.3, room);
    const [late] = shellPocketOutlines(runtime, [circle], 0.3, room, SHELL_POCKET_POINT_BUDGET);
    expect(fresh.length).toBeGreaterThan(MIN_SHELL_POCKET_POINT_TARGET);
    expect(fresh.length).toBeLessThanOrEqual(400);
    expect(late.length).toBeLessThanOrEqual(MIN_SHELL_POCKET_POINT_TARGET);
  });

  it("keeps the whole part inside the pocket however far it is thinned, teeth and waves alike", async () => {
    const runtime = await getManifoldRuntime();
    const gear = Array.from({ length: 720 }, (_entry, index) => {
      const angle = (2 * Math.PI * index) / 720;
      const radius = index % 20 < 10 ? 45 : 38;
      return { x: 100 + radius * Math.cos(angle), z: 60 + radius * Math.sin(angle) };
    });
    const comb = Array.from({ length: 40 }, (_entry, index) => [
      { x: 20 + index * 4, z: 20 }, { x: 22 + index * 4, z: 20 }, { x: 22 + index * 4, z: 80 }, { x: 24 + index * 4, z: 80 },
    ]).flat().concat([{ x: 180, z: 10 }, { x: 20, z: 10 }]).reverse();
    for (const part of [wavy, gear, comb]) {
      for (const used of [0, SHELL_POCKET_POINT_BUDGET]) {
        const [pocket] = shellPocketOutlines(runtime, [part], 0.3, room, used);
        const loop = (points: { x: number; z: number }[]) => new runtime.CrossSection([points.map((point): [number, number] => [point.x, point.z])], "NonZero");
        expect(loop(part).subtract(loop(pocket)).area()).toBeLessThan(0.05);
      }
    }
  });

  it("does not thin an outline for the part's holes, which make no pocket", async () => {
    const runtime = await getManifoldRuntime();
    const holes = Array.from({ length: 47 }, (_entry, index) => {
      const cx = 78 + (index % 8) * 6;
      const cz = 42 + Math.floor(index / 8) * 6;
      return Array.from({ length: 12 }, (_p, k) => ({ x: cx + 2 * Math.cos((-2 * Math.PI * k) / 12), z: cz + 2 * Math.sin((-2 * Math.PI * k) / 12) }));
    });
    const [alone] = shellPocketOutlines(runtime, [wavy], 0.3, room);
    const [holed] = shellPocketOutlines(runtime, [wavy, ...holes], 0.3, room);
    expect(holed.length).toBe(alone.length);
  });

  it("keeps the outer outline where growing closes a narrow slit (a split ring)", async () => {
    const runtime = await getManifoldRuntime();
    const arc = (radius: number, steps: number) => {
      const half = Math.asin(0.4 / radius);
      return Array.from({ length: steps + 1 }, (_entry, index) => {
        const angle = half + ((2 * Math.PI - 2 * half) * index) / steps;
        return { x: 100 + radius * Math.cos(angle), z: 60 + radius * Math.sin(angle) };
      });
    };
    const ring = [...arc(45, 16), ...arc(35, 600).reverse()];
    const [pocket] = shellPocketOutlines(runtime, [ring], 0.3, room, SHELL_POCKET_POINT_BUDGET);
    const loop = (points: { x: number; z: number }[]) => new runtime.CrossSection([points.map((point): [number, number] => [point.x, point.z])], "NonZero");
    expect(loop(ring).subtract(loop(pocket)).area()).toBeLessThan(0.05);
  });
});
