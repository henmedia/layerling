import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { GEM_CUTS } from "@/lib/gemstone";
import { LATTICE_TOWER_PARTS } from "@/lib/latticeTower";
import { PIPE_FITTING_TYPES } from "@/lib/pipeFittingSettings";
import { SHELF_CONNECTOR_BRACES, SHELF_CONNECTOR_TYPES } from "@/lib/shelfConnectorSettings";
import { TURNING_KNOB_CENTERS, TURNING_KNOB_GRIPS } from "@/lib/turningKnobSettings";
import { kindNotes } from "../../scripts/layerling-mcp-shape-settings.mjs";

describe("GP48-04: texts that name every choice there is", () => {
  it.each([
    ["pipeFitting", PIPE_FITTING_TYPES],
    ["shelfConnector", [...SHELF_CONNECTOR_TYPES, ...SHELF_CONNECTOR_BRACES]],
    ["latticeTower", LATTICE_TOWER_PARTS],
    ["gemstone", GEM_CUTS],
    ["turningKnob", [...TURNING_KNOB_GRIPS, ...TURNING_KNOB_CENTERS]],
  ] as [string, readonly string[]][])("the MCP note on %s", (kind, choices) => {
    const words = (kindNotes as Record<string, string>)[kind].match(/\w+/g) ?? [];
    expect(choices.filter((choice) => !words.includes(choice))).toEqual([]);
  });

  it("the sketch keys in the guide name Backspace and redo in every language", () => {
    const guide = fileURLToPath(new URL("../../docs/guide/", import.meta.url));
    const languages = readdirSync(guide).filter((name) => name !== "images" && /^[a-z]{2}(-[a-z]{2})?$/.test(name));
    expect(languages.length).toBe(28);
    const lacking = languages.filter((language) => {
      const rows = readFileSync(`${guide}${language}/07-sketches.md`, "utf8").split(/\r?\n/).filter((line) => line.startsWith("| [["));
      return !rows.some((row) => /^\| \[\[(Delete|Del|Suppr|Supr|Canc|Entf)\]\][,،] \[\[[^\]]+\]\] \|/.test(row))
        || !rows.some((row) => /^\| \[\[[^\]]+\]\]\+\[\[[^\]]+\]\]\+\[\[Z\]\][,،] \[\[[^\]]+\]\]\+\[\[Y\]\] \|/.test(row));
    });
    expect(lacking).toEqual([]);
  });
});
