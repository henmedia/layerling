import { describe, expect, it } from "vitest";
import { COMMAND_KEYWORDS } from "@/lib/commandKeywords";
import { searchCommands } from "@/lib/commandSearch";
import { MESSAGES_DE } from "@/lib/messages.de";
import { MESSAGES_EN } from "@/lib/messages.en";
import { VIEW_BAR_COMMANDS } from "@/lib/viewBarHidden";
import { sketchShapeMenuItems } from "@/components/workplane/SecondaryToolbar";

describe("Audit gp19-26: bilingual command search for view-bar and sketch-shape commands", () => {
  it("finds every view-bar command by common English and German terms in both UI languages", () => {
    const queries: Record<string, { en: string; de: string }> = {
      secondView: { en: "second view", de: "zweite ansicht" },
      scrollbars: { en: "scrollbars", de: "bildlaufleisten" },
      faceSketch: { en: "face sketch", de: "skizze aus flaeche" },
      outlineSketch: { en: "outline sketch", de: "skizze aus umriss" },
      workplaneVisible: { en: "hide face workplane", de: "arbeitsebene ausblenden" },
      section: { en: "section view", de: "schnittansicht" },
      tape: { en: "tape measure", de: "massband" },
      cornerRuler: { en: "framing square", de: "anschlagwinkel" },
      protractor: { en: "protractor", de: "winkelmesser" },
    };

    const enCommands = VIEW_BAR_COMMANDS.map(({ id, label }) => ({
      id: `view-bar-${id}`,
      label: MESSAGES_EN[label],
      group: MESSAGES_EN["shortcuts.group.view"],
      keywords: COMMAND_KEYWORDS[`view-bar-${id}`],
      enabled: true,
    }));
    const deCommands = VIEW_BAR_COMMANDS.map(({ id, label }) => ({
      id: `view-bar-${id}`,
      label: MESSAGES_DE[label],
      group: MESSAGES_DE["shortcuts.group.view"],
      keywords: COMMAND_KEYWORDS[`view-bar-${id}`],
      enabled: true,
    }));

    for (const { id } of VIEW_BAR_COMMANDS) {
      const targetId = `view-bar-${id}`;
      // German query in English UI
      expect(
        searchCommands(enCommands, queries[id].de).some((c) => c.id === targetId),
        `German query "${queries[id].de}" should find ${targetId} in EN UI`,
      ).toBe(true);
      // English query in German UI
      expect(
        searchCommands(deCommands, queries[id].en).some((c) => c.id === targetId),
        `English query "${queries[id].en}" should find ${targetId} in DE UI`,
      ).toBe(true);
    }
  });

  it("finds every sketch shape primitive by common English and German terms in both UI languages", () => {
    const queries: Record<string, { en: string; de: string }> = {
      rectangle: { en: "rectangle", de: "rechteck" },
      circle: { en: "circle", de: "kreis" },
      ellipse: { en: "oval", de: "ellipse" },
      halfCircle: { en: "half circle", de: "halbkreis" },
      pieSlice: { en: "pie slice", de: "kreissektor" },
      triangle: { en: "triangle", de: "dreieck" },
      hexagon: { en: "hexagon", de: "sechseck" },
      polygon: { en: "polygon", de: "vieleck" },
      star: { en: "star", de: "stern" },
      boltCircle: { en: "bolt circle", de: "lochkreis" },
    };

    const enCommands = sketchShapeMenuItems.map(({ primitive, label }) => ({
      id: `sketch-shape-${primitive}`,
      label: MESSAGES_EN["palette.addShape"].replace("{shape}", MESSAGES_EN[label]),
      group: MESSAGES_EN["sketch.group.shapes"],
      keywords: COMMAND_KEYWORDS[`sketch-shape-${primitive}`],
      enabled: true,
    }));
    const deCommands = sketchShapeMenuItems.map(({ primitive, label }) => ({
      id: `sketch-shape-${primitive}`,
      label: MESSAGES_DE["palette.addShape"].replace("{shape}", MESSAGES_DE[label]),
      group: MESSAGES_DE["sketch.group.shapes"],
      keywords: COMMAND_KEYWORDS[`sketch-shape-${primitive}`],
      enabled: true,
    }));

    for (const { primitive } of sketchShapeMenuItems) {
      const targetId = `sketch-shape-${primitive}`;
      expect(
        searchCommands(enCommands, queries[primitive].de).some((c) => c.id === targetId),
        `German query "${queries[primitive].de}" should find ${targetId} in EN UI`,
      ).toBe(true);
      expect(
        searchCommands(deCommands, queries[primitive].en).some((c) => c.id === targetId),
        `English query "${queries[primitive].en}" should find ${targetId} in DE UI`,
      ).toBe(true);
    }
  });
});
