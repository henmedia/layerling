import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { shellPocketOutlines } from "@/lib/shellWalls";

const panel = readFileSync(join(process.cwd(), "apps/web/src/components/workplane/ShellPanel.tsx"), "utf8");
const editor = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("Antigravity round 39, points 21 and 22.2", () => {
  it("stores no pocket outline with a point twice in a row", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    // A fine wiggly outline: rounded to 0.01 mm, neighbours may fall together.
    const fine = Array.from({ length: 3000 }, (_entry, index) => {
      const angle = (2 * Math.PI * index) / 3000;
      const radius = 30 + 0.004 * Math.sin(300 * angle);
      return { x: 60 + radius * Math.cos(angle), z: 50 + radius * Math.sin(angle) };
    });
    for (const outline of shellPocketOutlines(runtime, [fine], 0, { width: 120, depth: 100 })) {
      outline.forEach((point, index) => {
        const next = outline[(index + 1) % outline.length];
        expect(point.x === next.x && point.z === next.z).toBe(false);
      });
    }
  });

  it("keeps the shaped pockets when the dividers are switched off", () => {
    expect(panel).toContain("...(dividers.pockets?.length ? { pockets: dividers.pockets, ...(dividers.pocketFill ? { pocketFill: dividers.pocketFill } : {}) } : {}),");
  });

  it("refuses an open wall with a stacking foot or a loose insert over MCP, as the panel does", () => {
    expect(editor).toContain('if (openWall && stack > 0) throw new Error("openWall cannot be combined with stack");');
    expect(editor).toContain('if (openWall && dividers?.insert) throw new Error("openWall cannot be combined with dividerInsert");');
  });
});
