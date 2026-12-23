import { describe, expect, it } from "vitest";
import { MESSAGES_AR } from "@/lib/messages.ar";
import { MESSAGES_CS } from "@/lib/messages.cs";
import { MESSAGES_PL } from "@/lib/messages.pl";
import { MESSAGES_RO } from "@/lib/messages.ro";
import { MESSAGES_RU } from "@/lib/messages.ru";
import { MESSAGES_UK } from "@/lib/messages.uk";
import { MESSAGES_SL } from "@/lib/messages.sl";

describe("audit gp5-04: count-invariant wording in non-tPlural messages", () => {
  it("uses the same invariant unit suffix in array.gridTotalLayers as array.gridTotal", () => {
    const catalogues = [
      ["ar", MESSAGES_AR],
      ["cs", MESSAGES_CS],
      ["pl", MESSAGES_PL],
      ["ro", MESSAGES_RO],
      ["ru", MESSAGES_RU],
      ["uk", MESSAGES_UK],
      ["sl", MESSAGES_SL],
    ] as const;

    for (const [lang, catalogue] of catalogues) {
      const gridSuffix = catalogue["array.gridTotal"].split("{count}")[1];
      const layersSuffix = catalogue["array.gridTotalLayers"].split("{count}")[1];
      expect(layersSuffix, `${lang}:array.gridTotalLayers`).toBe(gridSuffix);
    }
  });

  it("places {columns} after the noun in lid.splitLids so 2-4 compartments do not take genitive plural", () => {
    for (const [lang, catalogue] of [
      ["ar", MESSAGES_AR],
      ["cs", MESSAGES_CS],
      ["pl", MESSAGES_PL],
      ["ro", MESSAGES_RO],
      ["ru", MESSAGES_RU],
      ["uk", MESSAGES_UK],
      ["sl", MESSAGES_SL],
    ] as const) {
      expect(catalogue["lid.splitLids"], `${lang}:lid.splitLids`).toMatch(/:\s*\{columns\}\.$/);
    }
  });

  it("uses count-invariant nominative singular after {count}× in sl/ru pipeClamp hardware hints", () => {
    expect(MESSAGES_SL["pipeClamp.hardwarePClip"]).toContain("{count}× stenski vijak ");
    expect(MESSAGES_RU["pipeClamp.hardwarePClip"]).toContain("{count}× настенный шуруп ");
    expect(MESSAGES_RU["pipeClamp.hardwareStrap"]).toContain("{count}× шуруп для стены ");
  });
});
