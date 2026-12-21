import { describe, expect, it } from "vitest";
import { clickIfWiggle, endedNearStart, noteDragStart, WIGGLE_CLICK_PX } from "@/lib/wiggleClick";

function end(clientX: number, clientY: number, dropEffect: string) {
  let clicks = 0;
  clickIfWiggle({ clientX, clientY, dataTransfer: { dropEffect }, currentTarget: { click: () => { clicks += 1; } } });
  return clicks;
}

describe("a drag that barely moved is a click (#2920)", () => {
  it("clicks only when nothing took the drop and it ended near its start", () => {
    noteDragStart({ clientX: 100, clientY: 100 });
    expect(end(106, 103, "none")).toBe(1);
    noteDragStart({ clientX: 100, clientY: 100 });
    expect(end(106, 103, "copy")).toBe(0);
    noteDragStart({ clientX: 100, clientY: 100 });
    expect(end(100 + WIGGLE_CLICK_PX + 1, 100, "none")).toBe(0);
  });

  it("forgets the start once the drag has ended", () => {
    noteDragStart({ clientX: 5, clientY: 5 });
    expect(endedNearStart({ clientX: 5, clientY: 5 })).toBe(true);
    expect(endedNearStart({ clientX: 5, clientY: 5 })).toBe(false);
    noteDragStart({ clientX: 4, clientY: 4 });
    expect(endedNearStart({ clientX: 0, clientY: 0 })).toBe(false);
  });
});
