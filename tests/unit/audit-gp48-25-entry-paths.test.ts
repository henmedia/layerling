// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/manifoldHandle", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/manifoldHandle")>()),
  manifoldLoaderKnown: () => false,
}));

import { decodeClipboardPayload, encodeClipboardPayload } from "@/lib/clipboardPayload";
import { sketchProfileFromDxf } from "@/lib/dxfImport";
import { importModelFiles } from "@/lib/modelImport";
import { sketchImportFromSvg } from "@/lib/svgSketch";
import { canonicalizeShape, cloneWorkplaneShapesWithFreshIds } from "@/lib/workplaneShapes";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

function profileBounds(profile: Pick<SketchProfile, "points">) {
  const xs = profile.points.map((p) => p.x);
  const zs = profile.points.map((p) => p.z);
  return { width: Math.max(...xs) - Math.min(...xs), depth: Math.max(...zs) - Math.min(...zs) };
}

function fakeSketchBody(profile: SketchProfile, height: number): WorkplaneShape {
  const { width, depth } = profileBounds(profile);
  return canonicalizeShape({
    id: "sketch-body",
    name: "Sketch",
    kind: "extrude",
    color: "#0098c7",
    x: 0,
    z: 0,
    elevation: 0,
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    sketchProfile: profile,
  });
}

describe("gp48-25: all SVG and DXF entry paths produce identical sizes", () => {
  const SVG_CASES: Array<[string, string, number, number]> = [
    ["no-viewBox mm", '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm"><rect width="50mm" height="30mm"/></svg>', 50, 30],
    ["no-viewBox in", '<svg xmlns="http://www.w3.org/2000/svg" width="2in" height="1in"><rect width="2in" height="1in"/></svg>', 50.8, 25.4],
    ["viewBox + mm", '<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="30mm" viewBox="0 0 188.976378 113.385827"><rect width="50mm" height="30mm"/></svg>', 50, 30],
    ["CSS combinator + currentColor", '<svg xmlns="http://www.w3.org/2000/svg" color="#ff0000" width="50mm" height="30mm"><style>g > rect.bg { fill: none; }</style><g><rect class="bg" width="50mm" height="30mm"/><rect fill="currentColor" width="20mm" height="10mm"/></g></svg>', 20, 10],
  ];

  it.each(SVG_CASES)("matches across body, sketch, drop, copy/paste, and AI bridge: %s", async (_label, source, expectedW, expectedD) => {
    const file = () => new File([source], "part.svg", { type: "image/svg+xml" });

    // 1. Body import (mesh fallback / dashboard)
    const meshBody = (await importModelFiles([file()]))!;
    expect(meshBody.failures).toEqual([]);
    expect(meshBody.shapes[0].width).toBeCloseTo(expectedW, 2);
    expect(meshBody.shapes[0].depth).toBeCloseTo(expectedD, 2);

    // 2. Body import with svgAsSketch (editor body / drop on plate)
    const sketchedBody = (await importModelFiles([file()], {
      svgAsSketch: async (mesh, profile) => ({ ...fakeSketchBody(profile, mesh.height), name: mesh.name, color: mesh.color }),
    }))!;
    expect(sketchedBody.failures).toEqual([]);
    expect(sketchedBody.shapes[0].width).toBeCloseTo(expectedW, 2);
    expect(sketchedBody.shapes[0].depth).toBeCloseTo(expectedD, 2);

    // 3. Sketch editor SVG import (direct 2D sketch)
    const sketch = sketchImportFromSvg(source);
    const sketchDims = profileBounds(sketch);
    expect(sketchDims.width).toBeCloseTo(expectedW, 2);
    expect(sketchDims.depth).toBeCloseTo(expectedD, 2);

    // 4. AI bridge (MCP import_file passes svgWidth: null, svgHeight: null, keepSvgPage: false)
    const mcpBody = (await importModelFiles([file()], {
      svgKeepPagePosition: false,
      svgWidth: null,
      svgHeight: null,
      keepMeshPosition: false,
      svgAsSketch: async (mesh, profile) => ({ ...fakeSketchBody(profile, mesh.height), name: mesh.name, color: mesh.color }),
    }))!;
    expect(mcpBody.failures).toEqual([]);
    expect(mcpBody.shapes[0].width).toBeCloseTo(expectedW, 2);
    expect(mcpBody.shapes[0].depth).toBeCloseTo(expectedD, 2);

    // 5. Copy & paste clipboard roundtrip keeps exact size
    const encoded = encodeClipboardPayload(JSON.stringify(sketchedBody.shapes), 1000);
    const decoded = decodeClipboardPayload(encoded);
    expect(decoded).not.toBeNull();
    const pasted = cloneWorkplaneShapesWithFreshIds(decoded!.shapes as WorkplaneShape[], "paste", new Set());
    expect(pasted[0].width).toBeCloseTo(expectedW, 2);
    expect(pasted[0].depth).toBeCloseTo(expectedD, 2);
  });

  it("matches DXF size across direct sketchProfileFromDxf, body/drop import, AI bridge, and copy/paste", async () => {
    const dxfText = [
      "0", "SECTION", "2", "HEADER", "9", "$INSUNITS", "70", "1", "0", "ENDSEC",
      "0", "SECTION", "2", "ENTITIES",
      "0", "LWPOLYLINE", "8", "0", "90", "4", "70", "1",
      "10", "0", "20", "0",
      "10", "2", "20", "0",
      "10", "2", "20", "1",
      "10", "0", "20", "1",
      "0", "ENDSEC", "0", "EOF", "",
    ].join("\n");

    const direct = sketchProfileFromDxf(dxfText);
    expect(direct.width).toBeCloseTo(50.8, 3);
    expect(direct.depth).toBeCloseTo(25.4, 3);

    const file = () => new File([dxfText], "plate.dxf");
    const body = (await importModelFiles([file()], {
      sketchFromProfile: async (profile, height) => fakeSketchBody(profile, height),
    }))!;
    expect(body.failures).toEqual([]);
    expect(body.shapes[0].width).toBeCloseTo(50.8, 3);
    expect(body.shapes[0].depth).toBeCloseTo(25.4, 3);

    const mcp = (await importModelFiles([file()], {
      svgKeepPagePosition: false,
      svgWidth: null,
      svgHeight: null,
      keepMeshPosition: false,
      sketchFromProfile: async (profile, height) => fakeSketchBody(profile, height),
    }))!;
    expect(mcp.failures).toEqual([]);
    expect(mcp.shapes[0].width).toBeCloseTo(50.8, 3);
    expect(mcp.shapes[0].depth).toBeCloseTo(25.4, 3);

    const encoded = encodeClipboardPayload(JSON.stringify(body.shapes), 1000);
    const pasted = cloneWorkplaneShapesWithFreshIds(decodeClipboardPayload(encoded)!.shapes as WorkplaneShape[], "paste", new Set());
    expect(pasted[0].width).toBeCloseTo(50.8, 3);
    expect(pasted[0].depth).toBeCloseTo(25.4, 3);
  });
});
