import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { exportNameWithAddition, plateExportName, plateNameEndings, projectExportFileName, shortenPickerFileName } from "@/lib/exportNames";
import { LANGUAGES, setLanguage, t } from "@/lib/i18n";

const long = (length: number) => "Garden bench with a very long name and everything it is made of, ".repeat(4).slice(0, length);

describe("Audit gp33-54: a long design name leaves the addition of its files whole", () => {
  afterEach(() => setLanguage("en"));

  it("keeps the drawing's word, and the plate in front of it", () => {
    for (const length of [104, 107, 111, 112, 113, 118, 119, 120, 160]) {
      const name = projectExportFileName(exportNameWithAddition(long(length), " drawing", []), "pdf");
      expect(name, `${length}`).toMatch(/ drawing\.pdf$/);
      expect(name.length).toBeLessThanOrEqual(124);
      const plates = ["Plate 1", "Plate 2", "Plate 12"].map((label) => {
        const title = plateExportName(long(length), label, "");
        const file = projectExportFileName(exportNameWithAddition(title, " drawing", [" - Plate 1", " - Plate 2", " - Plate 12"]), "pdf");
        expect(file, `${length}`).toMatch(new RegExp(` - ${label} drawing\\.pdf$`));
        expect(shortenPickerFileName(file)).toContain(`${label} drawing.pdf`);
        return file;
      });
      expect(new Set(plates).size).toBe(3);
      // A plate with a name of its own gives the drawing that name, as the export window suggests it.
      const named = ["Lid", "Box"].map((own, index) => projectExportFileName(exportNameWithAddition(plateExportName(long(length), `Plate ${index + 1}: ${own}`, own), " drawing", [` - Plate ${index + 1}: ${own}`]), "pdf"));
      expect(named).toEqual(["Lid drawing.pdf", "Box drawing.pdf"]);
    }
  });

  it("keeps only the ending the plate's file really got: a name of its own may end like another plate", () => {
    const design = `${"A".repeat(105)} X`;
    const plates: Array<[string, string]> = [["Plate 1: Lid", `${"A".repeat(105)} Y - Plate 2`], ["Plate 2", ""]];
    const files = plates.map(([label, own]) => projectExportFileName(exportNameWithAddition(plateExportName(design, label, own), " drawing", plateNameEndings(label, own)), "pdf"));
    expect(new Set(files).size).toBe(2);
    expect(files[1]).toMatch(/ - Plate 2 drawing\.pdf$/);
    expect(plateNameEndings("Plate 2", "  ")).toEqual([" - Plate 2"]);
    expect(plateNameEndings("Plate 2: Lid", "Lid")).toEqual([]);
  });

  it("keeps the axis and the measure of a section and the word of a bug report in every language", async () => {
    for (const language of LANGUAGES) {
      await setLanguage(language);
      const section = (axis: string, offset: string) => projectExportFileName(exportNameWithAddition(long(130), ` ${t("camera.sectionFileSuffix")} ${axis} ${offset} mm`), "svg");
      expect(section("X", "10"), language).toMatch(/ X 10 mm\.svg$/);
      expect(new Set([section("X", "10"), section("Y", "10"), section("X", "20.5")]).size, language).toBe(3);
      expect(projectExportFileName(exportNameWithAddition(long(130), `-${t("bugReport.fileSuffix")}`), "zip").endsWith(`-${t("bugReport.fileSuffix")}.zip`), language).toBe(true);
    }
  }, 30_000);

  it("changes no name that has the room", () => {
    const names = ["", "  ", "Lid", "Lid.", "Lid v1. ", "CON", "con.", "A/B: C?", "Halter für Rohr", "鍵 リング", "😀😀", "a  b", ...Array.from({ length: 24 }, (_, index) => long(80 + index))];
    let compared = 0;
    for (const name of names) {
      for (const addition of [" drawing", " section X -10.5 mm", "-bug-report", " Schnitt Y 0 mm"]) {
        const plain = `${name}${addition}`;
        if (plain.length + 1 > 120) continue;
        compared += 1;
        expect(projectExportFileName(exportNameWithAddition(name, addition, [" - Plate 1"]), "svg")).toBe(projectExportFileName(plain, "svg"));
      }
    }
    expect(compared).toBeGreaterThan(120);
  });

  it("is what the drawing, the section and the bug report use, and a plate asked for over MCP is named in all six formats", () => {
    const editor = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editor).toContain('exportNameWithAddition(title, " drawing", plateEndings)');
    // The ending is that of the plate exportSource took: none for a selection or in the history view, whatever was chosen before.
    const source = editor.slice(editor.indexOf("const exportSource = useCallback("), editor.indexOf("const exportSource = useCallback(") + 1600);
    expect(source.match(/\bplate \}/g)).toHaveLength(1);
    expect(source).toMatch(/if \(!hasSelection && typeof plate === "number" && buildPlates\.count > 1\) return \{ [^\n]*, selection: false, plate \};/);
    expect(source).toContain("if (view) return { shapes: view.shapes, selection: false };");
    expect(editor.includes('const plateEndings = source.plate === undefined ? [] : plateNameEndings(plateDisplayLabel(workspaceSettingsRef.current, source.plate), plateName(workspaceSettingsRef.current, source.plate));')).toBe(true);
    expect(editor).toContain('exportNameWithAddition(projectInfoRef.current.projectName, ` ${t("camera.sectionFileSuffix")}');
    expect(editor).toContain('exportNameWithAddition(projectName, `-${t("bugReport.fileSuffix")}`)');
    const from = editor.indexOf('if (command.action === "export_mesh") {');
    const until = editor.indexOf("if (command.action ===", from + 10);
    const command = editor.slice(from, until);
    expect(command).toContain('typeof params.plate === "number" && platesNow > 1 ? params.plate - 1 : null');
    expect(command.match(/fileName: projectExportFileName\(fileBase, /g)).toHaveLength(4);
    expect(command).not.toContain("projectExportFileName(liveProjectName");
  });
});
