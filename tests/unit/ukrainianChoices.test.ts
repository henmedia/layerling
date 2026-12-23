import { describe, expect, it } from "vitest";
import { catalogueOf } from "./everyLanguage.fixtures";

/*
 * A Ukrainian adjective has to agree with the word it describes. The label in front of a choice
 * says which word that is, so a choice shared by two labels has to be a noun.
 */
describe("Ukrainian choices agree with their label", () => {
  const uk = catalogueOf("uk");

  it("names the forms of holes and magnet pockets with nouns: отвір and гніздо differ in gender", () => {
    for (const form of ["round", "square", "rectangle", "hexagon", "teardrop", "slot"]) {
      expect(uk[`holePattern.form.${form}`], form).toMatch(/^\p{Lu}\p{L}+$/u);
      expect(uk[`holePattern.form.${form}`], form).not.toMatch(/(?:ий|ій|на|ка|ла|не|ке|ле)$/u);
    }
    expect(uk["magnetPocket.shapeHint"].startsWith(`${uk["holePattern.form.hexagon"]}:`)).toBe(true);
  });

  it("keeps thread profile (профіль) and direction (напрямок) masculine, the body form (форма) of a pot feminine", () => {
    for (const key of ["thread.profileV", "thread.profileTrapezoidal", "thread.profileRound", "thread.profileCustom", "thread.right", "thread.left"]) {
      expect(uk[key], key).toMatch(/^\p{L}+ий(?: \(|$)/u);
    }
    expect(uk["vase.profilePotClassic"]).toMatch(/а$/u);
  });
});
