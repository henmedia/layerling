import { describe, expect, it } from "vitest";
import { GRIDFINITY_CLEARANCE, GRIDFINITY_FLOOR, GRIDFINITY_GRID, GRIDFINITY_HEIGHT_UNIT, GRIDFINITY_MAGNET_OFFSET, DEFAULT_GRIDFINITY_WALL_THICKNESS } from "@/lib/gridfinityGeometry";
import { LANGUAGES } from "@/lib/languages";
import { MESSAGES_DE } from "@/lib/messages.de";
import { STEPPER_MOTOR_ORDER, STEPPER_MOTORS } from "@/lib/stepperMotors";
import { readGuideUi, withPdfGuides } from "../../scripts/pdf-guides/load.mjs";

type Row = { text?: string; kind?: string; combos?: string[] }[];

describe("audit gp57-53: what the printable guides say", () => {
  it("names the systems its table lists, with the editor's own measures", () => {
    for (const language of LANGUAGES) {
      const { systemsTitle, systemsRows } = readGuideUi(language).hardware;
      expect(systemsTitle, language).toContain("NEMA-17");
      expect(systemsTitle, language).not.toContain("Skadis");
      const numbers = (text: string) => (text.replace(/,(?=\d)/g, ".").match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
      const [grid, magnets, motor] = systemsRows as [string, string, string][];
      expect(numbers(grid[1]), language).toEqual([GRIDFINITY_GRID, GRIDFINITY_GRID, 1, GRIDFINITY_HEIGHT_UNIT]);
      expect(numbers(grid[2]), language).toEqual([GRIDFINITY_CLEARANCE, DEFAULT_GRIDFINITY_WALL_THICKNESS, GRIDFINITY_FLOOR]);
      // The hole stands 13 mm from the middle of its cell, 8 mm from the edges.
      expect(numbers(magnets[1]), language).toEqual([6, 2, GRIDFINITY_MAGNET_OFFSET]);
      expect(magnets[1], language).not.toMatch(/corner|Ecke|coin|borde|angolo|hoek|canto|rog|roh|hjørne|hörn|kulma|sarok|colț|roba|köşe|угла|кута|الزاوية|מפינה|角|모서리|มุม|bucu/);
      for (const type of STEPPER_MOTOR_ORDER) expect(numbers(motor[2]), language).toContain(STEPPER_MOTORS[type].length);
    }
  });

  it("calls the teardrop hole what the German editor calls it", () => {
    const text = JSON.stringify(readGuideUi("de"));
    expect(text).toContain(MESSAGES_DE["shape.teardrop"]);
    expect(text).not.toMatch(/Tropfenl[oö]ch/);
  });

  it("speaks to Slovenian readers as the editor does, with ti", () => {
    expect(JSON.stringify(readGuideUi("sl"))).not.toMatch(/\bvaš|\b(?:Shranite|natisnite|razdelite)\b/);
  });

  it("promises the pages the guides have: laid out in Edge, the same in all 28 languages", () => {
    const pages = { cheatsheet: 2, "3dprint": 1, sketch: 2, quickstart: 1, hardware: 2 };
    for (const [id, count] of Object.entries(pages)) {
      const meta = readGuideUi("en").hub.cards[id].meta as string;
      expect(meta, id).toMatch(new RegExp(`^${count} pages? ·`));
      const same = Object.keys(pages).filter((other) => pages[other as keyof typeof pages] === count);
      for (const language of LANGUAGES) {
        const first = (key: string) => (readGuideUi(language).hub.cards[key].meta as string).split(" · ")[0];
        expect(first(id), `${language} ${id}`).toBe(first(same[0]));
      }
    }
  });

  it("lists the sketch's own keys and D, and keeps measures in order from right to left", async () => {
    await withPdfGuides(async (collectGuide) => {
      const combos = (rows: Row[]) => rows.map((row) => row[0].combos?.join(" "));
      const sketch = await collectGuide("sketch", "en");
      const keys = combos(sketch.blocks.at(-1).rows);
      expect(keys).toContain("1 2 3 4 5");
      expect(keys).toContain("6 7 8");

      const sheet = await collectGuide("cheatsheet", "en");
      const all = sheet.blocks[0].groups.flatMap((group: { rows: { combos: string[] }[] }) => group.rows.map((row) => row.combos.join(" ")));
      expect(all).toContain("6 7 8");
      expect(all).toContain("D");

      const english = await collectGuide("hardware", "en");
      expect(english.blocks[2].rows[0][2].text).toBe("Clearance 0.4 mm");
      const arabic = await collectGuide("hardware", "ar");
      for (const block of arabic.blocks) {
        for (const cell of (block.rows as Row[]).flat()) {
          if (/[\u0590-\u08ff]/.test(cell.text ?? "")) expect(cell.kind, cell.text).not.toBe("ltr");
        }
      }
    }, { requireGuide: false });
  }, 240_000);
});
