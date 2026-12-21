import { describe, expect, it } from "vitest";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { canonicalShapeList, editorHistoryEntry, serializedSceneSignature } from "@/lib/editorHistory";
import { COMPACT_RESOURCE_KEYS, COMPACT_STRING_KEYS, objectResourceSignature, signatureFromSerialized, stringResourceSignature } from "@/lib/resourceSignature";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

function referenceSerializedSceneSignature(shapes: WorkplaneShape[]) {
  const countedObjects = new Set<object>();
  const countedStrings = new Set<string>();
  let resourceBytes = 0;
  const serialized = JSON.stringify(canonicalShapeList(shapes), (key, value: unknown) => {
    if (COMPACT_RESOURCE_KEYS.has(key) && value !== null && typeof value === "object") {
      const signature = objectResourceSignature(value);
      if (!countedObjects.has(value)) {
        countedObjects.add(value);
        resourceBytes += signature.estimatedBytes;
      }
      return { $resource: key, fingerprint: signature.fingerprint };
    }
    if (COMPACT_STRING_KEYS.has(key) && typeof value === "string" && value.length > 0) {
      const signature = stringResourceSignature(value);
      if (!countedStrings.has(value)) {
        countedStrings.add(value);
        resourceBytes += signature.estimatedBytes;
      }
      return { $resource: key, fingerprint: signature.fingerprint };
    }
    return value;
  });
  const signature = signatureFromSerialized(serialized);
  return {
    fingerprint: signature.fingerprint,
    estimatedBytes: signature.estimatedBytes + resourceBytes,
  };
}

function makeBox(id: string, i: number): WorkplaneShape {
  return {
    id,
    kind: i % 2 === 0 ? "box" : "cylinder",
    name: `Body ${i}`,
    x: i * 10,
    y: 0,
    z: 0,
    width: 20,
    depth: 20,
    height: 15,
    size: 20,
    rotationX: 0,
    rotationY: 0,
    rotationZ: 0,
    color: "#3b82f6",
    mode: "solid",
  } as WorkplaneShape;
}

describe("Audit gp19-51: serializedSceneSignature & importLylProject parity", () => {
  it("serializedSceneSignature is bit-identical to the replacer reference on primitive, mixed, and grouped scenes", () => {
    const sharedMesh = {
      positions: [0, 0, 0, 10, 0, 0, 0, 10, 0],
      baseWidth: 10,
      baseDepth: 10,
      baseHeight: 10,
      triangleCount: 1,
    };
    const sharedBrep = "ISO-10303-21;HEADER;ENDSEC;DATA;ENDSEC;END-ISO-10303-21;";

    // 1. Pure primitive scene
    const primitives = Array.from({ length: 20 }, (_, i) => makeBox(`p-${i}`, i));
    expect(serializedSceneSignature(primitives)).toEqual(referenceSerializedSceneSignature(primitives));

    // 2. Mixed scene with shared importedMesh, cadBrep, and nested groupedShapes
    const mixed: WorkplaneShape[] = [
      makeBox("m-0", 0),
      { ...makeBox("m-1", 1), kind: "mesh", importedMesh: sharedMesh, cadBrep: sharedBrep } as WorkplaneShape,
      {
        ...makeBox("m-2", 2),
        groupedShapes: [
          makeBox("c-0", 3),
          { ...makeBox("c-1", 4), kind: "mesh", importedMesh: sharedMesh, cadBrep: sharedBrep } as WorkplaneShape,
        ],
      } as WorkplaneShape,
    ];
    expect(serializedSceneSignature(mixed)).toEqual(referenceSerializedSceneSignature(mixed));
  });

  it("round-trips a multi-state design cleanly in both full and currentStateOnly modes", async () => {
    const s0 = [makeBox("a", 0), makeBox("b", 1)];
    const s1 = [makeBox("a", 0), { ...makeBox("b", 1), x: 42 }];
    const history = [
      editorHistoryEntry(s0, ["a"], []),
      editorHistoryEntry(s1, ["b"], []),
    ];
    const bytes = await exportLylProject({
      projectId: "p-roundtrip",
      projectName: "Roundtrip",
      createdAt: 1700000000000,
      modifiedAt: 1700000001000,
      shapes: s1,
      history,
      historyIndex: 1,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: 1,
      placementElevation: 0,
      assets: [],
    });

    const full = await importLylProject(bytes);
    expect(full.shapes.length).toBe(2);
    expect(full.history.length).toBe(2);
    expect(full.historyIndex).toBe(1);
    expect(full.history[0].fingerprint).toBe(history[0].fingerprint);
    expect(full.history[1].fingerprint).toBe(history[1].fingerprint);

    const currentOnly = await importLylProject(bytes, { currentStateOnly: true });
    expect(currentOnly.shapes.length).toBe(2);
    expect(currentOnly.shapes[1].x).toBe(42);
    expect(currentOnly.history.length).toBe(1);
    expect(currentOnly.history[0].fingerprint).toBe(history[1].fingerprint);
  });
});
