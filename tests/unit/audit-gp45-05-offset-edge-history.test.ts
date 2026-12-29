import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import {
  cloneWorkplaneShapeSnapshot,
  compactEdgeTreatmentHistory,
  edgeTreatmentAppliedFrame,
  restoreShapeBeforeEdgeTreatment,
} from "@/lib/edgeTreatmentHistory";
import { canonicalizeShape } from "@/lib/workplaneShapes";

describe("Audit gp45-05: mesh and outline offset fallbacks record edgeTreatmentHistory", () => {
  const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8").replaceAll("\r\n", "\n");

  it("meshOffset in offsetShape wraps the offset mesh with shapeWithEdgeTreatmentRecord", () => {
    const start = editor.indexOf("const meshOffset = async () => {");
    expect(start).toBeGreaterThan(0);
    const end = editor.indexOf("offersMeshOffset(source) && source.surfaceTexture", start);
    expect(end).toBeGreaterThan(start);
    const block = editor.slice(start, end);
    expect(block).toContain("shapeWithEdgeTreatmentRecord(");
    expect(block).toContain('kind: "offset"');
  });

  it("offsetThroughOutlines fallback in offsetShape wraps its result with shapeWithEdgeTreatmentRecord", () => {
    const start = editor.indexOf("const asOutline = cableTag ?? await offsetThroughOutlines(");
    expect(start).toBeGreaterThan(0);
    const end = editor.indexOf("if (sideways && offersMeshOffset(source)", start);
    expect(end).toBeGreaterThan(start);
    const block = editor.slice(start, end);
    expect(block).toContain("shapeWithEdgeTreatmentRecord(");
    expect(block).toContain('kind: "offset"');
  });

  it("only a plain mesh out of the outlines gets the entry: a text, a sketch body or a group stays as it is", () => {
    const line = /const plainMesh = (.+);/.exec(editor)![1];
    const plain = (colored: object) => new Function("colored", `return ${line};`)(colored) as boolean;
    expect(plain({ kind: "mesh", importedMesh: {} })).toBe(true);
    expect(plain({ kind: "text", text: "HI" })).toBe(false);
    expect(plain({ importedMesh: {}, sketchProfile: {} })).toBe(false);
    expect(plain({ importedMesh: {}, groupedShapes: [{}, {}] })).toBe(false);
  });

  it("a kernel that a body of many triangles brought down is followed by the mesh way, as a refusal is", () => {
    const start = editor.indexOf("const cannot = error instanceof Error && (", editor.indexOf("const offsetShape = useCallback("));
    expect(start).toBeGreaterThan(0);
    const statement = editor.slice(start, editor.indexOf(";\n", start) + 1);
    const cannot = (message: string, cableTag: object | null = null) =>
      new Function("error", "cableTag", `${statement} return cannot;`)(new Error(message), cableTag) as boolean;
    expect(cannot("The CAD kernel hit a memory fault and reset. Start the edge tool again; no page refresh is needed.")).toBe(true);
    expect(cannot("Timed out waiting for the CAD worker; the worker was restarted")).toBe(true);
    expect(cannot("The offset returned an empty body")).toBe(false);
    expect(cannot("The offset returned an empty body", {})).toBe(true);
    expect(cannot("Select one unlocked object to hollow")).toBe(false);
  });

  it("removing a recorded offset entry restores the hollowed body and its earlier hollow entry", () => {
    const plain = canonicalizeShape({
      id: "box-1",
      name: "Box",
      kind: "box",
      color: "#3b82f6",
      x: 0,
      z: 0,
      elevation: 0,
      rotation: 0,
      size: 40,
      width: 40,
      depth: 30,
      height: 24,
    } as WorkplaneShape);
    const shellFeature = { kind: "shell" as const, amount: 2, edgeCount: 0, openings: "top" as const };
    const hollowed = canonicalizeShape({
      ...plain,
      edgeResizeMode: "preserve",
      edgeTreatments: [shellFeature],
      edgeTreatmentHistory: [
        {
          id: "h1",
          createdAt: 1,
          feature: shellFeature,
          before: cloneWorkplaneShapeSnapshot(plain),
          appliedFrame: edgeTreatmentAppliedFrame(plain),
        },
      ],
    });
    const offsetFeature = { kind: "offset" as const, amount: 1, edgeCount: 0, openings: "none" as const };
    const offsetMesh = canonicalizeShape({
      ...hollowed,
      width: 42,
      depth: 32,
      height: 26,
      size: 42,
      edgeResizeMode: "preserve",
      edgeTreatments: [...(hollowed.edgeTreatments ?? []), offsetFeature],
      edgeTreatmentHistory: [
        ...compactEdgeTreatmentHistory(hollowed.edgeTreatmentHistory),
        {
          id: "h2",
          createdAt: 2,
          feature: offsetFeature,
          before: cloneWorkplaneShapeSnapshot(hollowed),
          appliedFrame: { ...edgeTreatmentAppliedFrame(hollowed), width: 42, depth: 32, height: 26 },
        },
      ],
    });
    expect(offsetMesh.edgeTreatmentHistory).toHaveLength(2);
    const restored = restoreShapeBeforeEdgeTreatment(offsetMesh, offsetMesh.edgeTreatmentHistory![1]);
    expect(restored.edgeTreatmentHistory).toHaveLength(1);
    expect(restored.edgeTreatmentHistory![0].feature.kind).toBe("shell");
  });
});
