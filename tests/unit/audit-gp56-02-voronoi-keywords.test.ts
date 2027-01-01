import { describe, expect, it } from "vitest";
import { COMMAND_KEYWORDS, SHAPE_KEYWORDS } from "@/lib/commandKeywords";
import { searchCommands } from "@/lib/commandSearch";

describe("audit gp56-02: Voronoi search finds guide spellings in Slovenian, Polish and Russian", () => {
  const commands = [
    { id: "hollow", label: "Hollow", group: "Modify", keywords: COMMAND_KEYWORDS.hollow },
    { id: "surfaceTexture", label: "Surface texture", group: "Modify", keywords: COMMAND_KEYWORDS.surfaceTexture },
    ...(["vase", "egg", "skadisBoard", "patties"] as const).map((kind) => ({
      id: kind,
      label: kind,
      group: "Shapes",
      keywords: (SHAPE_KEYWORDS as Record<string, readonly string[]>)[kind],
    })),
  ];

  it.each(["voronoj", "voronojev", "voronojeve", "woronoj", "woronoja", "вороного", "вороной"])(
    "finds all Voronoi tools and shapes for %s",
    (query) => {
      const hits = searchCommands(commands, query).map((entry) => entry.id);
      expect(hits).toEqual(["hollow", "surfaceTexture", "vase", "egg", "skadisBoard", "patties"]);
    },
  );
});
