import { describe, expect, it } from "vitest";
import { nozzleStrips } from "@/lib/nozzleAreas";

describe("nozzle strips on the plate (#3280)", () => {
  it("shades both sides of an H2D and only the left of an X2D", () => {
    expect(nozzleStrips({ printer: "bambu-lab-h2d", width: 350, depth: 320 })).toEqual([
      { side: "left", width: 25, x: -162.5 },
      { side: "right", width: 25, x: 162.5 },
    ]);
    expect(nozzleStrips({ printer: "bambu-lab-x2d", width: 256, depth: 256 })).toEqual([{ side: "left", width: 20.5, x: -117.75 }]);
  });

  it("leaves a plate of another size or another printer alone", () => {
    expect(nozzleStrips({ printer: "bambu-lab-h2d", width: 200, depth: 200 })).toEqual([]);
    expect(nozzleStrips({ printer: "", width: 350, depth: 320 })).toEqual([]);
    expect(nozzleStrips({ printer: "bambu-lab-x1c", width: 256, depth: 256 })).toEqual([]);
  });
});
