// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { onTheWorkplane, suppressHoverHints } from "@/lib/hoverHints";
import { hoverTitleOf } from "@/lib/penHoverTip";

function fire(target: Element, type: string, related: Element | null = null) {
  target.dispatchEvent(new MouseEvent(type, { bubbles: true, relatedTarget: related }));
}

describe("suppressHoverHints (Discussion #2400)", () => {
  it("holds the title while the mouse is over a control and gives it back when it leaves", () => {
    document.body.innerHTML = `<button id="a" title="Resize"><span id="inner">x</span></button><button id="b" title="Height">y</button>`;
    const a = document.getElementById("a")!;
    const inner = document.getElementById("inner")!;
    const b = document.getElementById("b")!;
    const stop = suppressHoverHints();
    fire(inner, "pointerover");
    expect(a.hasAttribute("title")).toBe(false);
    expect(hoverTitleOf(a)).toBe("Resize");
    fire(inner, "pointerout", a);
    expect(a.hasAttribute("title")).toBe(false);
    fire(a, "pointerout", b);
    expect(a.getAttribute("title")).toBe("Resize");
    fire(b, "pointerover");
    expect(b.hasAttribute("title")).toBe(false);
    stop();
    expect(b.getAttribute("title")).toBe("Height");
  });

  it("holds the titles of the controls around as well, or the browser shows the outer one", () => {
    document.body.innerHTML = `<header id="h" title="Drag to move"><button id="c" title="Close">x</button></header>`;
    const stop = suppressHoverHints();
    fire(document.getElementById("c")!, "pointerover");
    expect(document.getElementById("h")!.hasAttribute("title")).toBe(false);
    expect(document.getElementById("c")!.hasAttribute("title")).toBe(false);
    stop();
    expect(document.getElementById("h")!.getAttribute("title")).toBe("Drag to move");
  });

  it("keeps a title set meanwhile away, and does not hold the title of a finger", () => {
    document.body.innerHTML = `<button id="a" title="A">x</button>`;
    const a = document.getElementById("a")!;
    const stop = suppressHoverHints();
    fire(a, "pointerover");
    a.setAttribute("title", "B");
    return Promise.resolve().then(() => {
      expect(a.hasAttribute("title")).toBe(false);
      expect(hoverTitleOf(a)).toBe("B");
      stop();
      expect(a.getAttribute("title")).toBe("B");
    });
  });

  it("blanks the title inside an SVG picture while hovered", () => {
    document.body.innerHTML = `<svg><g id="g"><title>Rotate</title><path id="p"/></g></svg>`;
    const stop = suppressHoverHints();
    fire(document.getElementById("p")!, "pointerover");
    expect(document.querySelector("title")!.textContent).toBe("");
    fire(document.getElementById("p")!, "pointerout", null);
    expect(document.querySelector("title")!.textContent).toBe("Rotate");
    stop();
  });

  it("keeps an SVG title blank when its text is updated while hovered, and restores the latest", () => {
    document.body.innerHTML = `<svg><g id="g"><title>20 mm</title><path id="p"/></g></svg>`;
    const stop = suppressHoverHints();
    fire(document.getElementById("p")!, "pointerover");
    document.querySelector("title")!.firstChild!.nodeValue = "25 mm";
    return Promise.resolve().then(() => {
      expect(document.querySelector("title")!.textContent).toBe("");
      stop();
      expect(document.querySelector("title")!.textContent).toBe("25 mm");
    });
  });

  it("blanks every text of an SVG title, and one React adds while hovered", () => {
    document.body.innerHTML = `<svg><g id="g"><title>Width</title><path id="p"/></g></svg>`;
    const title = document.querySelector("title")!;
    title.appendChild(document.createTextNode(" 20 mm"));
    const stop = suppressHoverHints();
    fire(document.getElementById("p")!, "pointerover");
    expect(title.textContent).toBe("");
    title.appendChild(document.createTextNode(" (locked)"));
    return Promise.resolve().then(() => {
      expect(title.textContent).toBe("");
      stop();
      expect(title.textContent).toBe("Width 20 mm (locked)");
    });
  });

  it("off only on the workplane, holds the titles over the 3D view and keeps those of the ribbon and the view bar (Discussion #2459)", () => {
    document.body.innerHTML = `<div class="toolbar"><button id="ribbon" title="Box">x</button></div>`
      + `<main class="workplane-stage"><section class="workplane-wrap"><div id="handle" title="Height">h</div></section>`
      + `<div class="camera-controls"><button id="home" title="Home">⌂</button></div></main>`;
    const ribbon = document.getElementById("ribbon")!;
    const handle = document.getElementById("handle")!;
    const home = document.getElementById("home")!;
    expect([ribbon, handle, home].map(onTheWorkplane)).toEqual([false, true, false]);
    const stop = suppressHoverHints(document, onTheWorkplane);
    fire(handle, "pointerover");
    expect(handle.hasAttribute("title")).toBe(false);
    fire(ribbon, "pointerover");
    expect(ribbon.getAttribute("title")).toBe("Box");
    // Leaving the workplane for the ribbon gives the handle's title back.
    expect(handle.getAttribute("title")).toBe("Height");
    fire(home, "pointerover");
    expect(home.getAttribute("title")).toBe("Home");
    stop();
  });

  it("does nothing once stopped", () => {
    document.body.innerHTML = `<button id="a" title="Resize">x</button>`;
    const a = document.getElementById("a")!;
    suppressHoverHints()();
    fire(a, "pointerover");
    expect(a.getAttribute("title")).toBe("Resize");
  });
});
