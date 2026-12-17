import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { isCompleteBrepText } from "@/lib/cadBrepSafety";
import { localizedError } from "@/lib/userErrors";

describe("audit gp9-06: isCompleteBrepText guards OCCT fromBREP against truncated/NUL OOM", () => {
  const sampleValid = [
    "DBRep_DrawableShape",
    "",
    "CASCADE Topology V1, (c) Matra-Datavision",
    "Locations 0",
    "Curve2ds 0",
    "Curves 0",
    "Polygon3D 0",
    "PolygonOnTriangulations 0",
    "Surfaces 0",
    "Triangulations 0",
    "",
    "TShapes 2",
    "Ve",
    "1e-07",
    "0 0 0",
    "0 0",
    "",
    "0101101",
    "*",
    "So",
    "",
    "1100000",
    "+2 0 *",
    "",
    "+1 0 ",
  ].join("\n");

  it("accepts complete valid BREP text (LF and CRLF, including empty TShapes 0)", () => {
    expect(isCompleteBrepText(sampleValid)).toBe(true);
    expect(isCompleteBrepText(sampleValid.replace(/\n/g, "\r\n"))).toBe(true);
    expect(isCompleteBrepText("DBRep_DrawableShape\nTShapes 0\n")).toBe(true);
  });

  it("rejects truncated TShapes, NUL bytes, missing TShapes header, or inflated counts", () => {
    expect(isCompleteBrepText("")).toBe(false);
    expect(isCompleteBrepText("not a brep")).toBe(false);
    expect(isCompleteBrepText(sampleValid.slice(0, sampleValid.lastIndexOf("*")))).toBe(false);
    expect(isCompleteBrepText(sampleValid.replace("*", "\0*"))).toBe(false);
    expect(isCompleteBrepText(sampleValid.replace("TShapes 2", "TShapes 999999"))).toBe(false);
  });

  it("takes every real stored body, and none cut off inside its table of shapes", () => {
    const folder = join(process.cwd(), "tests/fixtures");
    const files = readdirSync(folder).filter((name) => /\.brep(\.gz)?$/.test(name));
    expect(files.length).toBeGreaterThanOrEqual(4);
    for (const name of files) {
      const raw = readFileSync(join(folder, name));
      const text = (name.endsWith(".gz") ? gunzipSync(raw) : raw).toString("utf8");
      expect(isCompleteBrepText(text), name).toBe(true);
      const table = text.indexOf("TShapes ");
      const last = text.lastIndexOf("*");
      for (let step = 0; step < 20; step += 1) expect(isCompleteBrepText(text.slice(0, table + Math.floor(((last - table) * step) / 20))), `${name} cut at ${step}/20`).toBe(false);
    }
  });

  it("says so in the user's words", () => {
    expect(localizedError("Stored B-Rep data is truncated or incomplete")).not.toContain("B-Rep data is truncated");
  });
});
