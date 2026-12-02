import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "@/lib/i18n";
import { localizedError } from "@/lib/userErrors";
import { MESSAGES_DE } from "@/lib/messages.de";
import { MESSAGES_EN } from "@/lib/messages.en";

// A message worded twice, as the Hollow, Offset and edge panels do, is wrapped in the unknown-error sentence once, and a
// known text that happens to begin like that sentence is still worded (Antigravity on occt-wasm 5.24.1, round 3).
describe("an error worded twice", () => {
  afterEach(() => setLanguage("en"));

  it("is wrapped once, in German and English", () => {
    setLanguage("de");
    const de = localizedError("draftPrism: Standard_DomainError");
    expect(localizedError(de)).toBe(de);
    setLanguage("en");
    expect(localizedError(localizedError("cut: StdFail_NotDone"))).toBe("Something went wrong: cut: StdFail_NotDone");
    expect(localizedError(localizedError("Something odd happened in the kernel"))).toBe("Something odd happened in the kernel");
  });

  it("still words a known English text that begins like the unknown-error sentence", () => {
    setLanguage("en");
    expect(localizedError("Something went wrong: Array buffer allocation failed")).toBe(MESSAGES_EN["error.outOfMemory"]);
    expect(localizedError("Something went wrong: The walls cannot be this thick for this body. Choose a thinner wall.")).toBe(MESSAGES_EN["shell.errorTooThick"]);
    setLanguage("de");
    expect(localizedError("Something went wrong: Array buffer allocation failed")).toBe(MESSAGES_DE["error.outOfMemory"]);
  });
});
