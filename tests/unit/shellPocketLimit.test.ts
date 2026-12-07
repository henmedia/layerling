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
    const [fresh] = shellPocketOutlines(runtime, [wavy], 0.3, room);
    const [late] = shellPocketOutlines(runtime, [wavy], 0.3, room, SHELL_POCKET_POINT_BUDGET);
    expect(fresh.length).toBeGreaterThan(MIN_SHELL_POCKET_POINT_TARGET);
    expect(fresh.length).toBeLessThanOrEqual(400);
    expect(late.length).toBeLessThanOrEqual(MIN_SHELL_POCKET_POINT_TARGET);
  });
});
