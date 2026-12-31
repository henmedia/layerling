import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LANGUAGES } from "@/lib/languages";

const ROOT = process.cwd();

function readMessage(language: string, key: string): string {
  const file = join(ROOT, "apps", "web", "src", "lib", `messages.${language}.ts`);
  const text = readFileSync(file, "utf8");
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`"${escapedKey}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(text);
  if (!match) throw new Error(`${language}: missing key ${key}`);
  return JSON.parse(`"${match[1]}"`) as string;
}

describe("Audit gp48-22: docs/guide/*/19-features.md lists panel scale, pipe coupler, bell end, lattice tower, linear rail and carriage", () => {
  it("lists all five missing shapes in every language's 19-features.md using its UI labels and without author names", () => {
    expect(LANGUAGES.length).toBe(28);
    const requiredKeys = [
      "shape.panelScale",
      "pipeFitting.type.coupler",
      "prop.bellEnd",
      "shape.latticeTower",
      "shape.linearRail",
      "shape.linearCarriage",
    ];
    for (const lang of LANGUAGES) {
      const content = readFileSync(join(ROOT, `docs/guide/${lang}/19-features.md`), "utf8");
      const lower = content.toLowerCase();
      for (const key of requiredKeys) {
        const label = readMessage(lang, key);
        const expected = lang === "en" && key === "shape.linearCarriage" ? "carriage" : label;
        expect(lower, `${lang}/19-features.md missing ${key} (${expected})`).toContain(expected.toLowerCase());
      }
      expect(content, `${lang}/19-features.md missing MGN9`).toContain("MGN9");
      expect(content, `${lang}/19-features.md missing MGN12`).toContain("MGN12");
      expect(content, `${lang}/19-features.md must not mention author handles`).not.toMatch(/@[a-z0-9_-]+/i);
    }
  });
});
