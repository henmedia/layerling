import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "@/lib/i18n";
import { MESSAGES_DE } from "@/lib/messages.de";
import { MESSAGES_EN } from "@/lib/messages.en";
import { vaseNote } from "@/lib/vaseNotes";
import { buildVase, DEFAULTS } from "@/lib/vase/vase-geometry.mjs";
import { buildParts } from "@/lib/vase/vase-parts.mjs";

describe("audit gp-21: distinct vase notes for omitted thread and shallow dock magnet pocket", () => {
  afterEach(async () => {
    await setLanguage("en", false);
  });

  it("emits and translates vaseCheck.threadOmitted when the neck is too narrow for a screw thread", async () => {
    const built = buildVase({
      ...DEFAULTS,
      body: "hohl",
      wall: 1.0,
      lidMode: "schraube",
      lidPitch: 4,
      quality: "entwurf",
      profile: "flasche",
    });
    const omittedNote = built.notes.find((note: string) => note.startsWith("Der Hals ist zu eng für ein Gewinde"));
    expect(omittedNote).toBeDefined();

    await setLanguage("de", false);
    expect(vaseNote(omittedNote!)).toBe(MESSAGES_DE["vaseCheck.threadOmitted"]);
    await setLanguage("en", false);
    expect(vaseNote(omittedNote!)).toBe(MESSAGES_EN["vaseCheck.threadOmitted"]);
  });

  it("emits and translates vaseCheck.dockMagnetShallow when a docked saucer's magnet pocket is limited by saucer height", async () => {
    const result = buildParts({
      body: "hohl",
      diameter: 90,
      height: 100,
      saucerMode: "andock",
      saucerHold: "magnet",
      saucerHeight: 5,
      magnetDiameter: 6,
      magnetHeight: 6,
      quality: "entwurf",
    });
    const shallowNote = result.notes.find((note: string) => note.startsWith("Die Magnettasche ist auf die Höhe des Untersetzers begrenzt"));
    expect(shallowNote).toBeDefined();

    await setLanguage("de", false);
    expect(vaseNote(shallowNote!)).toBe(MESSAGES_DE["vaseCheck.dockMagnetShallow"]);
    await setLanguage("en", false);
    expect(vaseNote(shallowNote!)).toBe(MESSAGES_EN["vaseCheck.dockMagnetShallow"]);
  });
});
