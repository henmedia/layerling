import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error - plain JS MCP tool definitions
import { tools } from "../../scripts/layerling-mcp-tools.mjs";

const guideLangs = readdirSync("docs/guide")
  .filter((name) => name !== "images" && statSync(join("docs/guide", name)).isDirectory())
  .sort();

function energyChainCardLine(lang: string): string {
  const dir = join("docs/guide", lang);
  const file = readdirSync(dir).find((name) => name.startsWith("09-") && name.endsWith(".md"));
  if (!file) throw new Error(`Missing chapter 09 for ${lang}`);
  const line = readFileSync(join(dir, file), "utf8")
    .split(/\r?\n/)
    .find((entry) => entry.includes("{{ui:energyChain.size}}") && entry.includes("{{ui:energyChain.length}}"));
  if (!line) throw new Error(`Missing energyChain card line in ${lang}`);
  return line;
}

describe("Audit gp29-10: energy chain guide length unit (27 languages) and MCP support note", () => {
  it("does not say the energy chain length field only takes mm in any of the 27 languages", () => {
    for (const lang of guideLangs) {
      const line = energyChainCardLine(lang);
      const afterLength = line.indexOf("{{ui:energyChain.length}}");
      const beforeEnds = line.indexOf("{{ui:energyChain.ends}}", afterLength);
      expect(afterLength, lang).toBeGreaterThan(-1);
      expect(beforeEnds, lang).toBeGreaterThan(afterLength);
      const fieldClause = line.slice(afterLength + "{{ui:energyChain.length}}".length, beforeEnds);
      const firstSentence = fieldClause.split(/[.。！？]|(?<=\s)ด้านล่าง/)[0];
      expect(firstSentence, `${lang}: ${firstSentence}`).not.toMatch(/\bmm\b|มม\.|مليمتر|мм|밀리미터|millimetreinä|במ"מ/i);
    }
  });

  it("clarifies in layerling_create_energy_chain that links print without supports while end pieces or the last link need painted supports", () => {
    const tool = (tools as Array<{ name: string; description: string }>).find((entry) => entry.name === "layerling_create_energy_chain");
    expect(tool).toBeDefined();
    expect(tool!.description).not.toContain("in a spiral with no supports");
    expect(tool!.description).toMatch(/links print without supports/i);
    expect(tool!.description).toMatch(/painted supports|supports/i);
  });
});
