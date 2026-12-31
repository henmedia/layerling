import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = resolve(__dirname, "../..");
const COPIES = [
  resolve(ROOT, ".agents/skills/layerling-mcp-skill/SKILL.md"),
  resolve(ROOT, ".claude/skills/layerling-mcp-skill/SKILL.md"),
  resolve(ROOT, "docs/skills/layerling-mcp-skill/SKILL.md"),
];

describe("Audit gp48-41: MCP SKILL.md copies stay identical, under 26,000 chars and cover new features", () => {
  it("keeps all three copies byte-identical and below 26,000 characters", () => {
    const texts = COPIES.map((p) => readFileSync(p, "utf8"));
    expect(texts[0]).toBe(texts[1]);
    expect(texts[1]).toBe(texts[2]);
    expect(texts[0].length).toBeLessThan(26_000);
  });

  it("mentions panelScale, bellEnd, eggOpenWall, pipe_test_rings, hingeDots and brickWall", () => {
    const text = readFileSync(COPIES[0], "utf8");
    for (const token of ["panelScale", "bellEnd", "eggOpenWall", "pipe_test_rings", "hingeDots", "brickWall"]) {
      expect(text, `missing ${token}`).toContain(token);
    }
  });
});
