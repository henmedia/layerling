import { MESSAGES_AR } from "@/lib/messages.ar";
import { MESSAGES_HE } from "@/lib/messages.he";
import { describe, expect, it } from "vitest";
import { shapeText } from "@/lib/arabicShaping";

describe("audit gp19-14: shapeText preserves line order across newlines", () => {
  it("shapes each RTL line independently instead of reversing lines around \\n or \\r\\n", () => {
    expect(shapeText("שלום\nעולם")).toBe(`${shapeText("שלום")}\n${shapeText("עולם")}`);
    expect(shapeText("مرحبا\nعالم")).toBe(`${shapeText("مرحبا")}\n${shapeText("عالم")}`);
    expect(shapeText("مرحبا\r\nعالم")).toBe(`${shapeText("مرحبا")}\r\n${shapeText("عالم")}`);
    expect(shapeText("שלום\nHello\nעולם")).toBe(`${shapeText("שלום")}\nHello\n${shapeText("עולם")}`);
  });

  it("keeps single-line RTL and LTR strings unchanged", () => {
    expect(shapeText("Hello\nWorld")).toBe("Hello\nWorld");
    expect(shapeText("שלום")).toBe("םולש");
    expect(shapeText("Name عربي")).toBe(`Name ${shapeText("عربي")}`);
  });
});

describe("right-to-left texts with two measures", () => {
  it("keep the size of a puzzle piece together from left to right", () => {
    // Without the isolate the numbers after Arabic or Hebrew words change places: "mm × 30 mm 30".
    for (const messages of [MESSAGES_AR, MESSAGES_HE]) expect(messages["jigsaw.count"]).toContain("\u2066{width} × {height}\u2069");
  });
});
