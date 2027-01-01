import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { exportSolidVolume, groupedShape, separateBundleParts, visibleExportShapes } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A bundle made larger is drawn with its parts stretched. A box or a cylinder goes into the file as it stands, as it is
 * the same body at that size - but not where its rim or its roundings are measured in millimetres: those kept their
 * size in the file, the clearance check and the volume while the view showed them larger.
 */
beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await getManifoldRuntime();
});

const made = (kind: string, fields: Partial<WorkplaneShape>, x = 0) => {
  const id = `${kind}-${x}`;
  return canonicalizeShape({ ...makeShapeFromAsset(libraryShapeAssets.find((entry) => entry.kind === kind)!, { x, z: 0, elevation: 0 }), ...fields, id } as WorkplaneShape);
};
const measures = (shape: WorkplaneShape) => {
  const { vertices, faces } = meshForShape(shape);
  let volume = 0;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const face of faces) {
    const [a, b, c] = face.map((index) => vertices[index]);
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    for (const point of [a, b, c]) for (let axis = 0; axis < 3; axis += 1) {
      min[axis] = Math.min(min[axis], point[axis]);
      max[axis] = Math.max(max[axis], point[axis]);
    }
  }
  return { volume, size: max.map((value, axis) => value - min[axis]) };
};
const bundleOf = (part: WorkplaneShape, stretch: [number, number, number]) => {
  const bundle = canonicalizeShape({ ...groupedShape([part, made("box", {}, 80)])!, id: "bundle", groupOperation: "bundle" } as WorkplaneShape);
  const width = (bundle.width ?? bundle.size) * stretch[0];
  const depth = (bundle.depth ?? bundle.size) * stretch[2];
  return canonicalizeShape({ ...bundle, width, depth, height: bundle.height * stretch[1], size: Math.max(width, depth) });
};

describe("parts of a resized bundle with measures in millimetres", () => {
  const cases: [string, string, Partial<WorkplaneShape>, [number, number, number]][] = [
    ["a cylinder widening at the top", "cylinder", { flareTop: 2 }, [1.5, 1.5, 1.5]],
    ["a cylinder with a chamfered rim at the bottom", "cylinder", { flareBottom: 2, flareChamfer: true }, [0.5, 0.5, 0.5]],
    ["a box widening at the top", "box", { flareTop: 2 }, [1.5, 1.5, 1.5]],
    ["a box with rounded edges", "box", { radius: 3 }, [1.5, 1.5, 1.5]],
    ["a box widening at the top, stretched one way", "box", { flareTop: 2 }, [1.6, 1, 1]],
  ];
  it.each(cases)("go out as they are shown: %s", async (_name, kind, fields, stretch) => {
    const part = made(kind, fields);
    const bundle = bundleOf(part, stretch);
    const own = measures(part);
    const wanted = { volume: own.volume * stretch[0] * stretch[1] * stretch[2], size: own.size.map((value, axis) => value * stretch[axis]) };
    for (const out of [visibleExportShapes([bundle]).visible[0], separateBundleParts(bundle)[0]]) {
      const got = measures(out);
      expect(Math.abs(got.volume / wanted.volume - 1)).toBeLessThan(5e-4);
      got.size.forEach((value, axis) => expect(value).toBeCloseTo(wanted.size[axis], 2));
    }
    const { volumeMm3 } = await exportSolidVolume([bundle]);
    expect(Math.abs(volumeMm3 / measures(bundle).volume - 1)).toBeLessThan(5e-4);
  });

  it.each([[1.5, 1.5, 1.5], [1.6, 1, 1]] as [number, number, number][])("go out as they are shown: a hole with rounds in its corners, %f x %f x %f", (...stretch) => {
    const part = made("box", { hole: true, cornerRelief: 4 });
    const own = measures(part);
    const out = visibleExportShapes([bundleOf(part, stretch)]).visible.find((entry) => entry.hole)!;
    const got = measures(out);
    expect(Math.abs(got.volume / (own.volume * stretch[0] * stretch[1] * stretch[2]) - 1)).toBeLessThan(5e-4);
    got.size.forEach((value, axis) => expect(value).toBeCloseTo(own.size[axis] * stretch[axis], 2));
  });

  it("stay a box or a cylinder where the size says it all", () => {
    for (const kind of ["box", "cylinder", "cone"]) {
      const out = visibleExportShapes([bundleOf(made(kind, {}), [1.5, 1.5, 1.5])]).visible[0];
      expect(out.kind).toBe(kind);
      expect(out.importedMesh).toBeUndefined();
    }
  });
});
