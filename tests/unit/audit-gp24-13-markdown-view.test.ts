// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { MarkdownView } from "@/components/workplane/MarkdownView";
import { MAX_TABLE_CELLS, parseMarkdown, type MarkdownBlock, type MarkdownInline } from "@/lib/markdownView";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function countTableCells(blocks: readonly MarkdownBlock[]): number {
  let total = 0;
  for (const block of blocks) {
    if (block.type === "table") total += block.head.length + block.rows.length * block.head.length;
    else if (block.type === "quote") total += countTableCells(block.children);
    else if (block.type === "list") for (const item of block.items) total += countTableCells(item.children);
  }
  return total;
}

function hasNestedLink(nodes: readonly MarkdownInline[], insideLink = false): boolean {
  for (const node of nodes) {
    if (node.type === "link") {
      if (insideLink) return true;
      if (hasNestedLink(node.children, true)) return true;
    } else if ("children" in node && hasNestedLink(node.children, insideLink)) {
      return true;
    }
  }
  return false;
}

describe("Audit gp24-13: markdownView hostile tables and nested links", () => {
  it("caps sparse wide table expansion so a small file cannot explode into millions of cells", () => {
    const cols = 1000;
    const rows = 1000;
    const md = `${"|" + "a|".repeat(cols)}\n${"|" + "-|".repeat(cols)}\n${"|\n".repeat(rows)}`;
    const started = performance.now();
    const blocks = parseMarkdown(md);
    const elapsed = performance.now() - started;

    expect(countTableCells(blocks)).toBeLessThanOrEqual(MAX_TABLE_CELLS);
    expect(elapsed).toBeLessThan(1500);
  });

  it("never emits nested links or nested <a> tags in MarkdownView", () => {
    const blocks = parseMarkdown("[[inner](https://evil.example)](https://good.example) and [<https://evil.example>](https://good.example)");
    expect(blocks[0]?.type).toBe("paragraph");
    const children = blocks[0].type === "paragraph" ? blocks[0].children : [];
    expect(hasNestedLink(children)).toBe(false);

    container = document.body.appendChild(document.createElement("div"));
    root = createRoot(container);
    act(() => root!.render(createElement(MarkdownView, { blocks })));
    const anchors = [...container.querySelectorAll("a")];
    expect(anchors.length).toBe(2);
    expect(anchors.every((anchor) => anchor.querySelector("a") === null)).toBe(true);
    expect(anchors.every((anchor) => anchor.getAttribute("href") === "https://good.example")).toBe(true);
  });

  it("still parses ordinary Markdown tables and links identically", () => {
    const blocks = parseMarkdown("| Part | Qty |\n|:---|---:|\n| Screw | 4 |\n| Nut |\n\nSee [guide](https://example.com) and **bold**.");
    expect(blocks[0]).toEqual({
      type: "table",
      align: ["left", "right"],
      head: [[{ type: "text", text: "Part" }], [{ type: "text", text: "Qty" }]],
      rows: [
        [[{ type: "text", text: "Screw" }], [{ type: "text", text: "4" }]],
        [[{ type: "text", text: "Nut" }], []],
      ],
    });
    expect(blocks[1]).toEqual({
      type: "paragraph",
      children: [
        { type: "text", text: "See " },
        { type: "link", href: "https://example.com", children: [{ type: "text", text: "guide" }] },
        { type: "text", text: " and " },
        { type: "strong", children: [{ type: "text", text: "bold" }] },
        { type: "text", text: "." },
      ],
    });
  });
});
