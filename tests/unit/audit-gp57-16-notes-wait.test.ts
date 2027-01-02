import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs helper
import { NOTES_WAIT_DEFAULT_SECONDS, NOTES_WAIT_MAX_SECONDS, notesWaitMs, notesWaitOption } from "../../scripts/layerling-mcp-notes-wait.mjs";

describe("audit gp57-16: layerling_wait_for_notes seconds validation and clamp note", () => {
  it("refuses non-numeric or non-finite seconds while keeping omitted/null/blank as default", () => {
    for (const omitted of [undefined, null, "", "   "]) {
      expect(notesWaitOption(omitted)).toEqual({ timeoutMs: NOTES_WAIT_DEFAULT_SECONDS * 1000, note: null });
    }
    for (const bad of ["abc", Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, true, {}]) {
      expect(() => notesWaitOption(bad)).toThrow("seconds must be a finite number");
      expect(() => notesWaitMs(bad)).toThrow("seconds must be a finite number");
    }
  });

  it("reports clamped seconds when out of range and omits note when in range", () => {
    expect(notesWaitOption(5)).toEqual({ timeoutMs: 5000, note: null });
    expect(notesWaitOption("10")).toEqual({ timeoutMs: 10000, note: null });
    expect(notesWaitOption(-5)).toEqual({
      timeoutMs: 1000,
      note: "Not every number could be used as given: seconds -5 became 1.",
    });
    expect(notesWaitOption(9999)).toEqual({
      timeoutMs: NOTES_WAIT_MAX_SECONDS * 1000,
      note: `Not every number could be used as given: seconds 9999 became ${NOTES_WAIT_MAX_SECONDS}.`,
    });
  });
});
