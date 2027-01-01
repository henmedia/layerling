import { expect, it } from "vitest";
import * as mold from "@/lib/moldTool";

it("make_mold takes a blank text for a word or a number as left out", () => {
  expect(() => mold.validateMoldMcpParams({ direction: " ", wall: "  ", dieMode: "" })).not.toThrow();
  expect(() => mold.validateMoldMcpParams({ direction: "up" })).toThrow("direction");
  expect(mold.normalizeMoldOptions({ direction: " ", wall: "  " })).toMatchObject({ direction: mold.MOLD_DEFAULTS.direction, wall: mold.MOLD_DEFAULTS.wall });
});
