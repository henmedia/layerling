import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/* Clicking a bent tube that is part of a multi-selection keeps the multi-selection and must not queue a stale segment pick. */
const source = readFileSync(resolve(__dirname, "../../apps/web/src/components/WorkplaneViewport.tsx"), "utf8").replace(/\r\n/g, "\n");

describe("audit gp57-02: bent tube click inside a multi-selection", () => {
  it("skips bentTubePressRef when the clicked tube stays part of a multi-selection", () => {
    const at = source.indexOf("const staysInMulti =");
    expect(at).toBeGreaterThan(-1);
    const block = source.slice(at, at + 420);
    expect(block).toContain("selectedIdsSnapshot.length > 1 && selectedIdsSnapshot.includes(id)");
    expect(block).toContain("!staysInMulti");
  });
});
