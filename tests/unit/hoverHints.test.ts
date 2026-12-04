// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { suppressHoverHints } from "@/lib/hoverHints";

function over(target: Element, type: string, related: Element | null = null) {
  const event = new MouseEvent(type, { bubbles: true, relatedTarget: related });
  target.dispatchEvent(event);
}

describe("suppressHoverHints (Discussion #2400)", () => {
  it("takes the title away while the mouse is over an element and gives it back when it leaves", () => {
    document.body.innerHTML = `<button id="a" title="Resize"><span id="inner">x</span></button><button id="b" title="Height">y</button>`;
    const a = document.getElementById("a")!;
    const inner = document.getElementById("inner")!;
    const b = document.getElementById("b")!;
    const stop = suppressHoverHints();
    over(inner, "pointerover");
    expect(a.hasAttribute("title")).toBe(false);
    over(inner, "pointerout", a); // moving inside the same button keeps it away
    expect(a.hasAttribute("title")).toBe(false);
    over(a, "pointerout", b);
    expect(a.getAttribute("title")).toBe("Resize");
    over(b, "pointerover");
    expect(b.hasAttribute("title")).toBe(false);
    stop();
    expect(b.getAttribute("title")).toBe("Height");
  });

  it("gives the title back on a click and does nothing once stopped", () => {
    document.body.innerHTML = `<button id="a" title="Resize">x</button>`;
    const a = document.getElementById("a")!;
    const stop = suppressHoverHints();
    over(a, "pointerover");
    over(a, "pointerdown");
    expect(a.getAttribute("title")).toBe("Resize");
    stop();
    over(a, "pointerover");
    expect(a.getAttribute("title")).toBe("Resize");
  });
});
