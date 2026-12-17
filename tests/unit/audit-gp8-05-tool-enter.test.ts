// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as editorKeyTargets from "@/lib/editorKeyTargets";

describe("Audit gp8-05: Enter confirms Fillet/Chamfer and Split after dragging a range slider", () => {
  it("allows Enter from a range slider while still blocking text inputs, selects, textareas, buttons and contenteditable", () => {
    const blocksToolEnter = (editorKeyTargets as Record<string, unknown>).blocksToolEnter as
      | ((target: EventTarget | null) => boolean)
      | undefined;
    expect(typeof blocksToolEnter).toBe("function");

    const range = document.createElement("input");
    range.type = "range";
    expect(blocksToolEnter!(range)).toBe(false);

    const text = document.createElement("input");
    text.type = "text";
    expect(blocksToolEnter!(text)).toBe(true);

    const num = document.createElement("input");
    num.type = "number";
    expect(blocksToolEnter!(num)).toBe(true);

    const select = document.createElement("select");
    expect(blocksToolEnter!(select)).toBe(true);

    const textarea = document.createElement("textarea");
    expect(blocksToolEnter!(textarea)).toBe(true);

    const button = document.createElement("button");
    expect(blocksToolEnter!(button)).toBe(true);

    const spanInsideButton = document.createElement("span");
    button.appendChild(spanInsideButton);
    expect(blocksToolEnter!(spanInsideButton)).toBe(true);

    const editable = document.createElement("div");
    editable.setAttribute("contenteditable", "true");
    expect(blocksToolEnter!(editable)).toBe(true);

    expect(blocksToolEnter!(document.body)).toBe(false);
    expect(blocksToolEnter!(null)).toBe(false);
  });

  it("uses blocksToolEnter in both splitSession and edgeModifier Enter handlers", () => {
    const source = readFileSync(
      join(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"),
      "utf8",
    );
    const matches = source.match(/blocksToolEnter\(/g) ?? [];
    expect(matches.length).toBeGreaterThanOrEqual(2);
  });
});
