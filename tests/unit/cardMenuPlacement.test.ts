import { describe, expect, it } from "vitest";
import { cardMenuShouldOpenUp } from "@/lib/cardMenuPlacement";

// A card menu at the foot of the start page opened under the taskbar and hid Delete (Discussion #2318).
describe("cardMenuShouldOpenUp", () => {
  it("opens downwards where it fits below the card's button", () => {
    expect(cardMenuShouldOpenUp(100, 400, 900)).toBe(false);
  });

  it("opens upwards for a card at the foot of the window when it fits above", () => {
    expect(cardMenuShouldOpenUp(450, 420, 700)).toBe(true);
  });

  it("opens upwards when the room above is on the page, scrolled out of the window", () => {
    // The card from the report: its top about 300 px down a window of 700 px, a menu of about 420 px, the page scrolled down.
    expect(cardMenuShouldOpenUp(300, 420, 700, 600)).toBe(true);
  });

  it("stays below when the page has no room above it either", () => {
    expect(cardMenuShouldOpenUp(40, 600, 500, 0)).toBe(false);
  });
});
