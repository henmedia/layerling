// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { AttachmentsPanel } from "@/components/workplane/AttachmentsPanel";
import { placeRecutGroup } from "@/lib/groupThreadRecut";
import { projectAttachmentFromBytes, type ProjectAttachment } from "@/lib/projectAttachments";
import { expandSvgUseElements, parseSvgForImport } from "@/lib/svgImport";
import { cloneWorkplaneShapesWithFreshIds } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 30, part F.
 * #15: two name clashes answered quickly - the second answer overwrote the first change; a refused file left the queue.
 * #16: a pin made before its bodies were grouped and ungrouped was dropped on the copies.
 * #17: <use> expansion: path commands not counted again, a symbol's viewBox not fitted, units on x/y ignored.
 * #18: a group cut again for its thread lost its links, finish and folder.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  document.body.innerHTML = "";
});

const SVG_NS = 'xmlns="http://www.w3.org/2000/svg"';

function box(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "b", name: "Box", kind: "box", color: "#888888", x: 0, z: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, ...overrides } as WorkplaneShape;
}

describe("#16 pinned selections of ungrouped bodies on the copies", () => {
  it("finds the bodies by base, as the original's pin does", () => {
    const pin = { key: "a|b", ids: ["a", "b"], axes: ["x"] } as unknown as NonNullable<WorkplaneShape["pinnedSelections"]>[number];
    const a = box({ id: "a-ungroup-1111", pinnedSelections: [pin] });
    const b = box({ id: "b-ungroup-2222", pinnedSelections: [pin] });
    const [copyA, copyB] = cloneWorkplaneShapesWithFreshIds([a, b], "copy");
    const members = [copyA.id, copyB.id].sort();
    expect(copyA.pinnedSelections).toEqual([{ ...pin, key: members.join("|"), ids: members }]);
    expect(copyB.pinnedSelections?.[0]?.ids).toEqual(members);
  });

  it("still drops a pin whose other body is not copied", () => {
    const pin = { key: "a|b", ids: ["a", "b"], axes: ["x"] } as unknown as NonNullable<WorkplaneShape["pinnedSelections"]>[number];
    const [copy] = cloneWorkplaneShapesWithFreshIds([box({ id: "a-ungroup-1111", pinnedSelections: [pin] })], "copy");
    expect(copy.pinnedSelections).toBeUndefined();
  });

  it("does not take a bore for the body by base", () => {
    const pin = { key: "a|c", ids: ["a", "c"], axes: ["x"] } as unknown as NonNullable<WorkplaneShape["pinnedSelections"]>[number];
    const [copy] = cloneWorkplaneShapesWithFreshIds([box({ id: "c", pinnedSelections: [pin] }), box({ id: "a-bore-3333" })], "copy");
    expect(copy.pinnedSelections).toBeUndefined();
  });
});

describe("#17 <use> expansion", () => {
  it("counts the path commands again after the uses are put in place", () => {
    const d = `M0 0${" L1 1".repeat(30_000)}Z`;
    const source = `<svg ${SVG_NS}><defs><path id="p" d="${d}"/></defs><use href="#p"/><use href="#p" x="5"/></svg>`;
    expect(() => parseSvgForImport(source)).toThrow(/too many path commands/);
  });

  it("fits a symbol's viewBox into the use's width and height", () => {
    const source = `<svg ${SVG_NS}><symbol id="s" viewBox="0 0 512 512"><rect width="512" height="512" fill="#000"/></symbol><use href="#s" width="24" height="24"/></svg>`;
    const parsed = parseSvgForImport(source);
    const points = parsed.paths.flatMap((path) => path.subPaths.flatMap((sub) => sub.getPoints()));
    expect(Math.max(...points.map((p) => p.x))).toBeCloseTo(24, 5);
    expect(Math.max(...points.map((p) => p.y))).toBeCloseTo(24, 5);
  });

  it("centres a viewBox of another shape (xMidYMid meet) and honours none", () => {
    const meet = expandSvgUseElements(`<svg ${SVG_NS}><symbol id="s" viewBox="10 0 100 50"><rect width="1" height="1"/></symbol><use href="#s" width="100" height="100"/></svg>`);
    expect(meet).toContain("translate(-10 25) scale(1 1)");
    const none = expandSvgUseElements(`<svg ${SVG_NS}><symbol id="s" viewBox="0 0 100 50" preserveAspectRatio="none"><rect width="1" height="1"/></symbol><use href="#s" width="100" height="100"/></svg>`);
    expect(none).toContain("translate(0 0) scale(1 2)");
  });

  it("leaves a symbol without a box as it was drawn", () => {
    const out = expandSvgUseElements(`<svg ${SVG_NS}><symbol id="s" viewBox="0 0 512 512"><rect width="1" height="1"/></symbol><use href="#s"/></svg>`);
    expect(out).not.toContain("scale(");
  });

  it("reads units on the use's x and y at 96 DPI (and legacy 90 DPI for saved designs)", () => {
    const svg = `<svg ${SVG_NS}><defs><rect id="r" width="1" height="1"/></defs><use href="#r" x="25.4mm" y="1in"/></svg>`;
    expect(expandSvgUseElements(svg)).toContain("translate(96 96)");
    expect(expandSvgUseElements(svg, { legacyMarkup: true })).toContain("translate(90 90)");
  });
});

describe("#18 a group cut again for its thread keeps its links and folder", () => {
  it("takes lidFor, insertFor, moldOf, the finish and the folder from the original", () => {
    const original = box({
      id: "g",
      groupOperation: "group",
      groupedShapes: [box({ id: "p1" }), box({ id: "p2", kind: "thread" as WorkplaneShape["kind"] })],
      lidFor: { body: "case", options: { wall: 2 } } as WorkplaneShape["lidFor"],
      insertFor: { body: "case" } as WorkplaneShape["insertFor"],
      moldOf: { master: "m", group: "mg", settings: { wall: 3 } } as unknown as WorkplaneShape["moldOf"],
      vasePartOf: "vase",
      finish: "metal" as WorkplaneShape["finish"],
      listFolder: "Parts",
    });
    const placed = placeRecutGroup(box({ id: "new", groupOperation: "group" }), original);
    expect(placed).toMatchObject({ id: "g", lidFor: { body: "case" }, insertFor: { body: "case" }, moldOf: { master: "m", group: "mg" }, vasePartOf: "vase", finish: "metal", listFolder: "Parts" });
  });
});

describe("#15 name clashes are settled one after the other", () => {
  it("keeps both replacements when the two prompts are answered at once", async () => {
    const first = await projectAttachmentFromBytes("a.txt", new TextEncoder().encode("old a"));
    const second = await projectAttachmentFromBytes("b.txt", new TextEncoder().encode("old b"));
    let latest: ProjectAttachment[] = [first, second];
    function Host() {
      const [list, setList] = useState<ProjectAttachment[]>(latest);
      return createElement(AttachmentsPanel, {
        attachments: list,
        locked: false,
        onChange: (next: ProjectAttachment[]) => {
          latest = next;
          setList(next);
        },
        onDownload: () => {},
        onView: () => {},
        onNotice: () => {},
      });
    }
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    await act(async () => root.render(createElement(Host)));
    const input = container.querySelector<HTMLInputElement>("input[type=file]")!;
    const files = [new File(["new a"], "a.txt"), new File(["new b"], "b.txt")];
    Object.defineProperty(input, "files", { value: files, configurable: true });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    const replace = () => container.querySelector<HTMLButtonElement>(".attachment-clash .danger")!;
    await act(async () => {
      replace().click();
      // A second answer before the first is done is not taken.
      replace().click();
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    await act(async () => {
      replace().click();
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    const texts = latest.map((attachment) => new TextDecoder().decode(attachment.bytes));
    expect(texts).toEqual(["new a", "new b"]);
    expect(container.querySelector(".attachment-clash")).toBeNull();
    await act(async () => root.unmount());
  });
});
