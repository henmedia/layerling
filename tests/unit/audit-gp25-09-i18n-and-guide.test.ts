import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "..", "..");
const messagesDir = path.join(root, "apps", "web", "src", "lib");
const guideDir = path.join(root, "docs", "guide");

const KEYS = [
  "inspector.surfaceSaveDefaultHint",
  "inspector.surfaceResetDefaultHint",
  "inspector.surfaceDefaultSaved",
  "inspector.surfaceDefaultNotKept",
  "inspector.surfaceDefaultReset",
] as const;

function readMessageValue(source: string, key: string): string | null {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`"${escaped}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(source);
  return match ? match[1] : null;
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{[a-zA-Z0-9_]+\}/g)].map((m) => m[0]).sort();
}

describe("audit gp25-09: default surface texture translations and guide in 27 languages", () => {
  const messageFiles = readdirSync(messagesDir)
    .filter((name) => /^messages\.[a-z-]+\.ts$/.test(name))
    .sort();
  const guideLangs = readdirSync(guideDir)
    .filter((name) => name !== "images" && statSync(path.join(guideDir, name)).isDirectory())
    .sort();

  it("defines all five default-texture message keys in all 27 languages with matching placeholders", () => {
    expect(messageFiles).toHaveLength(27);
    const enSource = readFileSync(path.join(messagesDir, "messages.en.ts"), "utf8");
    const enValues = Object.fromEntries(KEYS.map((key) => [key, readMessageValue(enSource, key)]));

    for (const file of messageFiles) {
      const source = readFileSync(path.join(messagesDir, file), "utf8");
      for (const key of KEYS) {
        const value = readMessageValue(source, key);
        expect(value, `${file}: missing ${key}`).toBeTruthy();
        expect(placeholders(value!), `${file}: placeholder mismatch for ${key}`).toEqual(placeholders(enValues[key]!));
        if (file !== "messages.en.ts") {
          expect(value, `${file}: untranslated ${key}`).not.toBe(enValues[key]);
        }
      }
    }
  });

  it("uses idiomatic French ('texture par défaut', not 'votre défaut') and no duplicate 'și și' in Romanian", () => {
    const fr = readFileSync(path.join(messagesDir, "messages.fr.ts"), "utf8");
    const frSaved = readMessageValue(fr, "inspector.surfaceDefaultSaved")!;
    const frNotKept = readMessageValue(fr, "inspector.surfaceDefaultNotKept")!;
    expect(frSaved).not.toContain("votre défaut");
    expect(frNotKept).not.toContain("votre défaut");
    expect(frSaved).toContain("texture par défaut");
    expect(frNotKept).toContain("texture par défaut");

    const ro = readFileSync(path.join(messagesDir, "messages.ro.ts"), "utf8");
    const roHint = readMessageValue(ro, "inspector.surfaceSaveDefaultHint")!;
    expect(roHint).not.toMatch(/\bși\s+și\b/);
  });

  it("documents default texture in chapter 03 in all 27 languages and uses exact Korean particles for static button labels", () => {
    expect(guideLangs).toHaveLength(27);
    for (const lang of guideLangs) {
      const files = readdirSync(path.join(guideDir, lang)).filter((name) => name.startsWith("03-") && name.endsWith(".md"));
      expect(files, `${lang}: chapter 03`).toHaveLength(1);
      const body = readFileSync(path.join(guideDir, lang, files[0]), "utf8");
      const lines = body.split(/\r?\n/);
      const defaultParagraph = lines.find((line) => line.includes("1:87") && line.includes("{{ui:inspector.saveDefaults}}"));
      expect(defaultParagraph, `${lang}/${files[0]}: missing default texture paragraph`).toBeTruthy();
      expect(defaultParagraph).toContain("{{ui:inspector.resetDefaults}}");
    }

    const koGuide = readFileSync(path.join(guideDir, "ko", "03-shapes.md"), "utf8");
    const koParagraph = koGuide.split(/\r?\n/).find((line) => line.includes("1:87"))!;
    // "기본값으로 저장" ends in final consonant ㅇ -> 을; "기본값 초기화" ends in vowel ㅘ -> 로.
    expect(koParagraph).toContain("{{ui:inspector.saveDefaults}}을 ");
    expect(koParagraph).not.toContain("{{ui:inspector.saveDefaults}}을(를)");
    expect(koParagraph).toContain("{{ui:inspector.resetDefaults}}로 ");
    expect(koParagraph).not.toContain("{{ui:inspector.resetDefaults}}(으)로");
  });
});
