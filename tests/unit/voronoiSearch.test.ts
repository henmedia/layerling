import { describe, expect, it } from "vitest";
import { COMMAND_KEYWORDS, SHAPE_KEYWORDS } from "@/lib/commandKeywords";

// Someone looking for "Voronoi" found the surface texture and the pattern plate, but not the tool that cuts the cells through a wall.
describe("everything that makes Voronoi cells is found by that name", () => {
  it.each(["hollow", "surfaceTexture"])("the tool %s", (id) => expect(COMMAND_KEYWORDS[id]).toContain("voronoi"));
  it.each(["vase", "egg", "skadisBoard", "patties"])("the shape %s", (kind) => expect((SHAPE_KEYWORDS as Record<string, readonly string[]>)[kind]).toContain("voronoi"));
});
