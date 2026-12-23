import { unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { isUntitledName, MAX_PICKER_BASE_LENGTH, plateExportName, projectExportFileName, projectNameWithSuffix, exportNameAsksForNewFile, shortenPickerFileName, suggestedExportName } from "@/lib/exportNames";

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

describe("one file per plate in a ZIP", () => {
  it.each(["stl", "3mf", "obj"] as const)("keeps both %s files when a Windows device name needs a prefix", (format) => {
    const project = "CON." + "a".repeat(106);
    const files: Record<string, Uint8Array> = {};
    for (const plate of [1, 2]) {
      const name = projectNameWithSuffix(project, ` - Plate ${plate}`);
      files[projectExportFileName(name, format)] = Uint8Array.of(plate);
    }

    const entries = unzipSync(zipSync(files));
    expect(Object.keys(entries)).toHaveLength(2);
    for (const plate of [1, 2]) {
      const base = `_CON.${"a".repeat(105)} - Plate ${plate}`;
      expect(entries[`${base}.${format}`]).toEqual(Uint8Array.of(plate));
    }
  });

  it("keeps a mixed-case device prefix safe without splitting a surrogate pair", () => {
    const project = "aUx." + "a".repeat(104) + "🚀";
    const name = projectNameWithSuffix(project, " - Plate 2");
    expect(projectExportFileName(name, "stl")).toBe(`_aUx.${"a".repeat(104)} - Plate 2.stl`);
  });

  it("only prefixes names that remain reserved with the plate suffix", () => {
    expect(projectNameWithSuffix("CON", " - Plate 1")).toBe("CON - Plate 1");
    expect(projectNameWithSuffix("Box." + "a".repeat(106), " - Plate 1")).toBe(`Box.${"a".repeat(106)} - Plate 1`);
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

  it("matches long names against the unshortened requested name without colliding in the middle (#2345)", () => {
    const longProject = "Modular Gridfinity Drawer Organizer With Labels And Dividers For Workshop";
    const longLeft = "Modular Gridfinity Drawer Organizer Enclosure Assembly Left Side With Cable Channels";
    const longRight = "Modular Gridfinity Drawer Organizer Enclosure Assembly Right Side With Cable Channels";
    const requestedLeftStl = projectExportFileName(longLeft, "stl");
    const requestedLeftThreeMf = projectExportFileName(longLeft, "3mf");
    const shortLeftStl = shortenPickerFileName(requestedLeftStl);
    const shortRightStl = shortenPickerFileName(projectExportFileName(longRight, "stl"));
    const shortLeftThreeMf = shortenPickerFileName(requestedLeftThreeMf);

    // Precondition: both long names differ only in the middle and shorten to the exact same picker name.
    expect(shortLeftStl).toBe(shortRightStl);

    // Long project name saved under its shortened picker suggestion.
    const shortProjectStl = shortenPickerFileName(projectExportFileName(longProject, "stl"));
    expect(exportNameAsksForNewFile(longProject, longProject, shortProjectStl, "stl", projectExportFileName(longProject, "stl"))).toBe(false);
    expect(exportNameAsksForNewFile("Liner", longProject, shortProjectStl, "stl", projectExportFileName(longProject, "stl"))).toBe(true);

    // Exporting the same long name again reuses the linked file (case-insensitively on the shortened name).
    expect(exportNameAsksForNewFile(longLeft, project, shortLeftStl, "stl", requestedLeftStl)).toBe(false);
    expect(exportNameAsksForNewFile(longLeft, project, shortLeftStl.toUpperCase(), "stl", requestedLeftStl)).toBe(false);
    expect(exportNameAsksForNewFile(`${longLeft}.STL`, project, shortLeftStl, "stl", requestedLeftStl)).toBe(false);
    expect(exportNameAsksForNewFile(longLeft, project, shortLeftThreeMf, "3mf", requestedLeftThreeMf)).toBe(false);

    // Exporting a different long name that shortens to the same string must still ask for a new file.
    expect(exportNameAsksForNewFile(longRight, project, shortLeftStl, "stl", requestedLeftStl)).toBe(true);
    expect(exportNameAsksForNewFile(longRight, project, shortLeftThreeMf, "3mf", requestedLeftThreeMf)).toBe(true);

    // A custom file name typed into the Windows dialog keeps working as before, and does not let the old requested name overwrite it.
    expect(exportNameAsksForNewFile("CustomOutput", project, "CustomOutput.stl", "stl", requestedLeftStl)).toBe(false);
    expect(exportNameAsksForNewFile("CustomOutput.STL", project, "CustomOutput.stl", "stl", requestedLeftStl)).toBe(false);
    expect(exportNameAsksForNewFile(longLeft, project, "CustomOutput.stl", "stl", requestedLeftStl)).toBe(true);
    expect(exportNameAsksForNewFile("OtherPart", project, "CustomOutput.stl", "stl", requestedLeftStl)).toBe(true);
  });

  it("asks for a new file when two bodies share a name and the first was renamed in the save dialog (#2345)", () => {
    // Two bodies both named "Box": first export is renamed to "left-part.stl" in the dialog;
    // exporting the second "Box" must ask instead of overwriting "left-part.stl".
    expect(exportNameAsksForNewFile("Box", project, "left-part.stl", "stl", "Box.stl")).toBe(true);
    expect(exportNameAsksForNewFile("left-part", project, "left-part.stl", "stl", "Box.stl")).toBe(false);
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

  it.each(["stl", "3mf"] as const)("keeps unnamed plates distinct from each other and the linked %s design", (format) => {
    const project = "x".repeat(120);
    const requested = projectExportFileName(project, format);
    const linked = shortenPickerFileName(requested);
    for (const label of ["Plate 1", "Plate 2"]) {
      const name = suggestedExportName(project, null, { label, name: "" });
      const file = projectExportFileName(name, format);
      expect(file).toBe(`${"x".repeat(110)} - ${label}.${format}`);
      expect(shortenPickerFileName(file)).toContain(` - ${label}.${format}`);
      expect(exportNameAsksForNewFile(name, project, linked, format, requested)).toBe(true);
    }
  });

  it("allows for the Windows prefix when the plate label just fits", () => {
    const project = "CON." + "a".repeat(106);
    const name = plateExportName(project, "Plate 2", "");
    expect(projectExportFileName(name, "3mf")).toBe(`_CON.${"a".repeat(105)} - Plate 2.3mf`);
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
