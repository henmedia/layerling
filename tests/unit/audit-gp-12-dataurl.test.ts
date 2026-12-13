import { describe, expect, it } from "vitest";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { dataUrlByteLength, referenceImageShape } from "@/lib/referenceImage";
import { DEFAULT_WORKSPACE_SETTINGS } from "@/lib/workplaneSettings";

describe("audit gp-12: data URL parameters and unescaped percent signs", () => {
  it("measures byte length of non-base64 data URLs with unescaped '%' and handles missing comma", () => {
    const svg = '<svg width="100%" height="100%"></svg>';
    expect(dataUrlByteLength(`data:image/svg+xml,${svg}`)).toBe(new TextEncoder().encode(svg).byteLength);
    expect(dataUrlByteLength("not-a-data-url")).toBe(0);
    expect(dataUrlByteLength("data:image/svg+xml;charset=utf-8;base64,AAAA")).toBe(3);
  });

  it("round-trips a reference image whose data URL has ;charset=utf-8;base64 or unescaped '%'", async () => {
    const svgText = '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%"><rect width="10" height="10"/></svg>';
    const base64 = Buffer.from(svgText, "utf8").toString("base64");
    const withParam = referenceImageShape(
      { dataUrl: `data:image/svg+xml;charset=utf-8;base64,${base64}`, mimeType: "image/svg+xml", pixelWidth: 10, pixelHeight: 10 },
      "Param Image",
      "ref-param",
    );
    const withPercent = referenceImageShape(
      { dataUrl: `data:image/svg+xml;utf8,${svgText}`, mimeType: "image/svg+xml", pixelWidth: 10, pixelHeight: 10 },
      "Percent Image",
      "ref-percent",
    );

    const bytes = await exportLylProject({
      projectName: "DataUrl Test",
      shapes: [withParam, withPercent],
      workspace: DEFAULT_WORKSPACE_SETTINGS,
      snapGrid: 1,
      assets: [],
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_000_000,
    });
    const restored = await importLylProject(bytes);
    expect(restored.shapes).toHaveLength(2);
    expect(restored.shapes[0].imagePlate?.mimeType).toBe("image/svg+xml");
    expect(restored.shapes[1].imagePlate?.mimeType).toBe("image/svg+xml");
  });
});
