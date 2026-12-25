// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { blocksToolEnter } from "@/lib/editorKeyTargets";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
(SVGElement.prototype as unknown as { getScreenCTM: () => null }).getScreenCTM ??= () => null;

const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");

afterEach(() => {
  document.body.innerHTML = "";
});

describe("Enter while a tool is open", () => {
  it("opens the guide from the question mark and folds a section instead of applying the tool", () => {
    document.body.innerHTML = '<a href="/guide/" id="link"><svg><path id="icon"/></svg></a><details><summary id="fold">More</summary></details><a id="bare">x</a>';
    expect(blocksToolEnter(document.getElementById("link"))).toBe(true);
    expect(blocksToolEnter(document.getElementById("fold"))).toBe(true);
    // An anchor without an address has no Enter of its own.
    expect(blocksToolEnter(document.getElementById("bare"))).toBe(false);
  });

  it("applies the split and the edge tool once, not again while the key that opened them is still down", () => {
    const enters = [...editor.matchAll(/event\.key === "Enter" && (!event\.repeat)?/g)].map((match) => match[1]);
    expect(enters.length).toBeGreaterThanOrEqual(2);
    expect(enters.every(Boolean)).toBe(true);
  });
});
