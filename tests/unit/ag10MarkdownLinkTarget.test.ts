import { describe, expect, it } from "vitest";
import { parseMarkdownInline } from "@/lib/markdownView";

/*
 * A link's target is found without reading the text behind it again for every link. Before, each
 * "[a](" whose ")" stood far behind it copied the text up to that ")" (up to four times) to count the
 * parentheses in it, so a file of thousands of them grew with the square of its length: 40 KB took
 * several seconds, 2 MB would have taken hours. The trees must be exactly what they were.
 */
describe("markdown: a link's target in time that grows with the text", () => {
  it("reads thousands of unclosed link targets with a few ) at the very end quickly", () => {
    for (const tail of [")", "))))"]) {
      const text = "[a](".repeat(15000) + tail;
      const started = performance.now();
      const nodes = parseMarkdownInline(text);
      // The old code needed about 3 s for each of the two (measured); the new one a few milliseconds.
      expect(performance.now() - started).toBeLessThan(1500);
      // Only the last "[a](" that the ")" at the end can still close is a link (to nothing that may be
      // opened); every one before it stays the text it is.
      const unclosed = 15000 - tail.length;
      expect(nodes).toEqual([{ type: "text", text: "[a](".repeat(unclosed) }, { type: "link", href: null, children: [{ type: "text", text: "a" }] }]);
    }
  });

  it("counts the parentheses of an address as before", () => {
    const link = (href: string | null, label = "a") => ({ type: "link", href, children: [{ type: "text", text: label }] });
    // Balanced parentheses inside the address belong to it, up to four levels.
    expect(parseMarkdownInline("[a](https://e.com/w_(x)) b")).toEqual([link("https://e.com/w_(x)"), { type: "text", text: " b" }]);
    expect(parseMarkdownInline("[a](https://e.com/((((x)))))")).toEqual([link("https://e.com/((((x))))")]);
    // A fifth level is not followed: the target ends at the fifth ")" and the rest is text.
    expect(parseMarkdownInline("[a](https://e.com/(((((x))))))")).toEqual([link("https://e.com/(((((x))))"), { type: "text", text: ")" }]);
    // More opened than closed and nothing left to close them: no link.
    expect(parseMarkdownInline("[a]((u)")).toEqual([{ type: "text", text: "[a]((u)" }]);
    // The first ")" ends the target when nothing opened before it.
    expect(parseMarkdownInline("[a](https://e.com))")).toEqual([link("https://e.com"), { type: "text", text: ")" }]);
    // A backslash does not hide a parenthesis from the count (it never did).
    expect(parseMarkdownInline("[a](https://e.com/\\(x)")).toEqual([{ type: "text", text: "[a](https://e.com/(x)" }]);
    // The inner link's "(" opens before the first ")", so the target runs on to the second one.
    expect(parseMarkdownInline("[a]([b](https://e.com))")).toEqual([link(null)]);
    expect(parseMarkdownInline("![p](<https://e.com/a b>) [a](https://e.com/(x) \"t\")")).toEqual([
      { type: "image", alt: "p", src: "https://e.com/a b" },
      { type: "text", text: " " },
      link("https://e.com/(x)"),
    ]);
  });
});
