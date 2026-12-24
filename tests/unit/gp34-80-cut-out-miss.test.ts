// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cutterReachesBody } from "@/lib/editorBooleans";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, withHoleMode } from "@/lib/workplaneShapes";

const boxAsset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
const box = (x: number, size: number, rotation = 0) =>
  canonicalizeShape({ ...makeShapeFromAsset(boxAsset, { x, z: 0, elevation: 0 }, { width: size, depth: size, height: size }), id: `box${x}`, rotation });

describe("gp34-80: Cut out with a part beside the body", () => {
  it("gp34-80 knows a part beside or flush with the body from one that reaches into it", () => {
    const body = box(0, 20);
    expect(cutterReachesBody(body, withHoleMode(box(40, 20), true))).toBe(false);
    expect(cutterReachesBody(body, withHoleMode(box(20, 20), true))).toBe(false);
    expect(cutterReachesBody(body, withHoleMode(box(19.9, 20), true))).toBe(true);
    // However little it is: Cut out took a layer this thin away before it asked.
    expect(cutterReachesBody(body, withHoleMode(box(19.995, 20), true))).toBe(true);
    expect(cutterReachesBody(body, withHoleMode({ ...box(0, 20), rotationX: 90, elevation: 19.995 }, true))).toBe(true);
    // Grown by a clearance of 0.2 mm the flush part reaches in.
    expect(cutterReachesBody(body, withHoleMode(box(20, 20.4), true))).toBe(true);
    expect(cutterReachesBody(body, withHoleMode(box(20, 20, 45), true))).toBe(true);
  });

  it("gp34-80 Cut out asks before it cuts, with the hole as it was grown", () => {
    const source = readFileSync(path.join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = source.indexOf("const cutOutShape = useCallback(async (");
    const body = source.slice(start, source.indexOf("const cutOutRunRef = useRef(0);", start));
    const asks = body.indexOf('if (!cutterReachesBody(host, hole)) throw new Error(t("status.intersectPreviewEmpty"));');
    expect(asks).toBeGreaterThan(body.indexOf("const hole = textHole"));
    expect(asks).toBeLessThan(body.indexOf("await buildGroupedShapeOffThread([host, hole]"));
  });
});
