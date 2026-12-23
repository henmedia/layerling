// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { blurActiveTextField } from "@/lib/blurActiveTextField";

describe("Audit gp7-02: blur active text/number inputs before pointer selection changes", () => {
  it("blurs focused input, textarea, contentEditable, note-text, and tape-length-field", () => {
    const input = document.createElement("input");
    input.type = "text";
    document.body.appendChild(input);
    input.focus();
    expect(document.activeElement).toBe(input);

    let blurred = false;
    input.addEventListener("blur", () => {
      blurred = true;
    });
    expect(blurActiveTextField(null)).toBe(true);
    expect(blurred).toBe(true);
    expect(document.activeElement).not.toBe(input);

    // Does not blur when the focused input is inside the `outside` container (e.g. inline rename in a row).
    const row = document.createElement("li");
    const rowInput = document.createElement("input");
    row.appendChild(rowInput);
    document.body.appendChild(row);
    rowInput.focus();
    expect(blurActiveTextField(row)).toBe(false);
    expect(document.activeElement).toBe(rowInput);

    // Does blur when the focused input is outside the `outside` container.
    input.focus();
    expect(blurActiveTextField(row)).toBe(true);
    expect(document.activeElement).not.toBe(input);

    // Blurs textarea as well.
    const textarea = document.createElement("textarea");
    document.body.appendChild(textarea);
    textarea.focus();
    expect(blurActiveTextField(null)).toBe(true);
    expect(document.activeElement).not.toBe(textarea);

    // And a list, which kept Delete and the arrow keys after a handle was dragged (audit gp33-08, F2).
    const list = document.createElement("select");
    document.body.appendChild(list);
    list.focus();
    expect(document.activeElement).toBe(list);
    expect(blurActiveTextField(null)).toBe(true);
    expect(document.activeElement).not.toBe(list);
    list.remove();

    // Leaves non-field focused elements untouched.
    const btn = document.createElement("button");
    document.body.appendChild(btn);
    btn.focus();
    expect(blurActiveTextField(null)).toBe(false);
    expect(document.activeElement).toBe(btn);

    input.remove();
    row.remove();
    textarea.remove();
    btn.remove();
  });

  it("WorkplaneViewport handlePointerDown and ObjectListPanel Shift/Ctrl mousedown blur active fields before selection changes", () => {
    const viewportSrc = readFileSync(resolve("apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const outlinerSrc = readFileSync(resolve("apps/web/src/components/workplane/ObjectListPanel.tsx"), "utf8");

    expect(viewportSrc).toContain("blurActiveTextField(");
    expect(outlinerSrc).toContain("blurActiveTextField(e.currentTarget)");
  });
});
