import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { editorHistoryEntry, historyStateAt } from "@/lib/editorHistory";
import type { WorkplaneShape } from "@/types/layerling";

const source = (path: string) => readFileSync(resolve(__dirname, "../../apps/web/src", path), "utf8");

/** The body of the function that begins at `start`, up to the next line of `end`. */
function slice(text: string, start: string, end: string) {
  const from = text.indexOf(start);
  expect(from).toBeGreaterThan(-1);
  const to = text.indexOf(end, from + start.length);
  expect(to).toBeGreaterThan(from);
  return text.slice(from, to);
}

describe("#17 a second pointer on the view moves no drag of the first", () => {
  const viewport = source("components/WorkplaneViewport.tsx");
  const move = slice(viewport, "const handlePointerMove = useCallback(", "const handOverTouchToCamera = useCallback(");

  it("checks the drag's own pointer before a handle drag, a box or a body drag follows the move", () => {
    const transform = slice(move, "const transform = transformRef.current;", "const marquee = marqueeRef.current;");
    expect(transform.indexOf("pointerOwnsDrag(transform")).toBeGreaterThan(-1);
    expect(transform.indexOf("pointerOwnsDrag(transform")).toBeLessThan(transform.indexOf("updateTransform("));
    const marquee = slice(move, "const marquee = marqueeRef.current;", "const drag = dragRef.current;");
    expect(marquee.indexOf("pointerOwnsDrag(marquee")).toBeLessThan(marquee.indexOf("marquee.currentX ="));
    const drag = move.slice(move.indexOf("const drag = dragRef.current;"));
    expect(drag).toContain("drag.started = true");
    expect(drag.indexOf("pointerOwnsDrag(drag")).toBeLessThan(drag.indexOf("drag.started = true"));
  });

  it("ends a hanging drag on a buttonless mouse move only when the mouse owns it", () => {
    expect(move).toContain("mouseOwns(dragRef.current) || mouseOwns(transformRef.current)");
  });

  it("lets a body drag go on when another pointer is lifted while its own is still down", () => {
    const up = viewport.slice(viewport.indexOf("// Another pointer let go while the one moving the bodies is still down"));
    expect(up.indexOf("pointerOwnsDrag(drag")).toBeLessThan(up.indexOf("if (drag.pointerId !== event.pointerId)"));
  });
});

describe("#13 keys of your own and the search reach only what the ribbon offers", () => {
  const toolbar = source("components/workplane/SecondaryToolbar.tsx");

  it("filters the commands by the profile and the simple mode", () => {
    expect(toolbar).toContain("buildAllPaletteCommands().filter((command) => commandOfferedRef.current(command.id))");
    const offered = slice(toolbar, "commandOfferedRef.current = (id: string) => {", "};");
    expect(offered).toContain("profileToolVisible(profile, id, true)");
    expect(offered).toContain("simpleModeKeepsShape(");
    expect(offered).toContain("availableInRibbon(id)");
  });
});

describe("#14 the history's selection is checked with sets", () => {
  const shapes = (count: number): WorkplaneShape[] => Array.from({ length: count }, (_, index) => ({
    id: `s${index}`, name: "box", kind: "box", color: "#12a4cc", x: index * 30, z: 0, elevation: 0, size: 20, width: 20, depth: 20,
    height: 20, rotation: 0, rotationX: 0, rotationZ: 0, locked: false, hidden: false,
  }));

  it("keeps the first of each selected id, in its order, and drops ids no body has", () => {
    const entry = editorHistoryEntry(shapes(4), ["s2", "gone", "s0", "s2", "s3", "s0"]);
    expect(entry.selectedIds).toEqual(["s2", "s0", "s3"]);
  });

  it("drops ids no body of the restored state has", () => {
    const entry = editorHistoryEntry(shapes(3), ["s1", "s2"]);
    const state = historyStateAt([{ ...entry, selectedIds: ["s2", "x", "s1"] }], 0);
    expect(state?.selectedIds).toEqual(["s2", "s1"]);
  });

  it("stays quick with many bodies and a large selection", () => {
    const many = shapes(3000);
    const started = performance.now();
    const entry = editorHistoryEntry(many, many.map((shape) => shape.id));
    expect(entry.selectedIds).toHaveLength(3000);
    expect(performance.now() - started).toBeLessThan(5000);
  });
});

describe("#14 the list and the multiple selection keep their work between renders", () => {
  it("sorts the object list again only when folders are switched on or off, not for a new folders object", () => {
    const list = source("components/workplane/ObjectListPanel.tsx");
    expect(list).toContain("}, [listedShapes, foldersOn, order, language]);");
  });

  it("hands the multiple selection's inspector a memoized list of its parts and memoizes their size fields", () => {
    expect(source("components/WorkplaneViewport.tsx")).toContain("shapes={selectedShapesForInspector}");
    expect(source("components/workplane/ShapeInspector.tsx")).toContain("), [shapes, followingLidIds, workspace, language]);");
  });
});
