import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MESSAGES_JA } from "@/lib/messages.ja";
import { MESSAGES_KO } from "@/lib/messages.ko";
import { MESSAGES_ZH_CN } from "@/lib/messages.zh-cn";
import { MESSAGES_ZH_TW } from "@/lib/messages.zh-tw";

describe("audit gp57-21: cookie cutter partial-handle messages and Slovenian untick guide wording", () => {
  it("names the affected parts explicitly in ja, ko, zh-cn and zh-tw status.cookieCutterStampSomeNoHandle", () => {
    expect(MESSAGES_JA["status.cookieCutterStampSomeNoHandle"]).toContain("それらは持ち手なしで");
    expect(MESSAGES_KO["status.cookieCutterStampSomeNoHandle"]).toContain("해당 부품은 손잡이 없이");
    expect(MESSAGES_ZH_CN["status.cookieCutterStampSomeNoHandle"]).toContain("这些部分");
    expect(MESSAGES_ZH_TW["status.cookieCutterStampSomeNoHandle"]).toContain("這些部分");
  });

  it("uses unambiguous odznači instead of odkljukaj for unticking cookieCutter.mirror in Slovenian guide chapter 5", () => {
    const slGuide = readFileSync(resolve(process.cwd(), "docs/guide/sl/05-solids-and-holes.md"), "utf8");
    const sentence = slGuide.split("\n").find((line) => line.includes("{{ui:cookieCutter.mirror}}")) ?? "";
    expect(sentence).toContain("odznači {{ui:cookieCutter.mirror}}");
    expect(sentence).not.toContain("odkljukaj {{ui:cookieCutter.mirror}}");
  });
});
