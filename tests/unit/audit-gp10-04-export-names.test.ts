import { describe, expect, it } from "vitest";
import { projectExportFileName, projectNameWithSuffix, shortenPickerFileName } from "@/lib/exportNames";

const RESERVED = /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i;

describe("audit-gp10-04: exportNames Windows reserved names and DEL control char", () => {
  it("avoids Windows reserved device names with or without embedded dots", () => {
    for (const name of ["CON", "prn", "Aux", "NUL", "COM1", "com9", "LPT1", "lpt9", "con.txt", "NUL.backup"]) {
      const file = projectExportFileName(name, "stl");
      const base = file.slice(0, file.lastIndexOf("."));
      expect(RESERVED.test(base), `${name} -> ${file}`).toBe(false);

      const suffixed = projectExportFileName(projectNameWithSuffix(name, " - Plate 2"), "3mf");
      const suffixedBase = suffixed.slice(0, suffixed.lastIndexOf("."));
      expect(RESERVED.test(suffixedBase), `${name} plate -> ${suffixed}`).toBe(false);

      const picker = shortenPickerFileName(`${name}.stl`);
      const pickerBase = picker.slice(0, picker.lastIndexOf("."));
      expect(RESERVED.test(pickerBase), `picker ${name} -> ${picker}`).toBe(false);
    }
  });

  it("strips DEL (U+007F) from export file names", () => {
    expect(projectExportFileName("part\x7fname", "stl")).toBe("part-name.stl");
    expect(projectExportFileName("part\x7fname", "3mf")).not.toContain("\x7f");
  });

  it("keeps ordinary valid file names unchanged", () => {
    expect(projectExportFileName("Connector Box", "stl")).toBe("Connector Box.stl");
    expect(projectExportFileName("CONSOLE", "3mf")).toBe("CONSOLE.3mf");
    expect(projectExportFileName("COM10", "obj")).toBe("COM10.obj");
    expect(shortenPickerFileName("Connector Box.stl")).toBe("Connector Box.stl");
  });
});
