import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// A fillet stored on the mesh of a picture frame, patties, SKÅDIS hook or model house part (before their exact bodies,
// 19.12.2026) is found again by place, never by its numbers; a new one is marked as numbered on the exact body.
const editor = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
const part = (from: string, to: string) => editor.slice(editor.indexOf(from), editor.indexOf(to, editor.indexOf(from)));

describe("edge treatments stored on the mesh of shapes that are exact now", () => {
  it("marks a new entry on these shapes as numbered on the exact body", () => {
    expect(part("function shapeWithEdgeTreatmentRecord(", "function bakedEdgeTreatmentPreview(")).toContain("hasExactSinceMeshNumberedPart(before) ? { ...feature, exactNumbered: true as const } : feature");
  });
  it("prepares an older entry's body as its mesh and matches its edges by place, when editing and when laying it again", () => {
    for (const body of [part("const resolveEditedEdgeIds = useCallback(", "resolveEditedEdgeIdsRef.current = "), part("const relaidEdgeTreatment = useCallback(", "}, [edgeTreatedShape, prepareCadModifierForMcp]);")]) {
      expect(body).toContain("meshNumberedEdgeEntry(entry)");
      expect(body).toContain("prepareCadModifierForMcp(entry.before, sharpAngle, { meshNumbered })");
    }
    expect(part("const resolveEditedEdgeIds = useCallback(", "resolveEditedEdgeIdsRef.current = ")).toContain("if (!resized && !meshNumbered) return storedIds;");
    expect(part("const relaidEdgeTreatment = useCallback(", "}, [edgeTreatedShape, prepareCadModifierForMcp]);")).toContain("if (meshNumbered) sameEdges = false;");
  });
  it("sends these shapes as their mesh when asked to", () => {
    expect(editor).toContain("options.meshNumbered && EXACT_SINCE_MESH_NUMBERED.has(partShape.kind) ? null : cadModifierEnclosureForShape(partShape)");
  });
  it("follows no number of a building part's former mesh, and prepares nothing to find that out", () => {
    const body = part("const resolveEditedEdgeIds = useCallback(", "resolveEditedEdgeIdsRef.current = ");
    const check = body.indexOf("if (numberedOnFormerArchPart(entry)) throw new Error(");
    // With the kernel, and before the numbers are given back or matched.
    expect(body.indexOf("await getManifoldRuntime()")).toBeGreaterThan(-1);
    expect(check).toBeGreaterThan(body.indexOf("await getManifoldRuntime()"));
    expect(check).toBeLessThan(body.indexOf("if (!resized && !meshNumbered) return storedIds;"));
    // Sewing the former mesh of a chimney took half a minute: the body before and the one of today are all that is ever prepared.
    expect(check).toBeLessThan(body.indexOf("prepareCadModifierForMcp("));
    expect(body.match(/await prepareCadModifierForMcp\(/g)).toHaveLength(2);
    expect(editor).toContain("if (meshNumberedEdgeEntry(entry) || numberedOnFormerArchPart(entry)) resolvedEdgeIds = [];");
    // Changing a treatment says so while the edges are looked for, and a second click meanwhile starts nothing.
    const edit = part("const editEdgeTreatment = useCallback(", "const sketchKeyRunRef = useRef");
    const steps = ["if (edgeIdsSoughtRef.current) return;", "edgeIdsSoughtRef.current = true;", 'setNotice(t("status.preparingEdges"', "await resolveEditedEdgeIdsRef.current(", "} finally {", "edgeIdsSoughtRef.current = false;", "if (!commitShapes("].map((step) => edit.indexOf(step));
    expect(steps.every((at) => at > -1)).toBe(true);
    expect([...steps].sort((a, b) => a - b)).toEqual(steps);
    // Laying a treatment again and resizing never ask for it.
    expect(part("const relaidEdgeTreatment = useCallback(", "}, [edgeTreatedShape, prepareCadModifierForMcp]);")).not.toContain("ormerArchPart");
  });
});
