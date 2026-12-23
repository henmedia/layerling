import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { LANGUAGES } from "@/lib/languages";
import { expectEveryLanguage } from "./everyLanguage.fixtures";
// @ts-expect-error the MCP tool schema is a plain .mjs module
import { shapeSettingSchema } from "../../scripts/layerling-mcp-tools.mjs";

const root = resolve(__dirname, "../..");

function readMessage(language: string, key: string): string {
  const file = join(root, "apps", "web", "src", "lib", `messages.${language}.ts`);
  const text = readFileSync(file, "utf8");
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`"${escapedKey}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(text);
  if (!match) throw new Error(`Missing key ${key} in messages.${language}.ts`);
  return match[1];
}

// The 14 languages whose prop.baseRadius still used "Base" instead of "Bottom" after 7c8370d1d (#2916),
// plus zh-cn/zh-tw whose prop.coneTopRadiusHint still said 底面半径/底面半徑 instead of 底部半径/底部半徑.
const OLD_BASE_LABEL: Partial<Record<string, RegExp>> = {
  ar: /^نصف قطر القاعدة$/,
  cs: /^Poloměr základny$/,
  fr: /^Rayon de base$/,
  he: /^רדיוס בסיס$/,
  it: /^Raggio della base$/,
  ms: /^Jejari Tapak$/,
  pl: /^Promień podstawy$/,
  "pt-br": /^Raio da base$/,
  ro: /^Raza bazei$/,
  ru: /^Радиус основания$/,
  sl: /^Polmer osnove$/,
  sv: /^Basradie$/,
  th: /^รัศมีฐาน$/,
  tr: /^Taban yarıçapı$/,
};

// Substring of the language's prop.baseRadius label (case-insensitive) that prop.coneTopRadiusHint must quote/use.
const EXPECTED_HINT_TERM: Record<string, RegExp> = {
  ar: /نصف القطر السفلي/,
  cs: /spodní poloměr/i,
  da: /bundradius/i,
  de: /Radius unten/,
  en: /Bottom Radius/,
  es: /radio inferior/i,
  fi: /pohjasäteeksi/i,
  fr: /rayon inférieur/i,
  he: /רדיוס תחתון/,
  hu: /Alsó sugár/,
  it: /raggio inferiore/i,
  ja: /底面の半径/,
  ko: /하단 반지름/,
  ms: /Jejari Bawah/,
  nb: /bunnradius/i,
  nl: /Straal onder/,
  pl: /promień dolny/i,
  "pt-br": /Raio inferior/,
  "pt-pt": /Raio da base/,
  ro: /Raza inferioară/,
  ru: /Радиус низа/i,
  sl: /spodnji polmer/i,
  sv: /Bottenradie/,
  th: /รัศมีด้านล่าง/,
  tr: /Alt yarıçap/,
  uk: /Нижній радіус/,
  "zh-cn": /底部半径/,
  "zh-tw": /底部半徑/,
};

describe("audit gp26-10: cone Bottom Radius translations and MCP description (#2916)", () => {
  it("keeps the baseRadius MCP field name and describes it as the radius at the bottom", () => {
    expect(shapeSettingSchema.baseRadius).toBeDefined();
    expect(shapeSettingSchema.baseRadius.description).toBe("Cone only: radius at the bottom.");
  });

  it("uses Bottom Radius consistently in prop.baseRadius and prop.coneTopRadiusHint across all 27 languages", () => {
    expectEveryLanguage("EXPECTED_HINT_TERM", EXPECTED_HINT_TERM);
    for (const language of LANGUAGES) {
      const label = readMessage(language, "prop.baseRadius");
      const hint = readMessage(language, "prop.coneTopRadiusHint");
      const oldPattern = OLD_BASE_LABEL[language];
      if (oldPattern) {
        expect(label, `${language}: prop.baseRadius still says Base`).not.toMatch(oldPattern);
      }
      expect(hint, `${language}: prop.coneTopRadiusHint must name prop.baseRadius (${label})`).toMatch(EXPECTED_HINT_TERM[language]);
    }
  });
});
