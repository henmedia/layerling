import { describe, expect, it } from "vitest";
import {
  MAX_PICKER_BASE_LENGTH,
  projectExportFileName,
  projectNameWithSuffix,
  shortenPickerFileName,
} from "@/lib/exportNames";

const RESERVED = /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i;
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

const baseOf = (fileName: string) => {
  const dot = fileName.lastIndexOf(".");
  return dot > 0 ? fileName.slice(0, dot) : fileName;
};

describe("Audit gp29-06: shortenPickerFileName and projectNameWithSuffix edge cases", () => {
  it("keeps plate numbers in shortenPickerFileName when a Windows-reserved name is 64+ characters", () => {
    for (const prefix of ["CON", "prn", "Aux", "NUL", "COM1", "LPT9"]) {
      for (const fill of [50, 60]) {
        const stem = `${prefix}.${"a".repeat(fill)}`;
        const p1 = shortenPickerFileName(`${stem} - Plate 1.3mf`);
        const p2 = shortenPickerFileName(`${stem} - Plate 2.3mf`);
        expect(baseOf(p1).length, `${prefix}/${fill} p1 len`).toBeLessThanOrEqual(MAX_PICKER_BASE_LENGTH);
        expect(baseOf(p2).length, `${prefix}/${fill} p2 len`).toBeLessThanOrEqual(MAX_PICKER_BASE_LENGTH);
        expect(RESERVED.test(baseOf(p1)), `${prefix}/${fill} p1 reserved`).toBe(false);
        expect(RESERVED.test(baseOf(p2)), `${prefix}/${fill} p2 reserved`).toBe(false);
        expect(p1.endsWith(" - Plate 1.3mf"), `${prefix}/${fill} p1=${p1}`).toBe(true);
        expect(p2.endsWith(" - Plate 2.3mf"), `${prefix}/${fill} p2=${p2}`).toBe(true);
        expect(p1).not.toBe(p2);
      }
    }
    // Surrogate boundary near head cutoff on a long Windows-reserved name.
    const emoji = shortenPickerFileName(`CON.${"a".repeat(41)}🚀${"b".repeat(25)} - Plate 2.stl`);
    expect(baseOf(emoji).length).toBeLessThanOrEqual(MAX_PICKER_BASE_LENGTH);
    expect(LONE_SURROGATE.test(emoji)).toBe(false);
    expect(emoji.endsWith(" - Plate 2.stl")).toBe(true);
  });

  it("never exceeds 120 characters in projectNameWithSuffix when the project name is empty or the suffix is very long", () => {
    const longPlateSuffix1 = ` - Plate 1: ${"x".repeat(98)}1`;
    const longPlateSuffix2 = ` - Plate 2: ${"x".repeat(98)}2`;
    for (const emptyProject of ["", "   ", "...", `${".".repeat(20)}abc`]) {
      const n1 = projectNameWithSuffix(emptyProject, longPlateSuffix1);
      const n2 = projectNameWithSuffix(emptyProject, longPlateSuffix2);
      expect(n1.length, `empty="${emptyProject}" n1 len=${n1.length}`).toBeLessThanOrEqual(120);
      expect(n2.length, `empty="${emptyProject}" n2 len=${n2.length}`).toBeLessThanOrEqual(120);
      expect(projectExportFileName(n1, "stl")).toBe(`${n1}.stl`);
      expect(projectExportFileName(n2, "stl")).toBe(`${n2}.stl`);
      expect(n1).not.toBe(n2);
    }

    // Suffix itself >= 120 chars: still bounded to 120 and distinguishes plates whether difference is at start or end.
    const startDiff1 = projectNameWithSuffix("Box", ` - Plate 1: ${"a".repeat(120)}`);
    const startDiff2 = projectNameWithSuffix("Box", ` - Plate 2: ${"a".repeat(120)}`);
    expect(startDiff1.length).toBeLessThanOrEqual(120);
    expect(startDiff2.length).toBeLessThanOrEqual(120);
    expect(startDiff1).not.toBe(startDiff2);

    const endDiff1 = projectNameWithSuffix("Box", ` ${"a".repeat(115)} - Plate 1`);
    const endDiff2 = projectNameWithSuffix("Box", ` ${"a".repeat(115)} - Plate 2`);
    expect(endDiff1.length).toBeLessThanOrEqual(120);
    expect(endDiff2.length).toBeLessThanOrEqual(120);
    expect(endDiff1.endsWith(" - Plate 1")).toBe(true);
    expect(endDiff2.endsWith(" - Plate 2")).toBe(true);
    expect(endDiff1).not.toBe(endDiff2);
  });

  it("never produces a Windows-reserved name when projectNameWithSuffix truncates the base before a dot suffix", () => {
    const cases: Array<[string, string]> = [
      ["CONCERT", `.part${"a".repeat(111)}1`], // room = 3 -> "CON" + ".part..."
      ["COM10", `.v${"a".repeat(113)}2`], // room = 4 -> "COM1" + ".v..."
      ["CON   extra", `.v${"a".repeat(113)}2`], // room = 4 -> "CON " trimmed -> "CON" + ".v..."
      ["CON", "   "], // whitespace-only suffix must not leave trailing space or bypass reserved check
    ];
    for (const [project, suffix] of cases) {
      const name = projectNameWithSuffix(project, suffix);
      expect(name.length, `${project} len`).toBeLessThanOrEqual(120);
      expect(RESERVED.test(name), `${project} -> "${name}"`).toBe(false);
      expect(/[. ]$/.test(name), `${project} trailing -> "${name}"`).toBe(false);
      expect(projectExportFileName(name, "stl")).toBe(`${name}.stl`);
    }

    // Empty project name with reserved suffix keeps the "layerling design" fallback rather than "_CON".
    expect(projectNameWithSuffix("", "CON")).toBe("layerling designCON");
    // Whitespace-only suffix leaves no stray trailing space.
    expect(projectNameWithSuffix("Box", "   ")).toBe("Box");
  });
});
