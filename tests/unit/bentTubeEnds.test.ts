import { readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { syncTransformOverlay } from "@/components/workplane/viewportTransformOverlays";
import type { TransformOverlayState } from "@/components/workplane/TransformOverlay";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import * as bentTubeEndsModule from "@/lib/bentTubeEnds";
import { bentTubeEndPatch, bentTubeEnds, type BentTubeEndKey } from "@/lib/bentTubeEnds";
import * as bentTubeGeometryModule from "@/lib/bentTubeGeometry";
import { bentTubeNaturalDimensions, bentTubeParameterPatch, normalizedBentTubeFields, type BentTubeShapeFields } from "@/lib/bentTubeGeometry";
import { linkedFieldsForHandle } from "@/lib/linkedInspectorFields";
import type { WorkplaneShape } from "@/types/layerling";
import { editorSource } from "./editorPiece";

const CORNER = [{ length: 25, bendAngle: 90, bendRadius: 15, roll: 0 }, { length: 25, bendAngle: 0, bendRadius: 15, roll: 0 }];

function tube(fields: BentTubeShapeFields, placed: Partial<WorkplaneShape> = {}, stretch = [1, 1, 1]) {
  const natural = bentTubeNaturalDimensions(fields);
  return {
    ...fields, id: "tube", kind: "bentTube", color: "#fff", x: 12, z: -7, elevation: 3, rotation: 0,
    width: natural.width * stretch[0], height: natural.height * stretch[1], depth: natural.depth * stretch[2], ...placed,
  } as unknown as WorkplaneShape;
}
const at = (shape: WorkplaneShape, key: BentTubeEndKey) => bentTubeEnds(shape).find((end) => end.key === key)!;
const pulled = (shape: WorkplaneShape, key: BentTubeEndKey, length: number) => ({ ...shape, ...bentTubeEndPatch(shape, key, length)!.patch }) as WorkplaneShape;
const near = (a: THREE.Vector3, b: THREE.Vector3) => expect(a.distanceTo(b)).toBeLessThan(1e-6);

const PLACES: Array<[string, Partial<WorkplaneShape>, number[]]> = [
  ["flat", {}, [1, 1, 1]],
  ["turned", { rotation: 130 }, [1, 1, 1]],
  ["tilted", { rotation: 40, rotationX: 25, rotationZ: -70, elevation: 60 }, [1, 1, 1]],
  ["mirrored", { mirrorX: true, mirrorZ: true, mirrorY: true, rotation: 20, rotationX: 90 }, [1, 1, 1]],
  ["stretched", { rotation: 65, rotationZ: 30 }, [1.4, 0.8, 2]],
];

describe("a bent tube's open ends pulled on the workplane (Discussion #2929)", () => {
  const fields: BentTubeShapeFields = { bentTubeProfile: "uChannel", bentTubeSize: 10, bentTubeProfileWidth: 20, bentTubeWall: 1.5, bentTubeSegments: CORNER };

  it.each(PLACES)("moves one end along the tube and leaves the rest where it stands: %s", (_name, placed, stretch) => {
    const shape = tube(fields, placed, stretch);
    for (const [key, other] of [["tube-start", "tube-end"], ["tube-end", "tube-start"]] as const) {
      for (const length of [60, 12.5, 0]) {
        const next = pulled(shape, key, length);
        const end = at(shape, key);
        near(at(next, other).point, at(shape, other).point);
        near(at(next, key).point, end.point.clone().addScaledVector(end.way, (length - 25) * end.factor));
        // The bend and the other leg keep their settings.
        expect(next.bentTubeSegments!.map(({ bendAngle, bendRadius }) => [bendAngle, bendRadius])).toEqual([[90, 15], [0, 15]]);
        expect(next.bentTubeSegments!.map((segment) => segment.length)).toEqual(key === "tube-start" ? [length, 25] : [25, length]);
      }
    }
  });

  it("gives an end right after a bend a straight piece of its own", () => {
    const shape = tube({ ...fields, bentTubeSegments: [CORNER[0]] });
    expect(at(shape, "tube-end")).toMatchObject({ length: 0, segment: 1 });
    expect(pulled(shape, "tube-end", 30).bentTubeSegments).toMatchObject([CORNER[0], { length: 30, bendAngle: 0 }]);
    // Pushed inwards nothing is added.
    expect(pulled(shape, "tube-end", -5).bentTubeSegments).toHaveLength(1);
    const full = tube({ ...fields, bentTubeProfile: "round", bentTubeSegments: Array.from({ length: 12 }, () => ({ length: 5, bendAngle: 10, bendRadius: 40, roll: 0 })) });
    expect(bentTubeEnds(full).map((end) => end.key)).toEqual(["tube-start"]);
  });

  it("keeps the straight run a dovetail end needs, and some length of a tube that is one straight piece", () => {
    const joined = tube({ ...fields, channelDovetail: "both" });
    const start = at(joined, "tube-start");
    expect(start.min).toBeGreaterThan(15);
    expect(bentTubeEndPatch(joined, "tube-start", 0)!.length).toBe(start.min);
    expect(pulled(joined, "tube-start", 0).channelDovetail).toBe("both");
    const straight = tube({ ...fields, bentTubeSegments: [{ length: 40, bendAngle: 0, bendRadius: 15, roll: 0 }] });
    expect(bentTubeEndPatch(straight, "tube-end", -10)!.length).toBe(1);
  });

  it("pulls the side branch of a T piece too", () => {
    for (const [, placed, stretch] of PLACES) {
      const shape = tube({ ...fields, bentTubeSegments: [{ length: 60, bendAngle: 0, bendRadius: 15, roll: 0 }], channelBranch: "tail", channelBranchLength: 30 }, placed, stretch);
      const branch = at(shape, "tube-branch");
      const next = pulled(shape, "tube-branch", 48);
      expect(next.channelBranchLength).toBe(48);
      near(at(next, "tube-branch").point, branch.point.clone().addScaledVector(branch.way, 18 * branch.factor));
      near(at(next, "tube-start").point, at(shape, "tube-start").point);
      near(at(next, "tube-end").point, at(shape, "tube-end").point);
      expect(bentTubeEndPatch(shape, "tube-branch", 1)!.length).toBe(20);
      expect(bentTubeEndPatch(shape, "tube-end", 1)!.length).toBe(40);
    }
  });

  it("is not there on a lid that follows its channel, nor on another body", () => {
    expect(bentTubeEnds({ ...tube(fields), bentTubeLid: { of: "channel", play: 0.2 } } as WorkplaneShape)).toEqual([]);
    expect(bentTubeEnds({ ...tube(fields), bentTubeLid: { play: 0.2 } } as WorkplaneShape)).toHaveLength(2);
    expect(bentTubeEnds({ ...tube(fields), kind: "box" } as WorkplaneShape)).toEqual([]);
  });

  it("keeps a detached lid's own size and leaves its opposite ends in place on pull, panel patch, and MCP patch", () => {
    const lidFields: BentTubeShapeFields = { ...fields, bentTubeLid: { play: 0.2 } };
    for (const [name, placed, stretch] of [PLACES[0], PLACES[2], PLACES[4]] as const) {
      const lid = tube(lidFields, placed, stretch);
      for (const [key, other] of [["tube-start", "tube-end"], ["tube-end", "tube-start"]] as const) {
        const next = pulled(lid, key, 60);
        const end = at(lid, key);
        const expectedNatural = bentTubeNaturalDimensions({ ...lidFields, bentTubeSegments: next.bentTubeSegments });
        expect(next.width, `${name} ${key} width`).toBeCloseTo(expectedNatural.width * stretch[0], 6);
        expect(next.height, `${name} ${key} height`).toBeCloseTo(expectedNatural.height * stretch[1], 6);
        expect(next.depth, `${name} ${key} depth`).toBeCloseTo(expectedNatural.depth * stretch[2], 6);
        near(at(next, other).point, at(lid, other).point);
        near(at(next, key).point, end.point.clone().addScaledVector(end.way, (60 - 25) * end.factor));
      }
    }
    // Detached T-piece lid: pulling the side branch keeps the lid's own size and opening placement.
    const teeLidFields: BentTubeShapeFields = {
      ...fields,
      bentTubeSegments: [{ length: 60, bendAngle: 0, bendRadius: 15, roll: 0 }],
      channelBranch: "plain",
      channelBranchLength: 30,
      bentTubeLid: { play: 0.2 },
    };
    for (const [, placed, stretch] of [PLACES[0], PLACES[4]] as const) {
      const teeLid = tube(teeLidFields, placed, stretch);
      const branch = at(teeLid, "tube-branch");
      const next = pulled(teeLid, "tube-branch", 50);
      const expectedNatural = bentTubeNaturalDimensions({ ...teeLidFields, channelBranchLength: 50 });
      expect(next.width).toBeCloseTo(expectedNatural.width * stretch[0], 6);
      expect(next.height).toBeCloseTo(expectedNatural.height * stretch[1], 6);
      expect(next.depth).toBeCloseTo(expectedNatural.depth * stretch[2], 6);
      near(at(next, "tube-branch").point, branch.point.clone().addScaledVector(branch.way, 20 * branch.factor));
      near(at(next, "tube-start").point, at(teeLid, "tube-start").point);
      near(at(next, "tube-end").point, at(teeLid, "tube-end").point);
    }
    // Direct bentTubeParameterPatch on a detached lid produces the lid's own natural size.
    const flatLid = tube(lidFields);
    const panelPatch = bentTubeParameterPatch(flatLid, { bentTubeSegments: [{ ...CORNER[0] }, { ...CORNER[1], length: 60 }] });
    const lidNaturalAfter = bentTubeNaturalDimensions({ ...lidFields, bentTubeSegments: [{ ...CORNER[0] }, { ...CORNER[1], length: 60 }] });
    expect(panelPatch.width).toBeCloseTo(lidNaturalAfter.width, 6);
    expect(panelPatch.height).toBeCloseTo(lidNaturalAfter.height, 6);
    expect(panelPatch.depth).toBeCloseTo(lidNaturalAfter.depth, 6);
    // AI bridge (mcpBentTubePatch) also uses the lid's own natural size when updating a detached lid.
    const mcpSource = editorSource("function mcpBentTubePatch(", "/**\n * A rib's foot");
    const mcpJs = ts.transpileModule(`${mcpSource}\nreturn mcpBentTubePatch;`, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
    const mcpBentTubePatch = new Function(
      "mcpBentTubeSegments", "normalizedBentTubeFields", "bentTubeNaturalDimensions", "mcpOptionalNumber", mcpJs,
    )(
      (value: unknown) => value,
      normalizedBentTubeFields,
      bentTubeNaturalDimensions,
      (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : undefined),
    ) as (shape: WorkplaneShape, params: Record<string, unknown>) => Partial<WorkplaneShape>;
    const mcpLidPatch = mcpBentTubePatch(flatLid, { bentTubeSegments: [{ ...CORNER[0] }, { ...CORNER[1], length: 60 }] });
    expect(mcpLidPatch.width).toBeCloseTo(lidNaturalAfter.width, 6);
    expect(mcpLidPatch.height).toBeCloseTo(lidNaturalAfter.height, 6);
    expect(mcpLidPatch.depth).toBeCloseTo(lidNaturalAfter.depth, 6);
    // A plain (non-lid) tube keeps its own natural size.
    const plainTube = tube(fields);
    const mcpPlainPatch = mcpBentTubePatch(plainTube, { bentTubeSegments: [{ ...CORNER[0] }, { ...CORNER[1], length: 60 }] });
    const plainNaturalAfter = bentTubeNaturalDimensions({ ...fields, bentTubeSegments: [{ ...CORNER[0] }, { ...CORNER[1], length: 60 }] });
    expect(mcpPlainPatch.width).toBeCloseTo(plainNaturalAfter.width, 6);
    expect(mcpPlainPatch.height).toBeCloseTo(plainNaturalAfter.height, 6);
    expect(mcpPlainPatch.depth).toBeCloseTo(plainNaturalAfter.depth, 6);
  });

  it("omits tube-segment class and skips setBentTubePick when clicking tube-end right after a bend", () => {
    const endingInBend = tube({ ...fields, bentTubeSegments: [CORNER[0]] });
    const camera = new THREE.PerspectiveCamera(40, 800 / 600, 0.1, 5000);
    camera.position.set(12, 160, 180);
    camera.lookAt(12, 5, -7);
    camera.updateMatrixWorld();
    const state = {
      camera,
      renderer: { domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600 }), closest: () => null } },
      scene: new THREE.Scene(),
      transformGuideLayer: new THREE.Group(),
    } as unknown as ThreeState;
    const handlesOf = (source: WorkplaneShape) => {
      let overlay: TransformOverlayState | null = null;
      const ref = { current: null as TransformOverlayState | null };
      syncTransformOverlay(state, [source], [source.id], ref, (next) => {
        overlay = (typeof next === "function" ? next(overlay) : next) as TransformOverlayState | null;
      }, "normal" as never);
      return overlay ? (overlay as TransformOverlayState).handles : [];
    };
    const beforeHandles = handlesOf(endingInBend);
    const endHandle = beforeHandles.find((h) => h.key === "tube-end")!;
    const startHandle = beforeHandles.find((h) => h.key === "tube-start")!;
    expect(startHandle.className).toContain("tube-segment-0");
    expect(endHandle.className).not.toContain("tube-segment-");
    expect(linkedFieldsForHandle(endHandle.kind, endHandle.key, endHandle.className)).toEqual([]);
    // Once pulled out, segment 1 exists and tube-end links to it.
    const afterPull = pulled(endingInBend, "tube-end", 30);
    const afterEndHandle = handlesOf(afterPull).find((h) => h.key === "tube-end")!;
    expect(afterEndHandle.className).toContain("tube-segment-1");
    expect(linkedFieldsForHandle(afterEndHandle.kind, afterEndHandle.key, afterEndHandle.className)).toEqual(["bentTubeSegmentLength:1"]);

    // Clicking tube-end right after a bend in WorkplaneViewport.finishTransform must not emit an out-of-range pick.
    const viewport = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8").replace(/\r\n/g, "\n");
    const from = viewport.indexOf("    if (!transform.hasMoved && isBentTubeEndKey(transform.handleKey)) {");
    const to = viewport.indexOf("    // A turn with Alt is made on the copies", from);
    expect(from).toBeGreaterThan(-1);
    expect(to).toBeGreaterThan(from);
    const js = ts.transpileModule(viewport.slice(from, to), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
    const runClick = (startShape: WorkplaneShape, handleKey: BentTubeEndKey, hasMoved = false) => {
      const picks: Array<{ shapeId: string; index: number }> = [];
      const scope: Record<string, unknown> = {
        transform: { hasMoved, handleKey, startShape },
        shapesRef: { current: [startShape] },
        setBentTubePick: (updater: (current: { count: number } | null) => { shapeId: string; index: number }) => {
          picks.push(updater(null));
        },
      };
      const modules = [bentTubeEndsModule, bentTubeGeometryModule] as unknown as Record<string, unknown>[];
      const names = new Proxy(scope, {
        has: (own, name) => typeof name === "string" && (name in own || modules.some((m) => name in m)),
        get: (own, name) => (typeof name !== "string" ? undefined : name in own ? own[name] : modules.find((m) => name in m)?.[name]),
      });
      new Function("names", `with (names) { ${js} }`)(names);
      return picks;
    };
    expect(runClick(endingInBend, "tube-end")).toEqual([]);
    expect(runClick(endingInBend, "tube-start")).toMatchObject([{ shapeId: "tube", index: 0 }]);
    expect(runClick(afterPull, "tube-end")).toMatchObject([{ shapeId: "tube", index: 1 }]);
    expect(runClick(afterPull, "tube-end", true)).toEqual([]);
  });
});
