import { describe, expect, it } from "vitest";
import { shapeText, textNeedsShaping } from "@/lib/arabicShaping";

/*
 * Arabic and Hebrew in the text shape (#294): the letters take the form their neighbours give
 * them, lam + alef become a ligature, and right-to-left text is turned round so the typeface,
 * which draws left to right, puts the first letter on the right.
 */

const chars = (text: string) => Array.from(text).map((char) => char.codePointAt(0)!.toString(16));

describe("shapeText", () => {
  it("leaves text without right-to-left letters alone", () => {
    expect(textNeedsShaping("Hello Grüße 123")).toBe(false);
    expect(shapeText("Hello Grüße 123")).toBe("Hello Grüße 123");
  });

  it("gives عربي its initial, final, initial and final forms and turns the word round", () => {
    expect(textNeedsShaping("عربي")).toBe(true);
    // ع joins the ر after it (initial); ر joins only backwards (final); ب starts again (initial); ي ends (final).
    expect(chars(shapeText("عربي"))).toEqual(["fef2", "fe91", "feae", "fecb"]);
  });

  it("uses the medial form between two joining letters", () => {
    // سبب: س initial, ب medial, ب final.
    expect(chars(shapeText("سبب"))).toEqual(["fe90", "fe92", "feb3"]);
  });

  it("keeps a Latin line in its order and turns only the Arabic word inside it", () => {
    expect(shapeText("Name عربي")).toBe("Name " + "ﻲﺑﺮﻋ");
  });

  it("puts digits at the left of an Arabic line, read left to right", () => {
    expect(shapeText("عربي 123")).toBe("123 " + "ﻲﺑﺮﻋ");
  });

  it("draws lam + alef as the ligature when the font has it, else as two joined letters", () => {
    expect(chars(shapeText("لا"))).toEqual(["fefb"]);
    expect(chars(shapeText("بلا"))).toEqual(["fefc", "fe91"]);
    expect(chars(shapeText("لا", (char) => char !== "ﻻ"))).toEqual(["fe8e", "fedf"]);
  });

  it("falls back to the plain letters, in reading order, when the font has no forms", () => {
    expect(shapeText("عربي", (char) => char.codePointAt(0)! < 0xfb00)).toBe("يبرع");
  });

  it("turns Hebrew round without changing its letters", () => {
    expect(shapeText("שלום")).toBe("םולש");
  });

  it("keeps a vowel mark after its letter when the word is turned round", () => {
    // عَ with fatha, then ربي: the mark must still follow the ع it belongs to.
    const shaped = shapeText("عَربي");
    expect(shaped.endsWith("ﻋَ")).toBe(true);
    expect(chars(shaped)).toEqual(["fef2", "fe91", "feae", "fecb", "64e"]);
  });

  it("mirrors brackets round an Arabic word", () => {
    const shaped = shapeText("(عربي)");
    expect(shaped.startsWith("(")).toBe(true);
    expect(shaped.endsWith(")")).toBe(true);
  });

  it("drops the zero-width joiner and non-joiner but honours what they ask", () => {
    // A non-joiner between ب and ب keeps both isolated.
    expect(chars(shapeText("ب‌ب"))).toEqual(["fe8f", "fe8f"]);
    // A joiner after a lone ب gives it its initial form.
    expect(chars(shapeText("ب‍"))).toEqual(["fe91"]);
  });
});

describe("numbers in right-to-left text", () => {
  // As a browser shows the same line (Unicode Bidirectional Algorithm).
  it("keeps a percent, currency or degree sign on its side of the number", () => {
    expect(shapeText("הנחה 50%")).toBe("50% החנה");
    expect(shapeText("מחיר $10")).toBe("$10 ריחמ");
    expect(shapeText("מחיר 25₪")).toBe("25₪ ריחמ");
    expect(shapeText("חום 20°")).toBe("20° םוח");
  });

  it("puts several numbers one after another from the right", () => {
    expect(shapeText("חדר 10 20")).toBe("20 10 רדח");
    expect(shapeText("عربي 10 20")).toBe("20 10 ﻲﺑﺮﻋ");
    expect(shapeText("גיל 6 - 12")).toBe("12 - 6 ליג");
  });

  it("keeps decimals, times and dates in their order", () => {
    expect(shapeText("גודל 3.5")).toBe("3.5 לדוג");
    expect(shapeText("שעה 10:30")).toBe("10:30 העש");
    expect(shapeText("عربي 24/12/2026")).toBe("24/12/2026 ﻲﺑﺮﻋ");
  });

  it("reads a line the way of its first letter, also when a number stands before it", () => {
    expect(shapeText("50% הנחה")).toBe("החנה 50%");
    expect(shapeText("3 عربي")).toBe("ﻲﺑﺮﻋ 3");
  });

  it("lays out a number after a right-to-left word inside a left-to-right line with that word", () => {
    expect(shapeText("Size מידה 10 mm")).toBe("Size 10 הדימ mm");
    expect(shapeText("שלום Model 10 20")).toBe("Model 10 20 םולש");
  });

  it("leaves a text with only a byte order mark as it is", () => {
    expect(textNeedsShaping("\ufeff50%")).toBe(false);
  });

  it("follows the invisible direction marks and does not draw them", () => {
    expect(shapeText("שלום C++\u200e")).toBe("C++ םולש");
    expect(shapeText("שלום a!\u200f b")).toBe("b !a םולש");
    expect(shapeText("\u061cעברית")).toBe("תירבע");
  });

  it("does not take the direction from a mark that has no letter", () => {
    expect(shapeText("\u05b0Hello שלום")).toBe("\u05b0Hello םולש");
  });

  it("keeps a keycap together in right-to-left text", () => {
    expect(shapeText("שלום 1\ufe0f\u20e3 2\ufe0f\u20e3")).toBe("2\ufe0f\u20e3 1\ufe0f\u20e3 םולש");
  });

  it("does not draw direction marks in text without right-to-left letters either", () => {
    expect(shapeText("C++\u200e")).toBe("C++");
    expect(shapeText("שלום\nC++\u200e")).toBe("םולש\nC++");
  });
});
