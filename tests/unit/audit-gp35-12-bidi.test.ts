import { beforeAll, describe, expect, it } from "vitest";
import { shapeText, textNeedsShaping } from "@/lib/arabicShaping";
import { loadTextFonts } from "@/lib/textFonts";
import { displayTextOf } from "@/lib/textGeometry";

describe("audit gp35-12: UAX #9 bidi brackets, character classes, explicit controls and marks", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });

  it("pairs brackets in mixed RTL/LTR text per UAX #9 N0 instead of leaving unmatched brackets", () => {
    expect(shapeText("שלום (a) b")).toBe("b (a) םולש");
    expect(shapeText("Hello (א) ב")).toBe("Hello (א) ב");
    expect(shapeText("שלום (a) %456")).toBe("%456 (a) םולש");
    expect(shapeText("عربي [a]+b", () => false)).toBe("b+[a] يبرع");
    expect(shapeText("Hello (123 [א]) דוד")).toBe("Hello (123 [א]) דוד");
    expect(shapeText("ab(عربي-[فارسی])א", () => false)).toBe("ab([یسراف]-يبرع)א");
    // Unchanged on simple cases from 1.214.0.
    expect(shapeText("(عربي)")).toBe("(ﻲﺑﺮﻋ)");
    expect(shapeText("Hello (שלום)")).toBe("Hello (םולש)");
    expect(shapeText("שלום (Hello)")).toBe("(Hello) םולש");
  });

  it("classifies Arabic non-letter symbols, flag regional indicators, and non-EN numbers per Unicode", () => {
    // U+0609 (؉) is ET, not AL: it must neither force RTL nor turn Hebrew EN into AN.
    expect(shapeText("שלום [؉] 50%")).toBe("50% [؉] םולש");
    expect(shapeText("+=😀؉25₪")).toBe("+=😀؉25₪");
    // U+FD3E / U+FD3F ornate parentheses are ON, not AL.
    expect(shapeText("A ﴿ 50% דוד")).toBe("A ﴿ 50% דוד");
    // Flag regional indicators (U+1F1E6..U+1F1FF) are strong L, so flags do not reverse.
    expect(shapeText("عربي 🇩🇪", () => false)).toBe("🇩🇪 يبرع");
    // Circled digits (ON) stay neutral rather than acting as EN.
    expect(shapeText("ab سلام ①", () => false)).toBe("ab مالس ①");
    // Superscript digits remain EN.
    expect(shapeText("שלום 10²")).toBe("10² םולש");
  });

  it("honours and strips explicit bidi embeddings, overrides, isolates, BOM, and LTR join controls", () => {
    expect(shapeText("\u202eHello\u202c")).toBe("olleH");
    expect(shapeText("שלום \u2066a!\u2069 b")).toBe("b a! םולש");
    expect(shapeText("\ufeffسلام", () => false)).toBe("مالس");
    expect(shapeText("\ufeff50%")).toBe("50%");
    expect(textNeedsShaping("\ufeff50%")).toBe(false);
    expect(shapeText("a\u200cb")).toBe("ab");
    expect(shapeText("a\u200db")).toBe("ab");
  });

  it("preserves combining marks after ZWNJ/ZWJ instead of dropping them with the join control", () => {
    expect(shapeText("ب\u200c\u064eب", () => false)).toBe("بب\u064e");
    expect(shapeText("ب\u200d\u064e", () => false)).toBe("ب\u064e");
  });

  it("returns a space from displayTextOf when text holds only invisible RTL marks", () => {
    expect(displayTextOf({ text: "\u200f", font: "Multilanguage" })).toBe(" ");
    expect(displayTextOf({ text: "\u061c", font: "Multilanguage" })).toBe(" ");
    expect(displayTextOf({ text: "\u200e", font: "Multilanguage" })).toBe(" ");
  });
});
