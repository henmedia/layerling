// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import {
  linkedFieldsForHandle,
  linkedFieldsForMeasure,
  linkedFieldsForRotateHandle,
  linkedFieldsRule,
  focusLinkedField,
  isHandleClick,
  linkedFieldsShown,
  setLinkedFields,
} from "@/lib/linkedInspectorFields";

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
    expect(linkedFieldsForHandle("height", "slope-end", "height-top slope-end")).toEqual([]);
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
    expect(rule).toContain('.range-property[data-property="length"]');
    expect(rule).toContain('.range-property[data-property="width"]');
    // A folded card shows no fields, so its header is framed instead.
    expect(rule).toContain('.property-card.collapsed > .property-card-header[data-linked-card="properties"]');
    expect(linkedFieldsRule(["positionZ"])).toContain('[data-linked-card="position"]');
    expect(linkedFieldsRule(["rotateX"])).toContain('[data-linked-card="rotation"]');
    expect(linkedFieldsRule([])).toBe("");
  });

  it("brings the field into view only when asked, and never focuses it", () => {
    document.body.innerHTML = '<label class="range-property" data-property="height"><input /></label>';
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
      <label class="range-property" data-property="height"><span class="range-value-control"><input type="text" value="7.32"></span></label>
      <label class="range-property" data-property="width"><span class="range-value-control"><input type="text" value="47.32" disabled></span></label>`;
    Element.prototype.scrollIntoView = () => {};
    expect(focusLinkedField(["height"])).toBe(true);
    expect((document.activeElement as HTMLInputElement).value).toBe("7.32");
    expect(focusLinkedField(["width"])).toBe(false);
    expect(focusLinkedField(["positionZ"])).toBe(false);
    expect(focusLinkedField([])).toBe(false);
  });
});
