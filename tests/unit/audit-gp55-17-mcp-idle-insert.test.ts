import { expect, it } from "vitest";
import { idleSettingNote } from "@/lib/mcpIdleSettings";

it("hollow_object does not call the insert's settings idle where dividerInsert was given as text", () => {
  const note = (dividerInsert: unknown) => idleSettingNote("hollow_object", { dividerInsert, insertKnob: true }, { object: { id: "a" } }, []);
  expect(note(" TRUE ")).toBeNull();
  expect(note("true")).toBeNull();
  expect(note("false")).toContain("insertKnob had no effect");
});
