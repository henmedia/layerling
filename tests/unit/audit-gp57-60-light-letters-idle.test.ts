import { describe, expect, it } from "vitest";
import { idleSettingNote } from "@/lib/mcpIdleSettings";
import { LIGHT_LETTERS_DEFAULTS } from "@/lib/lightLetters";
import type { WorkplaneShape } from "@/types/layerling";

const sign = (form: "box" | "channel") => ({
  id: "sign-1",
  name: form === "channel" ? "LED tube holder" : "Light letters",
  kind: "group",
  lightLetters: { settings: { ...LIGHT_LETTERS_DEFAULTS, form } },
}) as unknown as WorkplaneShape;

describe("audit gp57-60: create_light_letters reports idle form-specific settings", () => {
  it("reports channel-only settings on a box sign", () => {
    const note = idleSettingNote(
      "create_light_letters",
      { text: "OPEN", tube: 8, bend: 15, way: "outline", channelFloor: "bars" },
      { object: { id: "sign-1" } },
      [sign("box")],
    );
    expect(note).toContain("tube, bend, way, channelFloor had no effect");
    expect(note).toContain('form is "channel"');
  });

  it("reports box-only settings on a channel sign", () => {
    const note = idleSettingNote(
      "create_light_letters",
      { form: "channel", text: "OPEN", depth: 30, cover: "in", strip: 10, stripPlace: "wall", lit: false },
      { object: { id: "sign-1" } },
      [sign("channel")],
    );
    expect(note).toContain("depth, cover, strip, stripPlace, lit had no effect");
    expect(note).toContain('form is "box"');
  });

  it("stays silent when settings match the chosen form", () => {
    expect(idleSettingNote("create_light_letters", { text: "OPEN", depth: 30, cover: "in", strip: 10 }, { object: { id: "sign-1" } }, [sign("box")])).toBeNull();
    expect(idleSettingNote("create_light_letters", { form: "channel", text: "OPEN", tube: 8, bend: 15, way: "middle" }, { object: { id: "sign-1" } }, [sign("channel")])).toBeNull();
  });
});
