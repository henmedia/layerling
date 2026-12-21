import { describe, expect, it } from "vitest";
import { normalizeShapeCustomizations } from "@/lib/workplaneSettings";

describe("audit gp5-10: threadStarts integer rounding in normalizeShapeCustomizations", () => {
  it("rounds fractional threadStarts to an integer in [1, 8]", () => {
    const rounded = normalizeShapeCustomizations({ thread: { threadStarts: 2.6 } });
    expect(rounded.thread?.threadStarts).toBe(3);

    const low = normalizeShapeCustomizations({ thread: { threadStarts: 0.2 } });
    expect(low.thread?.threadStarts).toBe(1);

    const high = normalizeShapeCustomizations({ thread: { threadStarts: 12.4 } });
    expect(high.thread?.threadStarts).toBe(8);
  });
});
