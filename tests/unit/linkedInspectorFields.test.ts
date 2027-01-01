// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import {
  linkedFieldSelectors, linkedFieldsForHandle,
  linkedFieldsForMeasure,
  linkedFieldsForRotateHandle,
  linkedFieldsRule,
  focusLinkedField,
  isHandleClick,
  linkedFieldsShown,
  setLinkedFields,
} from "@/lib/linkedInspectorFields";
import { measureRuns, orientedMeasures } from "@/lib/orientedMeasures";

// The field on the right that belongs to a handle or measure in the view (Discussion #2219).
describe("linked inspector fields", () => {
  afterEach(() => {
    setLinkedFields("hover", []);
    setLinkedFields("drag", []);
    setLinkedFields("edit", []);
    document.body.innerHTML = "";
  });

  it("names the field each handle changes", () => {
    expect(linkedFieldsForHandle("scale", "near-left", "corner")).toEqual(["length", "width"]);
    expect(linkedFieldsForHandle("scale", "right-mid", "edge dark axis-x")).toEqual(["width"]);
    expect(linkedFieldsForHandle("scale", "far-mid", "edge dark axis-y")).toEqual(["length"]);
    expect(linkedFieldsForHandle("height", "height-top", "height-top axis-z")).toEqual(["height"]);
    // The dots have the value they set (gp33-87); a handle nobody knows has none.
    expect(linkedFieldsForHandle("height", "slope-end", "height-top slope-end")).toEqual(["slopeEnd"]);
    expect(linkedFieldsForHandle("height", "other", "height-top slope-end")).toEqual([]);
    // A bent tube's end: only the length of its own segment, never that of another one the panel shows (#2929).
    expect(linkedFieldsForHandle("height", "tube-end", "height-top slope-end tube-end tube-segment-1")).toEqual(["bentTubeSegmentLength:1"]);
    expect(linkedFieldSelectors("bentTubeSegmentLength:1")).toEqual(['.range-property[data-property="bentTubeSegmentLength"][data-target="segment 1"]']);
    expect(linkedFieldsForHandle("height", "tube-branch", "height-top slope-end tube-end")).toEqual(["channelBranchLength"]);
    expect(linkedFieldsForHandle("lift", "lift", "height-lift")).toEqual(["positionZ"]);
    expect(linkedFieldsForHandle("rotate", "rotate-right", "screen-right axis-y")).toEqual(["rotateY"]);
    expect(linkedFieldsForHandle("slide", "slide-x", "axis-x")).toEqual(["positionX"]);
    expect(linkedFieldsForHandle("slide", "slide-y", "axis-y")).toEqual(["positionY"]);
  });

  it("names the field of a measure and of a turn being typed", () => {
    expect(linkedFieldsForMeasure("width")).toEqual(["width"]);
    expect(linkedFieldsForMeasure("depth")).toEqual(["length"]);
    expect(linkedFieldsForMeasure("height")).toEqual(["height"]);
    expect(linkedFieldsForMeasure("elevation")).toEqual(["positionZ"]);
    expect(linkedFieldsForRotateHandle("rotate-left")).toEqual(["rotateX"]);
    expect(linkedFieldsForRotateHandle("rotate-bottom")).toEqual(["rotateZ"]);
  });

  it("frames what is typed before what is dragged before what is hovered, and nothing at the end", () => {
    setLinkedFields("hover", ["width"]);
    expect(linkedFieldsShown()).toEqual(["width"]);
    setLinkedFields("drag", ["height"]);
    expect(linkedFieldsShown()).toEqual(["height"]);
    setLinkedFields("edit", ["positionZ"]);
    expect(linkedFieldsShown()).toEqual(["positionZ"]);
    setLinkedFields("edit", []);
    setLinkedFields("drag", []);
    expect(linkedFieldsShown()).toEqual(["width"]);
    setLinkedFields("hover", []);
    expect(document.getElementById("linked-inspector-fields")?.textContent).toBe("");
  });

  it("writes one style rule for the fields' ids, so a panel drawn anew keeps the frame", () => {
    setLinkedFields("drag", ["length", "width"]);
    const rule = document.getElementById("linked-inspector-fields")?.textContent ?? "";
    expect(rule).toContain('.range-property[data-runs~="length"]');
    expect(rule).toContain('.range-property[data-runs~="width"]');
    expect(linkedFieldsRule(["positionX"])).toContain('.range-property[data-property="positionX"]');
    // A folded card shows no fields, so its header is framed instead.
    expect(rule).toContain('.property-card.collapsed > .property-card-header[data-linked-card="properties"]');
    expect(linkedFieldsRule(["positionZ"])).toContain('[data-linked-card="position"]');
    expect(linkedFieldsRule(["rotateX"])).toContain('[data-linked-card="rotation"]');
    expect(linkedFieldsRule([])).toBe("");
  });

  it("brings the field into view only when asked, and never focuses it", () => {
    document.body.innerHTML = '<label class="range-property" data-property="height" data-runs="height"><input /></label>';
    const field = document.querySelector<HTMLElement>("label")!;
    let scrolled = 0;
    field.scrollIntoView = () => { scrolled += 1; };
    setLinkedFields("hover", ["height"]);
    expect(scrolled).toBe(0);
    setLinkedFields("drag", ["height"], true);
    expect(scrolled).toBe(1);
    expect(document.activeElement).toBe(document.body);
  });
});

// A click on a handle hands the keys to its field on the right (Discussion #2231).
describe("a click on a handle focuses its field", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("tells a click from a drag", () => {
    expect(isHandleClick({ x: 10, y: 10, time: 0 }, { x: 12, y: 13, time: 200 })).toBe(true);
    expect(isHandleClick({ x: 10, y: 10, time: 0 }, { x: 20, y: 10, time: 200 })).toBe(false);
    expect(isHandleClick({ x: 10, y: 10, time: 0 }, { x: 10, y: 10, time: 900 })).toBe(false);
  });

  it("puts the cursor into the first field and leaves a missing or disabled one alone", () => {
    document.body.innerHTML = `
      <label class="range-property" data-property="height" data-runs="height"><span class="range-value-control"><input type="text" value="7.32"></span></label>
      <label class="range-property" data-property="width" data-runs="width"><span class="range-value-control"><input type="text" value="47.32" disabled></span></label>`;
    Element.prototype.scrollIntoView = () => {};
    expect(focusLinkedField(["height"])).toBe(true);
    expect((document.activeElement as HTMLInputElement).value).toBe("7.32");
    expect(focusLinkedField(["width"])).toBe(false);
    expect(focusLinkedField(["positionZ"])).toBe(false);
    expect(focusLinkedField([])).toBe(false);
  });
});

// A handle changes a direction of the scene and frames the field that runs in it (Discussion #2245).
describe("a size is found by the way it runs", () => {
  afterEach(() => {
    setLinkedFields("hover", []);
    setLinkedFields("drag", []);
    document.body.innerHTML = "";
  });

  // A cylinder's rows as the panel writes them, and a group's hole diameter that no handle changes.
  const panel = (diameterRuns: string, heightRuns: string) => `
    <label class="range-property" data-property="diameter" data-runs="${diameterRuns}"><span class="range-value-control"><input type="text" value="20"></span></label>
    <label class="range-property" data-property="height" data-runs="${heightRuns}"><span class="range-value-control"><input type="text" value="30"></span></label>
    <label class="range-property" data-property="diameter" id="hole"><span class="range-value-control"><input type="text" value="3"></span></label>`;
  const framedBy = (ids: Parameters<typeof linkedFieldsRule>[0]) =>
    [...document.querySelectorAll(linkedFieldsRule(ids).replace(/\s*\{[^}]*\}\s*$/, ""))].map((row) => row.id || row.getAttribute("data-property"));

  it("says which way each size runs: a diameter both ways across, a turned body by where its own measures point", () => {
    const upright = orientedMeasures({ rotation: 0, rotationX: 0, rotationZ: 0 });
    expect(measureRuns("diameter", upright)).toEqual(["width", "length"]);
    expect(measureRuns("outerDiameter", upright)).toEqual(["width", "length"]);
    expect(measureRuns("height", upright)).toEqual(["height"]);
    expect(measureRuns("sides", upright)).toEqual([]);
    // Laid on its side about X: the own height runs along Y, the round outline along X and up.
    const lying = orientedMeasures({ rotation: 0, rotationX: 90, rotationZ: 0 });
    expect(measureRuns("height", lying)).toEqual(["length"]);
    expect(measureRuns("diameter", lying).sort()).toEqual(["height", "width"]);
    // Turned some other way no direction fits: the own names stay.
    expect(measureRuns("height", orientedMeasures({ rotation: 0, rotationX: 30, rotationZ: 0 }))).toEqual(["height"]);
  });

  it("frames a standing cylinder's Diameter from an edge and a corner, its Height from the top", () => {
    document.body.innerHTML = panel("width length", "height");
    expect(framedBy(["width"])).toEqual(["diameter"]);
    expect(framedBy(["length", "width"])).toEqual(["diameter"]);
    expect(framedBy(["height"])).toEqual(["height"]);
  });

  it("frames a lying cylinder's length from the edge along it, its Diameter from the top", () => {
    document.body.innerHTML = panel("width height", "length");
    expect(framedBy(["length"])).toEqual(["height"]);
    expect(framedBy(["width"])).toEqual(["diameter"]);
    expect(framedBy(["height"])).toEqual(["diameter"]);
  });

  it("scrolls to the field and gives it the cursor on a click, though the shape has no Width", () => {
    document.body.innerHTML = panel("width length", "height");
    let scrolled = 0;
    Element.prototype.scrollIntoView = function scroll(this: Element) { if (this.getAttribute("data-property") === "diameter" && !this.id) scrolled += 1; };
    setLinkedFields("drag", ["length", "width"], true);
    expect(scrolled).toBe(1);
    Element.prototype.scrollIntoView = () => {};
    expect(focusLinkedField(["width"])).toBe(true);
    expect((document.activeElement as HTMLInputElement).value).toBe("20");
  });
});
