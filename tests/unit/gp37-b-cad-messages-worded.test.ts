import { readdirSync, readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cadModifierUserErrorMessage } from "@/lib/cadModifierRuntime";
import { setLanguage, t } from "@/lib/i18n";
import { localizedError } from "@/lib/userErrors";

/*
 * Audit gp37 (26.12.2026, B5): the hollow panel words what the CAD worker says with cadModifierUserErrorMessage, the AI
 * bridge and the status bar with localizedError. The second knew no word of the Gridfinity floor, dividers, shelf, floor
 * and stacking messages, and neither knew the one on dividers with a Gridfinity floor. Every message the CAD code exports
 * is looked up in the source here, so that a new one cannot be forgotten.
 */

const folders = ["apps/web/src/lib/", "apps/web/src/workers/"];
const constants = folders.flatMap((folder) =>
  readdirSync(folder).filter((file) => file.endsWith(".ts") && !file.startsWith("messages.")).flatMap((file) =>
    [...readFileSync(folder + file, "utf8").matchAll(/^export const (\w+_MESSAGE)\s*=\s*("(?:[^"\\]|\\.)*")/gm)].map((found) => ({ name: found[1], text: JSON.parse(found[2]) as string })),
  ),
);
/** What cadModifierUserErrorMessage looks for in so many words. */
const literals = [...readFileSync("apps/web/src/lib/cadModifierRuntime.ts", "utf8").matchAll(/rawError\.includes\(("(?:[^"\\]|\\.)*")\)/g)].map((found) => JSON.parse(found[1]) as string)
  // Pieces of a condition, not messages.
  .filter((text) => !["filletConcave:", "too small", "positive number", "has no flat", "has no exact faces at this size"].includes(text));

/** Not worded here, with the reason. */
const NOT_SHOWN: Record<string, string> = {
  EXACT_MESH_FAILED_MESSAGE: "Make exact words it itself (makeExactErrorText)",
  EXACT_MESH_TIME_MESSAGE: "Make exact words it itself (makeExactErrorText)",
  EXACT_MESH_FREEFORM_MESSAGE: "Make exact words it itself, with the percentage (makeExactErrorText)",
  CAD_MODIFIER_STALE_SESSION_MESSAGE: "the edge panel says nothing of a replaced session (staleSession); only the AI bridge passes it on, as its other 'changed while' texts",
};

describe("what the CAD code says when it refuses", () => {
  beforeAll(() => setLanguage("de"));
  afterAll(() => setLanguage("en"));

  it("finds the messages in the source", () => {
    expect(constants.length).toBeGreaterThan(40);
    expect(literals.length).toBeGreaterThan(20);
    // One that is put together otherwise than as one string would be passed over in silence.
    const declared = folders.flatMap((folder) => readdirSync(folder).filter((file) => file.endsWith(".ts") && !file.startsWith("messages.")).flatMap((file) => [...readFileSync(folder + file, "utf8").matchAll(/^export const (\w+_MESSAGE)\b/gm)].map((found) => found[1])));
    expect(constants.map((entry) => entry.name)).toEqual(declared);
    for (const name of Object.keys(NOT_SHOWN)) expect(constants.map((entry) => entry.name)).toContain(name);
  });

  it("is worded in the user's language, by the panel and by everything else alike", () => {
    const unknown = t("error.unknown", { detail: "" }).trim();
    const raw = (told: string | null, text: string) => !told || told.includes(text) || told.startsWith(unknown);
    const missing = constants.filter(({ name }) => !(name in NOT_SHOWN)).flatMap(({ name, text }) => {
      const panel = cadModifierUserErrorMessage(text);
      const other = localizedError(text);
      return [...(raw(panel, text) ? [`${name}: panel`] : []), ...(raw(other, text) ? [`${name}: elsewhere`] : panel !== other ? [`${name}: differs`] : [])];
    });
    expect(missing).toEqual([]);
  });

  it("is worded elsewhere too where the panel looks for a piece of the text", () => {
    expect(literals.filter((text) => localizedError(text) !== cadModifierUserErrorMessage(text) || localizedError(text).includes(text))).toEqual([]);
    for (const side of ["front", "back", "left", "right"]) expect(localizedError(`This body has no flat ${side} face to leave open`)).toBe(t("shell.errorNoFlatSide"));
    expect(localizedError("This body has no exact faces at this size; undo the resize")).toBe(t("deleteFace.errorResized"));
  });

  it("leaves a sentence of the interface as it is, also in English", () => {
    setLanguage("en");
    const sentences = [t("adapter.error.notFlat", { name: "A" }), t("shell.stackWallThin", { min: "1 mm" }), t("shell.errorNoFlatSide"), t("shell.errorNoFlatTop"), t("shell.errorNoFlatBottom"), t("edge.pickFaceDisabledResized"), t("shell.dividersNoGrid")];
    expect(sentences.map(localizedError)).toEqual(sentences);
    setLanguage("de");
  });
});
