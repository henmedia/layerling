import { describe, expect, it } from "vitest";
import { isUntitledName, MAX_PICKER_BASE_LENGTH, plateExportName, projectExportFileName, exportNameAsksForNewFile, shortenPickerFileName, suggestedExportName } from "@/lib/exportNames";

describe("project export filenames", () => {
  it("uses the project name for each supported export format", () => {
    expect(projectExportFileName("Gearbox Prototype", "stl")).toBe("Gearbox Prototype.stl");
    expect(projectExportFileName("Gearbox Prototype", "obj")).toBe("Gearbox Prototype.obj");
    expect(projectExportFileName("Gearbox Prototype", "step")).toBe("Gearbox Prototype.step");
    expect(projectExportFileName("Gearbox Prototype", "svg")).toBe("Gearbox Prototype.svg");
    expect(projectExportFileName("Gearbox Prototype", "lyl")).toBe("Gearbox Prototype.lyl");
  });

  it("removes filesystem-reserved characters without discarding the project name", () => {
    expect(projectExportFileName('  enclosure: v2 / final?  ', "stl")).toBe("enclosure- v2 - final-.stl");
  });

  it("falls back to a useful name when the project name cannot be used", () => {
    expect(projectExportFileName("...", "obj")).toBe("layerling design.obj");
  });
});

describe("a name typed for an STL that is linked to a file already", () => {
  const project = "Gearbox";

  it("never asks while there is no linked file", () => {
    expect(exportNameAsksForNewFile("Liner", project, null)).toBe(false);
    expect(exportNameAsksForNewFile("Liner", project, undefined)).toBe(false);
  });

  it("keeps writing into the link while the window shows the name it started with", () => {
    expect(exportNameAsksForNewFile("Gearbox", project, "model.stl")).toBe(false);
    expect(exportNameAsksForNewFile("  Gearbox ", project, "model.stl")).toBe(false);
  });

  it("asks for a new file when another name is typed", () => {
    // The model and then its liner, one after the other: the second must not land in the file of the first.
    expect(exportNameAsksForNewFile("Liner", project, "Model.stl")).toBe(true);
  });

  it("keeps writing into the link when the name typed is the linked file's own, with or without .stl", () => {
    expect(exportNameAsksForNewFile("model", project, "Model.stl")).toBe(false);
    expect(exportNameAsksForNewFile("Model.STL", project, "Model.stl")).toBe(false);
  });

  it("does the same for a 3MF, with its own ending", () => {
    expect(exportNameAsksForNewFile("Model.3MF", project, "Model.3mf", "3mf")).toBe(false);
    expect(exportNameAsksForNewFile("Gearbox", project, "Model.3mf", "3mf")).toBe(false);
    expect(exportNameAsksForNewFile("Liner", project, "Model.3mf", "3mf")).toBe(true);
    // A typed ".stl" is part of the name of a 3MF.
    expect(exportNameAsksForNewFile("Model.stl", project, "Model.3mf", "3mf")).toBe(true);
  });

  it("treats a linked file shortened for the save picker as the same as the long name (#2345)", () => {
    const longProject = "Modular Gridfinity Drawer Organizer With Labels And Dividers For Workshop";
    const longPlate1 = `${longProject} - Plate 1`;
    const longPlate2 = `${longProject} - Plate 2`;
    const shortProjectStl = shortenPickerFileName(projectExportFileName(longProject, "stl"));
    const shortPlate1Stl = shortenPickerFileName(projectExportFileName(longPlate1, "stl"));
    const shortPlate1ThreeMf = shortenPickerFileName(projectExportFileName(longPlate1, "3mf"));

    // Long project name saved under its shortened picker suggestion.
    expect(exportNameAsksForNewFile(longProject, longProject, shortProjectStl, "stl")).toBe(false);
    expect(exportNameAsksForNewFile("Liner", longProject, shortProjectStl, "stl")).toBe(true);

    // Long plate or body name (different from project name) saved under its shortened picker suggestion.
    expect(exportNameAsksForNewFile(longPlate1, project, shortPlate1Stl, "stl")).toBe(false);
    expect(exportNameAsksForNewFile(`${longPlate1}.STL`, project, shortPlate1Stl, "stl")).toBe(false);
    expect(exportNameAsksForNewFile(longPlate1, project, shortPlate1ThreeMf, "3mf")).toBe(false);

    // Another long name with a different tail still asks for a new file.
    expect(exportNameAsksForNewFile(longPlate2, project, shortPlate1Stl, "stl")).toBe(true);
  });
});

describe("shortening long names for the save picker (#2345)", () => {
  const baseOf = (fileName: string) => fileName.slice(0, fileName.lastIndexOf("."));

  it("leaves names up to 64 base characters unchanged", () => {
    const exact64 = `${"a".repeat(64)}.stl`;
    expect(shortenPickerFileName("Gearbox.stl")).toBe("Gearbox.stl");
    expect(shortenPickerFileName(exact64)).toBe(exact64);
  });

  it("shortens longer base names to at most 64 characters while keeping the start, tail and ending", () => {
    const longV1 = "Modular Gridfinity Drawer Organizer With Labels And Dividers For Workshop v1.stl";
    const longV2 = "Modular Gridfinity Drawer Organizer With Labels And Dividers For Workshop v2.stl";
    const shortV1 = shortenPickerFileName(longV1);
    const shortV2 = shortenPickerFileName(longV2);

    expect(shortV1.endsWith(".stl")).toBe(true);
    expect(baseOf(shortV1).length).toBeLessThanOrEqual(MAX_PICKER_BASE_LENGTH);
    expect(baseOf(shortV2).length).toBeLessThanOrEqual(MAX_PICKER_BASE_LENGTH);
    expect(shortV1.startsWith("Modular Gridfinity")).toBe(true);
    expect(baseOf(shortV1).endsWith("Workshop v1")).toBe(true);
    expect(baseOf(shortV2).endsWith("Workshop v2")).toBe(true);
    expect(shortV1).not.toBe(shortV2);
  });

  it("keeps plate suffixes apart on long names", () => {
    const base = "Very Long Multi Plate Printable Enclosure Assembly With Cable Channels";
    const p1 = shortenPickerFileName(projectExportFileName(`${base} - Plate 1`, "3mf"));
    const p2 = shortenPickerFileName(projectExportFileName(`${base} - Plate 2`, "3mf"));
    expect(baseOf(p1).length).toBeLessThanOrEqual(MAX_PICKER_BASE_LENGTH);
    expect(baseOf(p2).length).toBeLessThanOrEqual(MAX_PICKER_BASE_LENGTH);
    expect(p1.endsWith("Plate 1.3mf")).toBe(true);
    expect(p2.endsWith("Plate 2.3mf")).toBe(true);
    expect(p1).not.toBe(p2);
  });

  it("never splits surrogate pairs and leaves no trailing dot or space", () => {
    const hasLoneSurrogate = (text: string) => /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(text);
    const emojiHeavy = `${"a".repeat(46)}😀${"b".repeat(15)}🚀${"c".repeat(15)}.lyl`;
    const allEmoji = `${"😀".repeat(40)}.stl`;
    const trailingDots = `${"x".repeat(70)} . . . .stl`;

    for (const input of [emojiHeavy, allEmoji, trailingDots]) {
      const shortened = shortenPickerFileName(input);
      const base = baseOf(shortened);
      expect(base.length).toBeLessThanOrEqual(MAX_PICKER_BASE_LENGTH);
      expect(hasLoneSurrogate(shortened)).toBe(false);
      expect(/[. ]$/.test(base)).toBe(false);
    }
  });
});

describe("the name suggested for one build plate (Discussion #1860)", () => {
  it("is the plate's own name", () => {
    expect(plateExportName("Base plate templates", "Plate 1: Main Plate 5x5", "Main Plate 5x5")).toBe("Main Plate 5x5");
    expect(plateExportName("Base plate templates", "Plate 2: Padding Part", "  Padding Part ")).toBe("Padding Part");
  });

  it("is the design's name with the plate behind it for a plate without a name, so two plates do not share a file name", () => {
    expect(plateExportName("Base plate templates", "Plate 2", "")).toBe("Base plate templates - Plate 2");
    expect(plateExportName("  ", "Plate 2", "")).toBe("Plate 2");
  });

  it("goes before the design's name and before the one body's own name in the export window", () => {
    expect(suggestedExportName("Gearbox", null, null)).toBe("Gearbox");
    expect(suggestedExportName("Gearbox", "Lid", null)).toBe("Lid");
    expect(suggestedExportName("Gearbox", null, { label: "Plate 1: Main Plate 5x5", name: "Main Plate 5x5" })).toBe("Main Plate 5x5");
    expect(suggestedExportName("Gearbox", "Lid", { label: "Plate 1: Main Plate 5x5", name: "Main Plate 5x5" })).toBe("Main Plate 5x5");
    expect(suggestedExportName("Gearbox", "Lid", { label: "Plate 2", name: "" })).toBe("Lid");
    expect(suggestedExportName("Gearbox", null, { label: "Plate 2", name: "" })).toBe("Gearbox - Plate 2");
  });

  it("gives a file name the system takes", () => {
    expect(projectExportFileName(plateExportName("Gearbox", "Plate 2", ""), "stl")).toBe("Gearbox - Plate 2.stl");
  });
});

describe("the only body of a design (Discussion #2001)", () => {
  it("goes under the design's name, once the design has one", () => {
    expect(suggestedExportName("Winter Cup", "Coffee Cup", null, { untitled: false })).toBe("Winter Cup");
    expect(suggestedExportName("Untitled design 3", "Coffee Cup", null, { untitled: true })).toBe("Coffee Cup");
    expect(suggestedExportName("  ", "Coffee Cup", null, { untitled: false })).toBe("Coffee Cup");
    expect(suggestedExportName("Winter Cup", "Coffee Cup", null, null)).toBe("Coffee Cup");
  });

  it("knows the names the start page gives", () => {
    expect(isUntitledName("Untitled design 3", "Untitled design {number}")).toBe(true);
    expect(isUntitledName("Untitled design 3b", "Untitled design {number}")).toBe(false);
    expect(isUntitledName("Untitled design", "Untitled design {number}")).toBe(false);
    expect(isUntitledName("Winter Cup", "Untitled design {number}")).toBe(false);
  });
});
