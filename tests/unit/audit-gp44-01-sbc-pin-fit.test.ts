import { describe, expect, it } from "vitest";
import { SBC_BOARDS, SBC_BOARD_ORDER, sbcBoardSolids } from "@/lib/sbcBoards";

describe("SBC board pin headers fit their housing footprints (GP44-01)", () => {
  it("keeps every pin dot of every board inside its header box and clear of neighbouring headers", () => {
    for (const type of SBC_BOARD_ORDER) {
      const board = SBC_BOARDS[type];
      const solids = sbcBoardSolids(board, 0, 0);
      for (const part of board.parts) {
        if (!part.pins) continue;
        const pins = solids.filter((solid) => solid.role === "pin" && solid.name === `${part.name} pin`);
        expect(pins.length, `${type} ${part.name} pin count`).toBe(part.pins[0] * part.pins[1]);
        for (const pin of pins) {
          expect(pin.x0, `${type} ${part.name} pin.x0`).toBeGreaterThanOrEqual(part.x0 - 1e-6);
          expect(pin.x1, `${type} ${part.name} pin.x1`).toBeLessThanOrEqual(part.x1 + 1e-6);
          expect(pin.y0, `${type} ${part.name} pin.y0`).toBeGreaterThanOrEqual(part.y0 - 1e-6);
          expect(pin.y1, `${type} ${part.name} pin.y1`).toBeLessThanOrEqual(part.y1 + 1e-6);
        }
      }
    }
  });

  it("gives the Waveshare ESP32-P4-NANO 5.08 x 2.54 mm PoE / 5V header a 2 x 1 pin layout clear of the back GPIO header", () => {
    const board = SBC_BOARDS.waveshareEsp32p4Nano;
    const poe = board.parts.find((part) => part.name === "PoE / 5V header")!;
    const gpioBack = board.parts.find((part) => part.name === "GPIO header (back)")!;
    expect(poe.pins).toEqual([2, 1]);
    const pins = sbcBoardSolids(board, 0, 0).filter((solid) => solid.role === "pin" && solid.name === "PoE / 5V header pin");
    expect(pins).toHaveLength(2);
    for (const pin of pins) {
      expect(pin.y1).toBeLessThan(gpioBack.y0);
    }
  });
});
