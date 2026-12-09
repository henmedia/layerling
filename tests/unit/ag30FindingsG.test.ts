import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { pointerOwnsDrag } from "@/components/workplane/TransformOverlay";

const source = (path: string) => readFileSync(resolve(__dirname, "../../apps/web/src", path), "utf8");

/** The text from `start` up to the next `end`. */
function slice(text: string, start: string, end: string) {
  const from = text.indexOf(start);
  expect(from).toBeGreaterThan(-1);
  const to = text.indexOf(end, from + start.length);
  expect(to).toBeGreaterThan(from);
  return text.slice(from, to);
}

describe("#19 commands without a ribbon button of their own follow the tool they belong to", () => {
  const toolbar = source("components/workplane/SecondaryToolbar.tsx");
  const offered = slice(toolbar, "commandOfferedRef.current = (id: string) => {", "const favoriteItems");

  it("offers Import only as the File group ships it", () => {
    expect(offered).toContain('if (id === "import") return fileToolsShipped.some((tool) => tool.id === "import");');
    expect(toolbar).toContain('profileToolVisible(profile, "import", !simpleMode) ? [{ id: "import"');
  });

  it("keeps Sweep out of the simple mode, as its sketch button", () => {
    expect(offered).toContain('if (id === "sketch-sweep") return !simpleMode;');
    expect(toolbar).toMatch(/\{simpleMode \? null : <button[\s\S]{0,200}t\("sketch\.sweep"\)/);
  });

  it("gives the texture commands the Surface texture tool's place", () => {
    expect(offered).toContain('if (id.startsWith("surface-texture-")) return availableInRibbon("surfaceTexture");');
  });

  it("checks these before the bare `!source` fallback", () => {
    expect(offered.indexOf('id === "import"')).toBeLessThan(offered.indexOf("return !source"));
  });
});

describe("#20 a palm or another pointer does not end a body or box drag of the mouse or pen", () => {
  const viewport = source("components/WorkplaneViewport.tsx");
  const down = slice(viewport, "const handlePointerDown = useCallback(", "const startedRightPress = startRightPress(event);");

  it("finds a drag or box held by another pointer, except a finger's drag under a second finger", () => {
    // Round 31: brush, lasso and the mold's direction count too.
    expect(down).toContain("[dragRef.current, marqueeRef.current, paintBrushRef.current, paintLassoRef.current, moldDragRef.current].some((drag) => drag");
    expect(down).toContain("!pointerOwnsDrag(drag, event.pointerId, heldPointer)");
    expect(down).toContain('!(event.pointerType === "touch" && touchPointersRef.current.has(drag.pointerId))');
  });

  it("neither hands it to the camera nor goes on to pick or box", () => {
    expect(down).toContain("if (wantsCamera && !transformRef.current && !splitDragRef.current && !foreignDragHeld) {");
    expect(down).toContain("|| foreignDragHeld) return;");
    expect(down.indexOf("const foreignDragHeld")).toBeLessThan(down.indexOf('if (event.pointerType === "touch") {'));
  });

  it("pointerOwnsDrag: the owner, a released owner and no drag let the pointer in", () => {
    const held = new Set([1]);
    expect(pointerOwnsDrag({ pointerId: 1 }, 2, (id) => held.has(id))).toBe(false);
    expect(pointerOwnsDrag({ pointerId: 1 }, 1, (id) => held.has(id))).toBe(true);
    expect(pointerOwnsDrag({ pointerId: 3 }, 2, (id) => held.has(id))).toBe(true);
    expect(pointerOwnsDrag(null, 2, (id) => held.has(id))).toBe(true);
  });
});
