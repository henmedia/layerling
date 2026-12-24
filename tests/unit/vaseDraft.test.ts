// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { applyVaseChange, applyVaseDrawing, beginVaseDraft, dropVases, finishVases, forgetVases, useVaseSteps } from "@/lib/vaseDraft";
import { normalizeVaseSettings, vaseDraftBuild, vaseSettingsInFrame } from "@/lib/vaseSettings";
import { createVaseGeometry, fittedVaseMesh, vaseDrawingSettings, vaseShapePatch } from "@/lib/vaseShape";

/*
 * A vase while a value of it is held in its panel (lib/vaseDraft.ts): its body is built coarse, as the Draft detail
 * builds it, for the 3D view alone, and in the vase's own detail when the hold is over. The settings are never touched
 * by that. (No worker here: a body is built at once.)
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** What the 3D view lays over the design now. */
let steps: ReturnType<typeof useVaseSteps> = new Map();
const root = createRoot(document.createElement("div"));
const View = () => {
  steps = useVaseSteps();
  return null;
};
beforeEach(() => act(() => root.render(createElement(View))));
afterEach(() => {
  act(() => forgetVases());
  expect(steps.size).toBe(0);
});

type Patch = ReturnType<typeof vaseShapePatch>;

const frame = (id: string) => ({ id, width: 90, depth: 90, height: 180 });
const triangles = (id: string | undefined, vase: unknown) => fittedVaseMesh({ id, width: 90, depth: 90, height: 180, vase }).triangleCount;

describe("a vase while a value is held", () => {
  it("is built in its own detail where nothing is held, and the change is handed on once", () => {
    const vase = normalizeVaseSettings({ effect: "waben", reliefDepth: 2 });
    const updates: Patch[] = [];
    applyVaseChange(frame("a"), vase, (patch) => updates.push(patch));
    expect(updates).toHaveLength(1);
    expect(updates[0].vase).toBe(vase);
    expect(vaseDraftBuild("a")).toBe(false);
  }, 60000);

  it("is shown coarse once it is changed in a hold, and handed on in full when the hold is over - the one update", () => {
    const vase = normalizeVaseSettings({ effect: "waben", reliefDepth: 2.5 });
    const full = triangles(undefined, vase);
    const updates: Patch[] = [];
    let released = 0;
    const hold = beginVaseDraft("b", () => {
      released += 1;
    });
    // Taken hold of, but nothing changed yet: still the full body.
    expect(vaseDraftBuild("b")).toBe(false);
    act(() => applyVaseChange(frame("b"), vase, (patch) => updates.push(patch)));
    expect(vaseDraftBuild("b")).toBe(true);
    expect(updates).toHaveLength(0);
    // The settings say what they said: only the body is the coarse one, and only for this vase.
    expect([...steps.keys(), steps.get("b")!.vase.quality]).toEqual(["b", "standard"]);
    expect(triangles("b", vase)).toBeLessThan(full / 2);
    expect(triangles("other", vase)).toBe(full);
    expect(released).toBe(0);
    act(() => hold.end());
    expect(released).toBe(1);
    expect([vaseDraftBuild("b"), steps.size]).toEqual([false, 0]);
    expect(updates).toHaveLength(1);
    expect(updates[0].vase).toBe(vase);
    expect(triangles("b", vase)).toBe(full);
  }, 60000);

  it("is left alone where everything but this vase is finished", () => {
    const updates: Patch[] = [];
    const hold = beginVaseDraft("but", () => {});
    applyVaseChange(frame("but"), normalizeVaseSettings({ effect: "waben", reliefDepth: 3 }), (patch) => updates.push(patch));
    expect(finishVases("but", true)).toBe(false);
    expect([hold.live(), vaseDraftBuild("but"), updates.length]).toEqual([true, true, 0]);
    hold.end();
    expect([vaseDraftBuild("but"), updates.length]).toEqual([false, 1]);
  }, 60000);

  it.each(["taken back", "a body that cannot be built", "a change the editor refuses"])("%s: nothing is left in the view, and nothing held", (what) => {
    const hold = beginVaseDraft("g", () => {});
    act(() => applyVaseChange(frame("g"), normalizeVaseSettings({ effect: "waben", reliefDepth: 3.25 }), () => {
      if (what === "a change the editor refuses") throw new Error("refused");
    }));
    expect(steps.size).toBe(1);
    if (what === "taken back") act(() => dropVases());
    else if (what === "a change the editor refuses") expect(() => act(() => hold.end())).toThrow("refused");
    else {
      const broken = Object.defineProperty({ ...normalizeVaseSettings({}) }, "quality", { get: () => { throw new Error("no body"); } });
      expect(() => act(() => applyVaseChange(frame("g"), broken, () => {}))).toThrow("no body");
    }
    act(() => { try { finishVases(undefined, true); } catch { /* It says so, and is done with. */ } });
    expect([steps.size, vaseDraftBuild("g"), hold.live() && what !== "taken back"]).toEqual([0, false, false]);
  }, 60000);

  it("a hold in which nothing is changed is over at once, and never coarse", () => {
    let released = 0;
    const hold = beginVaseDraft("c", () => {
      released += 1;
    });
    hold.end();
    expect(released).toBe(1);
    expect(vaseDraftBuild("c")).toBe(false);
    // Letting go twice is harmless: it is over once.
    hold.end();
    expect(released).toBe(1);
  });

  it.each(["let go", "the design left"])("%s: told as over before the full body is handed on, so that body is the step", (way) => {
    const vase = normalizeVaseSettings({ effect: "waben", reliefDepth: 2.75 });
    const order: string[] = [];
    const hold = beginVaseDraft("f", () => order.push("over"));
    expect(finishVases(undefined, true)).toBe(false);
    expect(hold.live()).toBe(true);
    applyVaseChange(frame("f"), vase, () => order.push(vaseDraftBuild("f") ? "coarse" : "full"));
    if (way === "let go") hold.end();
    else {
      // What only builds on the vase leaves one still held alone.
      expect(finishVases()).toBe(false);
      expect(finishVases(undefined, true)).toBe(true);
    }
    expect([order, hold.live()]).toEqual([["over", "full"], false]);
  }, 60000);

  it("a change on the board that is no drag, while a field of the panel holds the vase: both are handed on", () => {
    const updates: Patch[] = [];
    let released = 0;
    const hold = beginVaseDraft("h", () => { released += 1; });
    const vase = normalizeVaseSettings({ section: "vieleck", polySides: 7 });
    act(() => applyVaseChange(frame("h"), vase, (patch) => updates.push(patch)));
    const drawing = { ...vaseDrawingSettings({ ...frame("h"), vase }), height: 230 };
    act(() => applyVaseDrawing({ id: "h", vase }, drawing, (patch) => updates.push(patch), true));
    expect([hold.live(), released, steps.size, updates.length, updates[0].vase.polySides]).toEqual([false, 1, 0, 1, 7]);
    expect(updates[0].height).toBeCloseTo(230, 3);
  }, 60000);

  it("a change to another vase than the one held is built in full", () => {
    const vase = normalizeVaseSettings({ effect: "waben", reliefDepth: 3 });
    const hold = beginVaseDraft("d", () => {});
    applyVaseChange(frame("e"), vase, () => {});
    expect(vaseDraftBuild("e")).toBe(false);
    expect(vaseDraftBuild("d")).toBe(false);
    hold.end();
  }, 60000);

  it("is drawn as it is printed in vase mode - one thin wall, open at the top - while its body stays the solid", () => {
    const frame = { width: 90, depth: 90, height: 180 };
    const topFaces = (geometry: { getAttribute: (name: string) => { count: number; getY: (index: number) => number } }) => {
      const position = geometry.getAttribute("position");
      let count = 0;
      for (let i = 0; i < position.count; i += 3) if (position.getY(i) > 179.99 && position.getY(i + 1) > 179.99 && position.getY(i + 2) > 179.99) count += 1;
      return count;
    };
    const bottomFaces = (geometry: { getAttribute: (name: string) => { count: number; getY: (index: number) => number } }) => {
      const position = geometry.getAttribute("position");
      let count = 0;
      for (let i = 0; i < position.count; i += 3) if (position.getY(i) < 0.01 && position.getY(i + 1) < 0.01 && position.getY(i + 2) < 0.01) count += 1;
      return count;
    };
    const solid = normalizeVaseSettings({ quality: "entwurf", printView: "nein" });
    const printed = normalizeVaseSettings({ quality: "entwurf" });
    expect(printed.printView).toBe("ja");
    const asSolid = createVaseGeometry({ ...frame, vase: solid });
    const asPrinted = createVaseGeometry({ ...frame, vase: printed });
    // The solid has its lid; drawn as printed the lid is gone and every other face is there as it was.
    const lid = topFaces(asSolid);
    expect(lid).toBeGreaterThan(8);
    expect(topFaces(asPrinted)).toBe(0);
    expect(asPrinted.getAttribute("position").count).toBe(asSolid.getAttribute("position").count - lid * 3);
    expect(bottomFaces(asPrinted)).toBeGreaterThan(0);
    // The body itself is the same solid either way: what is exported and checked.
    expect(fittedVaseMesh({ ...frame, vase: printed }).triangleCount).toBe(fittedVaseMesh({ ...frame, vase: solid }).triangleCount);
    // A shade on a base is printed without bottom layers: open below, too.
    expect(bottomFaces(createVaseGeometry({ ...frame, vase: normalizeVaseSettings({ quality: "entwurf", lamp: "sockel" }) }))).toBe(0);
    // A vase with a real wall is drawn as it is.
    const hollow = normalizeVaseSettings({ quality: "entwurf", body: "hohl" });
    expect(createVaseGeometry({ ...frame, vase: hollow }).getAttribute("position").count).toBe(fittedVaseMesh({ ...frame, vase: hollow }).triangleCount * 3);
    expect(normalizeVaseSettings({ printView: "vielleicht" }).printView).toBe("ja");
  }, 60000);

  it("coarse is the Draft detail whatever the vase's own is", () => {
    const fine = normalizeVaseSettings({ quality: "fein" });
    expect(vaseSettingsInFrame(fine, 90, 90, 180).quality).toBe("fein");
    expect(vaseSettingsInFrame(fine, 90, 90, 180, true).quality).toBe("entwurf");
  });
});
