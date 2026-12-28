import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ShellPanel } from "@/components/workplane/ShellPanel";
import { laidTurned, restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { normalizeShellClearance, shellClearanceSides, shellInwardThickness, shellOutwardGrowth } from "@/lib/shellLimits";
import { shellPreviewKey } from "@/lib/shellPreview";
import { hollowStretchSincePicture, shellRebuildReference, shellSizingBody } from "@/lib/workplaneShapes";
import { lidNeckFitPatch } from "@/lib/lidTool";
import { readFileSync } from "node:fs";
import type { ShellSide, WorkplaneShape } from "@/types/layerling";

// Discussion #2753: Hollow with the wall outward, and the box extras folded away.
const frame = (width: number, depth: number, height: number, elevation: number) => ({ x: 0, z: 0, elevation, width, depth, height, rotation: 0, rotationX: 0, rotationZ: 0, mirrorX: false, mirrorY: false, mirrorZ: false });

describe("a wall grown outward", () => {
  it("adds one wall for each closed side", () => {
    expect(shellOutwardGrowth({ amount: 2, openings: "top", shellOutward: true })).toEqual({ x: 4, y: 2, z: 4 });
    expect(shellOutwardGrowth({ amount: 2, openings: ["left", "right", "front"], shellOutward: true })).toEqual({ x: 0, y: 4, z: 2 });
    expect(shellOutwardGrowth({ amount: 2, openings: "none" })).toEqual({ x: 0, y: 0, z: 0 });
  });

  it("adds the clearance on every closed side but the bottom (Discussion #3125)", () => {
    const growth = (openings: "top" | "none" | "bottom" | ShellSide[], shellOutward = true) => shellOutwardGrowth({ amount: 2, openings, shellOutward, shellClearance: 0.3 });
    expect(growth("top")).toEqual({ x: 4.6, y: 2, z: 4.6 });
    expect(growth("none")).toEqual({ x: 4.6, y: 4.3, z: 4.6 });
    expect(growth("bottom")).toEqual({ x: 4.6, y: 2.3, z: 4.6 });
    expect(growth(["top", "front"])).toEqual({ x: 4.6, y: 2, z: 2.3 });
    expect(growth("none", false)).toEqual({ x: 0, y: 0, z: 0 });
    expect(shellClearanceSides(["top", "front"])).toEqual(["back", "left", "right"]);
    expect(shellClearanceSides(["top", "front", "back", "left", "right"])).toEqual([]);
    expect([undefined, Number.NaN, -1, 0.25, 99].map(normalizeShellClearance)).toEqual([0, 0, 0, 0.25, 10]);
  });

  it("gives the same cavity back however often the body is resized and hollowed again (Discussion #3125)", () => {
    // What the editor does over and over: the size asked for less walls and room is the body, which grows by the same again.
    let seed = 7;
    const random = (from: number, to: number) => { seed = (seed * 16807) % 2147483647; return from + (seed / 2147483647) * (to - from); };
    const openings = ["top", "none", "bottom", ["front"], ["top", "left"]] as const;
    for (let run = 0; run < 60; run += 1) {
      const feature = { kind: "shell" as const, amount: random(0.4, 6), edgeCount: 0, openings: openings[run % openings.length] as "top", shellOutward: true, shellClearance: random(0.05, 3) };
      const growth = shellOutwardGrowth(feature);
      let inner = [random(5, 90), random(5, 90), random(5, 90)];
      const holder = (size: number[]) => {
        const [width, height, depth] = [size[0] + growth.x, size[1] + growth.y, size[2] + growth.z];
        const before = { id: "a", kind: "box", name: "Box", x: 0, z: 0, elevation: 0, width: size[0], depth: size[2], height: size[1], size: size[0], rotation: 0, color: "#fff" };
        const entry = { id: "h", createdAt: 1, feature, before, appliedFrame: frame(width, depth, height, -feature.amount) };
        return { ...before, kind: "mesh", importedMesh: { vertices: [], faces: [] }, width, depth, height, size: width, elevation: -feature.amount, edgeTreatments: [feature], edgeTreatmentHistory: [entry] } as unknown as WorkplaneShape;
      };
      for (let step = 0; step < 12; step += 1) {
        const body = holder(inner);
        const sizing = shellSizingBody(body);
        [sizing.width!, sizing.height, sizing.depth!].forEach((value, axis) => expect(value).toBeCloseTo(inner[axis], 6));
        const add = [random(-3, 20), random(-3, 20), random(-3, 20)];
        const pulled = { ...body, width: body.width! + add[0], height: body.height + add[1], depth: body.depth! + add[2] };
        const back = restoreShapeBeforeEdgeTreatment(pulled, body.edgeTreatmentHistory![0]);
        const wanted = inner.map((value, axis) => value + add[axis]);
        if (wanted.some((value) => value < 1)) break;
        // Sizes are kept to a hundredth.
        [back.width!, back.height, back.depth!].forEach((value, axis) => expect(Math.abs(value - wanted[axis])).toBeLessThan(0.011));
        inner = [back.width!, back.height, back.depth!];
      }
    }
  });

  it("stretches only the cavity when the body is resized, so it comes out the size asked for", () => {
    const before = { id: "a", kind: "box", name: "Box", x: 0, z: 0, elevation: 0, width: 40, depth: 30, height: 20, size: 40, rotation: 0, color: "#fff" } as unknown as WorkplaneShape;
    const entry = { id: "h", createdAt: 1, feature: { kind: "shell" as const, amount: 2, edgeCount: 0, openings: "top" as const, shellOutward: true }, before, appliedFrame: frame(44, 34, 22, -2) };
    const pulled = { ...before, width: 54, depth: 34, height: 32, size: 54, elevation: -2, edgeTreatmentHistory: [entry] } as WorkplaneShape;
    const stretch = hollowStretchSincePicture(pulled, entry);
    expect(stretch.x * 40 + 4).toBeCloseTo(54, 6);
    expect(stretch.z).toBeCloseTo(1, 6);
    expect(stretch.height * 20 + 2).toBeCloseTo(32, 6);
    const restored = restoreShapeBeforeEdgeTreatment(pulled, entry);
    expect([restored.width, restored.depth, restored.height]).toEqual([50, 30, 30]);
    // The cavity still stands one wall above the underside.
    expect(restored.elevation).toBeCloseTo(0, 6);
  });

  const hollowed = (kind: string, inner: number[], wall: number) => {
    const [width, depth, height] = inner;
    const before = { id: "a", kind, name: "Body", x: 0, z: 0, elevation: 0, width, depth, height, size: width, rotation: 0, color: "#fff" } as unknown as WorkplaneShape;
    const entry = { id: "h", createdAt: 1, feature: { kind: "shell" as const, amount: wall, edgeCount: 0, openings: "top" as const, shellOutward: true }, before, appliedFrame: frame(width + 2 * wall, depth + 2 * wall, height + wall, -wall) };
    return { ...before, kind: "mesh", importedMesh: { vertices: [], faces: [] }, width: width + 2 * wall, depth: depth + 2 * wall, height: height + wall, size: width + 2 * wall, elevation: -wall, edgeTreatments: [entry.feature], edgeTreatmentHistory: [entry] } as unknown as WorkplaneShape;
  };

  it("takes the limits from the cavity when the body goes back to walls inward (Antigravity, round 1)", () => {
    const sizing = shellSizingBody(hollowed("box", [20, 20, 20], 12));
    expect([sizing.width, sizing.depth, sizing.height]).toEqual([20, 20, 20]);
    expect(shellInwardThickness(12, 10)).toBe(2);
    expect(shellInwardThickness(3, 10)).toBe(3);
    expect(shellInwardThickness(3, 2)).toBe(0.8);
    const plain = { kind: "box", width: 20, depth: 20, height: 20 } as unknown as WorkplaneShape;
    expect(shellSizingBody(plain)).toBe(plain);
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    expect(editor).toContain("outward ? Math.min(current.thickness, MAX_SHELL_OUTWARD_WALL)");
  });

  it("takes that size in the body's own frame when the body was turned before it was hollowed (Antigravity, round 2)", () => {
    // 40 wide and 30 deep, turned by 90 degrees: the hollowed mesh has its cavity 30 wide and 40 deep, its own rotation 0.
    const turned = (kind: string, before: number[], rotation: Partial<WorkplaneShape>, outer: number[], wall: number) => {
      const body = hollowed(kind, before, wall);
      const entry = { ...body.edgeTreatmentHistory![0], before: { ...body.edgeTreatmentHistory![0].before, ...rotation }, appliedFrame: frame(outer[0], outer[1], outer[2], -wall) };
      return { ...body, width: outer[0], depth: outer[1], height: outer[2], size: outer[0], edgeTreatmentHistory: [entry] } as unknown as WorkplaneShape;
    };
    const size = (shape: WorkplaneShape) => { const s = shellSizingBody(shape); return [s.width, s.depth, s.height]; };
    expect(size(turned("box", [40, 30, 20], { rotation: 90 }, [40, 50, 25], 5))).toEqual([30, 40, 20]);
    expect(size(turned("box", [40, 80, 10], { rotationX: 90 }, [56, 26, 88], 8))).toEqual([40, 10, 80]);
    expect(lidNeckFitPatch(turned("ellipse", [30, 10, 30], { rotation: 90 }, [40, 60, 45], 15), "pco1881")).toBeNull();
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    expect(editor).toContain("shellGridEstimate(shapeWidth(inner), shapeDepth(inner), thickness).max");
  });

  it("follows a turn a fillet laid after the hollowing took into its mesh (Antigravity, round 3)", () => {
    const withFillet = (inner: number[], wall: number, openings: "top" | ShellSide[], outer: number[], turn: Partial<WorkplaneShape>, now: number[]) => {
      const body = hollowed("box", inner, wall);
      const entry = { ...body.edgeTreatmentHistory![0], feature: { ...body.edgeTreatmentHistory![0].feature, openings }, appliedFrame: frame(outer[0], outer[1], outer[2], 0) };
      const size = { width: outer[0], depth: outer[1], height: outer[2] };
      const fillet = { id: "f", createdAt: 2, feature: { kind: "fillet" as const, amount: 1, edgeCount: 1, edgeIds: ["e1"] }, before: { ...body, ...size, ...turn, edgeTreatmentHistory: [entry] }, appliedFrame: frame(now[0], now[1], now[2], 0) };
      return { ...body, width: now[0], depth: now[1], height: now[2], edgeTreatments: [entry.feature, fillet.feature], edgeTreatmentHistory: [entry, fillet] } as unknown as WorkplaneShape;
    };
    const size = (shape: WorkplaneShape) => { const s = shellSizingBody(shape); return [s.width, s.depth, s.height]; };
    expect(size(withFillet([30, 30, 10], 15, "top", [60, 60, 25], { rotationX: 90 }, [60, 25, 60]))).toEqual([30, 10, 30]);
    expect(size(withFillet([25, 10, 30], 15, ["left"], [40, 40, 60], { rotation: 90 }, [40, 40, 60]))).toEqual([10, 25, 30]);
    expect(size(withFillet([30, 30, 10], 15, "top", [60, 60, 25], {}, [60, 60, 25]))).toEqual([30, 30, 10]);
  });

  it("stretches the right axis after such a fillet, and comes back to the cavity at its new size (Antigravity, round 4)", () => {
    const body = hollowed("box", [30, 30, 10], 15);
    const entry = { ...body.edgeTreatmentHistory![0], appliedFrame: frame(60, 60, 25, 0) };
    const tipped = { ...body, width: 60, depth: 60, height: 25, elevation: 0, rotationX: 90, edgeTreatmentHistory: [entry] };
    const fillet = { id: "f", createdAt: 2, feature: { kind: "fillet" as const, amount: 1, edgeCount: 1, edgeIds: ["e1"] }, before: tipped, appliedFrame: frame(60, 25, 60, 0) };
    // Tipped on its side it is 25 deep; pulled to 35, the cavity's height goes from 10 to 20.
    const pulled = { ...body, width: 60, depth: 35, height: 60, elevation: 0, edgeTreatments: [entry.feature, fillet.feature], edgeTreatmentHistory: [entry, fillet] } as unknown as WorkplaneShape;
    const reference = shellRebuildReference(pulled, entry);
    const stretch = hollowStretchSincePicture(pulled, reference);
    expect([stretch.x, stretch.z, stretch.height].map((value) => Number(value.toFixed(6)))).toEqual([1, 1, 2]);
    const before = restoreShapeBeforeEdgeTreatment(pulled, reference);
    expect([before.width, before.depth, before.height].map((value) => Number(value!.toFixed(6)))).toEqual([30, 30, 20]);
    // The editor takes such a fillet off first, so the body is hollowed again in its own pose and the open side stays (inward too).
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    expect(editor).toContain("edgeTreatmentsAfterShell(stale)?.some(laidTurned)");
  });

  it("takes a fillet laid on a mirrored body off as one laid on a turned one (Antigravity, round 5)", () => {
    const body = hollowed("box", [30, 30, 10], 2);
    const laid = (before: Partial<WorkplaneShape>) => laidTurned({ id: "f", createdAt: 2, feature: { kind: "fillet", amount: 1, edgeCount: 1, edgeIds: ["e1"] }, before: { ...body, ...before }, appliedFrame: frame(34, 34, 12, 0) } as never);
    expect([laid({}), laid({ mirrorX: true }), laid({ mirrorZ: true }), laid({ rotation: 90 })]).toEqual([false, true, true, true]);
  });

  it("comes back turned and mirrored in the order it was done: turned, filleted, mirrored, filleted (Antigravity, round 6)", () => {
    const start = { ...hollowed("box", [30, 15, 20], 2), width: 30, depth: 15, height: 20, elevation: 0, edgeTreatments: undefined, edgeTreatmentHistory: undefined } as unknown as WorkplaneShape;
    const step = (id: string, before: WorkplaneShape, applied: ReturnType<typeof frame>) => ({ id, createdAt: 1, feature: { kind: "fillet" as const, amount: 1, edgeCount: 1, edgeIds: ["e1"] }, before, appliedFrame: applied });
    const first = step("f1", { ...start, rotation: 90 }, frame(15, 30, 20, 0));
    const once = { ...start, width: 15, depth: 30, edgeTreatments: [first.feature], edgeTreatmentHistory: [first] } as unknown as WorkplaneShape;
    const second = step("f2", { ...once, mirrorX: true }, frame(15, 30, 20, 0));
    const twice = { ...once, edgeTreatments: [first.feature, second.feature], edgeTreatmentHistory: [first, second] } as unknown as WorkplaneShape;
    const back = restoreShapeBeforeEdgeTreatment(twice, first);
    // Mirrored along x after a turn of 90: the same as mirrored first and turned by 270, not by 90.
    expect([Math.round(((back.rotation ?? 0) % 360 + 360) % 360), Boolean(back.mirrorX), back.width, back.depth]).toEqual([270, true, 30, 15]);
    // Only turned further, the angles are added as before.
    expect(restoreShapeBeforeEdgeTreatment({ ...once, rotation: 300 }, first).rotation).toBe(30);
  });

  it("comes back in its cavity when the hollowing is taken off a body mirrored or turned since (Antigravity, round 7)", () => {
    // A 30 x 20 x 10 box open to the left: the wall on the right moves the middle from 0 to 1.
    const body = hollowed("box", [30, 20, 10], 2);
    const entry = { ...body.edgeTreatmentHistory![0], before: { ...body.edgeTreatmentHistory![0].before, x: 0, z: 0, elevation: 0 }, appliedFrame: { ...frame(32, 24, 14, 0), x: 1, z: 0, elevation: -2 } };
    const now = { ...body, x: 1, z: 0, elevation: -2, width: 32, depth: 24, height: 14, edgeTreatmentHistory: [entry] } as unknown as WorkplaneShape;
    const place = (change: Partial<WorkplaneShape>) => {
      const back = restoreShapeBeforeEdgeTreatment({ ...now, ...change }, entry);
      return [back.x, back.z, back.elevation ?? 0].map((value) => Number(value.toFixed(4)) + 0);
    };
    expect(place({})).toEqual([0, 0, 0]);
    expect(place({ mirrorX: true })).toEqual([2, 0, 0]);
    expect(place({ rotation: 90 })).toEqual([1, 1, 0]);
    expect(place({ x: 11, mirrorX: true })).toEqual([12, 0, 0]);
  });

  it("offers no neck fit where the walls alone are wider than the neck (Antigravity, round 1)", () => {
    expect(lidNeckFitPatch(hollowed("cylinder", [10, 10, 30], 15), "pco1881")).toBeNull();
    expect(lidNeckFitPatch(hollowed("cylinder", [10, 10, 30], 2), "pco1881")).not.toBeNull();
  });

  it("has a preview of its own", () => {
    const settings = { thickness: 2, openings: "top", edges: "sharp" };
    expect(shellPreviewKey("body", { ...settings, outward: true })).not.toBe(shellPreviewKey("body", settings));
  });
});

describe("the Hollow panel", () => {
  const noop = () => undefined;
  const panel = (extra: Record<string, unknown>) => renderToStaticMarkup(createElement(ShellPanel, {
    targetName: "Box", thickness: 2, maxThickness: 10, openings: "top", edges: "round", stack: 0, stackOffered: true, gridCells: 0, gridFit: false, gridMagnets: false, gridScrews: false, gridMax: 1, gridColumns: 1, gridRows: 1,
    dividers: null, shelf: 0, shelfHeight: 20, shelfOffered: true, workspace: DEFAULT_WORKPLANE_WORKSPACE, busy: false, error: null, appliedFeatureCount: 0, reversibleFeatureCount: 0, historyOptions: [],
    onOutwardChange: noop, onThicknessChange: noop, onOpeningsChange: noop, onEdgesChange: noop, onStackChange: noop, onGridChange: noop, onGridSize: noop, onDividersChange: noop, onShelfChange: noop, onShelfHeightChange: noop, onApply: noop, onCancel: noop,
    ...extra,
  } as unknown as Parameters<typeof ShellPanel>[0]));
  const extras = (markup: string) => /<details[^>]*data-testid="shell-extras"[^>]*>/.exec(markup)?.[0] ?? null;

  it("folds the box extras away until one is in use", () => {
    expect(extras(panel({}))).not.toContain("open");
    for (const used of [{ stack: 3 }, { gridCells: 1 }, { shelf: 2 }, { dividers: { x: 1, z: 0 } }]) expect(extras(panel(used))).toContain("open");
  });

  it("offers no box extras with the wall outward", () => {
    const markup = panel({ outward: true, stackOffered: false, shelfOffered: false, openings: ["top", "front"] });
    expect(extras(markup)).toBeNull();
    expect(markup).not.toContain("shell-drawer");
  });

  it("names what the folded box extras hold, for the open sides at hand (forum, DS3003)", () => {
    const inside = (markup: string) => /shell-extras-inside">([^<]*)</.exec(markup)?.[1] ?? null;
    expect(inside(panel({}))).toBe("Dividers · Stackable · Gridfinity floor · Shelf ledge");
    expect(inside(panel({ stackOffered: false, openings: ["front"] }))).toBe("Shelf ledge · Loose tray without dividers");
    expect(inside(panel({ stack: 3 }))).toBeNull();
  });

  it("opens the box extras again once they were unfolded by hand", () => {
    const withStorage = (stored: string | null) => {
      vi.stubGlobal("window", { localStorage: { getItem: (key: string) => (key === "layerling.editor.hollowExtrasOpen" ? stored : null) } });
      try {
        return extras(panel({}));
      } finally {
        vi.unstubAllGlobals();
      }
    };
    expect(withStorage("true")).toContain("open");
    expect(withStorage("false")).not.toContain("open");
    expect(withStorage(null)).not.toContain("open");
  });

  it("says with the wall outward why there are no box extras, where the open sides would allow some (forum, Horstelix)", () => {
    const outward = (openings: unknown) => panel({ outward: true, stackOffered: false, shelfOffered: false, openings });
    expect(outward("top")).toContain("shell-extras-inward-only");
    expect(outward("top")).toContain("Only with the direction “Inward”");
    expect(outward("none")).not.toContain("shell-extras-inward-only");
    expect(panel({})).not.toContain("shell-extras-inward-only");
  });
});
