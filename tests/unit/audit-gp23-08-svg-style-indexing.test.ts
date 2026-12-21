// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { resolveSvgStylesAndRects } from "@/lib/svgImport";

describe("audit gp23-08: SVG style rule matching", () => {
  it("preserves exact CSS specificity and cascade order across tag, class, and id selectors", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <style>
        #hero { fill: #ff0000; }
        .accent { fill: #00ff00; stroke: #111111; stroke-width: 2; }
        .later { stroke: #222222; }
        rect { fill: #0000ff; stroke: #333333; opacity: 0.8; }
        rect { opacity: 0.9; }
      </style>
      <rect id="hero" class="accent later" x="0" y="0" width="20" height="20"/>
      <rect class="accent" x="30" y="0" width="20" height="20"/>
      <rect x="60" y="0" width="20" height="20"/>
    </svg>`;
    const resolved = resolveSvgStylesAndRects(svg);
    const doc = new DOMParser().parseFromString(resolved, "image/svg+xml");
    const rects = Array.from(doc.getElementsByTagName("rect"));
    expect(rects[0].getAttribute("fill")).toBe("#ff0000"); // id wins over class and tag
    expect(rects[0].getAttribute("stroke")).toBe("#222222"); // later class wins over earlier class and tag
    expect(rects[0].getAttribute("stroke-width")).toBe("2");
    expect(rects[0].getAttribute("opacity")).toBe("0.9"); // later tag rule wins
    expect(rects[1].getAttribute("fill")).toBe("#00ff00");
    expect(rects[1].getAttribute("stroke")).toBe("#111111");
    expect(rects[2].getAttribute("fill")).toBe("#0000ff");
  });

  it("handles tens of thousands of CSS rules across thousands of elements without quadratic slowdown", () => {
    const rules = "a{fill:red}".repeat(50_000) + ".hit{fill:#123456}";
    const elems = "<g/>".repeat(3_000);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg"><style>${rules}</style>${elems}<rect class="hit" width="10" height="10"/></svg>`;
    const started = performance.now();
    const resolved = resolveSvgStylesAndRects(svg);
    const elapsedMs = performance.now() - started;
    expect(resolved).toContain('fill="#123456"');
    // Unindexed O(elements * rules) took ~1.8-4.8 s here (150M checks); indexed runs in ~85-245 ms.
    expect(elapsedMs).toBeLessThan(800);
  });
});
