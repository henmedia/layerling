import { readFileSync } from "node:fs";
import { join } from "node:path";
import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_HOLE_PATTERN, holePatternCenters, normalizeHolePattern, type FaceOutline } from "@/lib/holePattern";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { LANGUAGES } from "@/lib/languages";
// @ts-expect-error plain JS MCP bridge module
import { tools } from "../../scripts/layerling-mcp-tools.mjs";

const ROOT = process.cwd();

function readMessage(language: string, key: string): string {
  const file = join(ROOT, "apps", "web", "src", "lib", `messages.${language}.ts`);
  const text = readFileSync(file, "utf8");
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`"${escapedKey}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(text);
  if (!match) throw new Error(`${language}: missing key ${key}`);
  return JSON.parse(`"${match[1]}"`) as string;
}

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

describe("Audit gp48-22: holePattern.perimeterSkipped wording across 28 languages, guide, and AI bridge", () => {
  it("names both inner edge and another hole in all 28 languages and keeps {placed} and {count}", () => {
    expect(LANGUAGES.length).toBe(28);
    const en = readMessage("en", "holePattern.perimeterSkipped");
    expect(en).toContain("{placed}");
    expect(en).toContain("{count}");
    expect(en.toLowerCase()).toContain("inner edge");
    expect(en.toLowerCase()).toContain("another hole");
    expect(en.toLowerCase()).not.toContain("smaller margin");

    const de = readMessage("de", "holePattern.perimeterSkipped");
    expect(de).toContain("inneren Kante");
    expect(de).toContain("anderen Loch");
    expect(de).not.toContain("kleinerer Rand");

    for (const lang of LANGUAGES) {
      const text = readMessage(lang, "holePattern.perimeterSkipped");
      expect(text, `${lang}: missing {placed}`).toContain("{placed}");
      expect(text, `${lang}: missing {count}`).toContain("{count}");
      if (lang !== "en") {
        expect(text, `${lang}: untranslated English`).not.toBe(en);
      }
    }
  });

  it("matches the acute triangle 40x110 case with no inner edge (skipped because of another hole)", () => {
    // Acute isosceles triangle 40 x 110 with no inner edge, round 6 mm, margin 5, spacing 15, holes on corners.
    const face: FaceOutline = {
      loops: [[{ u: -20, v: 0 }, { u: 20, v: 0 }, { u: 0, v: 110 }]],
    };
    const plan = holePatternCenters(face, normalizeHolePattern({
      ...DEFAULT_HOLE_PATTERN,
      arrangement: "perimeter",
      form: "round",
      size: 6,
      spacing: 15,
      margin: 5,
      perimeterCorners: true,
    }));
    expect(plan.ring?.skipped).toBeGreaterThanOrEqual(1);
    const msg = readMessage("en", "holePattern.perimeterSkipped")
      .replace("{placed}", String(plan.centers.length))
      .replace("{count}", String(plan.ring!.skipped));
    expect(msg).toContain("another hole");
    expect(msg).not.toContain("smaller margin");
  });

  it("updates the user guide in all 28 languages and layerling_perforate_face in the AI bridge", () => {
    const enGuide = readFileSync(join(ROOT, "docs/guide/en/04-select-and-arrange.md"), "utf8");
    expect(enGuide).toContain("another hole across a narrow section");
    const deGuide = readFileSync(join(ROOT, "docs/guide/de/04-select-and-arrange.md"), "utf8");
    expect(deGuide).toContain("einem anderen Loch an einer engen Stelle");

    for (const lang of LANGUAGES) {
      const content = readFileSync(join(ROOT, `docs/guide/${lang}/04-select-and-arrange.md`), "utf8");
      const line = content.split(/\r?\n/).find((l) => l.includes("{{ui:holePattern.arrangement.perimeter}}"));
      expect(line, `${lang}: missing perimeter guide bullet`).toBeDefined();
    }

    const perfTool = (tools as Array<{ name: string; description: string }>).find((t) => t.name === "layerling_perforate_face");
    expect(perfTool?.description).toContain("inner edges");
    expect(perfTool?.description).toContain("another hole");
  });
});
