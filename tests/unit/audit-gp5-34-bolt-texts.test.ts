import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { MESSAGES_EN } from "@/lib/messages.en";

const ROOT = resolve(__dirname, "../..");

describe("audit gp5-34: barrel bolt and lid error texts match lidTool.ts", () => {
  it("describes the barrel bolt as horizontal (slide sideways into keeper, tip forward into notch)", () => {
    const hint = MESSAGES_EN["lid.boltHint"];
    const plural = MESSAGES_EN["status.lidBolts"];
    const one = MESSAGES_EN["status.lidBoltsOne"];

    for (const text of [hint, plural, one]) {
      expect(text.toLowerCase()).toMatch(/slide (it )?sideways/);
      expect(text.toLowerCase()).toContain("tip the knob forward");
      expect(text.toLowerCase()).toContain("notch");
      expect(text.toLowerCase()).not.toMatch(/push (it )?up|socket|ledge|drops|lid's nose/);
    }
    expect(hint.toLowerCase()).toContain("keeper");
    expect(plural).toContain("{count}");
    expect(plural).toContain("{travel}");
    expect(one).toContain("{travel}");
  });

  it("matches lidTool.ts barrel bolt movement and boltTravel in MCP tool schema", () => {
    const mcp = readFileSync(resolve(ROOT, "scripts/layerling-mcp-tools.mjs"), "utf8");
    expect(mcp).toContain("horizontal barrel bolt printed in place in a tube along the body's wall");
    expect(mcp).toContain("boltTravel + 2 mm");
    expect(mcp).toContain("latchStyle bolt: how far the bolt reaches into the lid's keeper");
    expect(mcp).toContain("latchStyle slider or bolt:");
    expect(mcp).not.toContain("pushed up by boltTravel");
    expect(mcp).not.toContain("how far it is pushed up into the lid's socket");
    expect(mcp).not.toContain("left of each tube at the knob's height when open");
  });

  it("keeps lid error messages aligned with lidTool.ts rules", () => {
    expect(MESSAGES_EN["lid.error.cornerScrewsHinge"].toLowerCase()).toContain("two corners");
    expect(MESSAGES_EN["lid.error.sliderStackTop"].toLowerCase()).toContain("only clips");
    expect(MESSAGES_EN["lid.error.latchBodyLow"]).toContain("{height}");
    expect(MESSAGES_EN["lid.error.latchBodyLow"].toLowerCase()).not.toContain("clip");
    expect(MESSAGES_EN["lid.error.stackTopExtras"].toLowerCase()).toContain("corner screws");
  });
});
