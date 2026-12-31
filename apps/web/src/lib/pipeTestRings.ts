import { groupedShape } from "@/lib/editorBooleans";
import { t } from "@/lib/i18n";
import { createLocalId } from "@/lib/localIds";
import { pipeFittingFieldsOf, pipeFittingPlan, type PipeFittingEndId, type PipeFittingFields } from "@/lib/pipeFittingPlan";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Test rings for a pipe fitting (Discussion #3212): the opening of each end as a low ring, with the diameters, wall and
 * clearance the fitting itself has there. Printed in minutes, they show whether the pipes fit before the whole fitting
 * is printed. They are plain tubes, so they are exact bodies and change like any tube.
 */

/** How high a ring is, in mm: enough to feel the fit. An end that is shorter gives a ring of its own length. */
export const PIPE_TEST_RING_HEIGHT = 8;
/** The room between two rings, in mm. */
export const PIPE_TEST_RING_GAP = 5;

const round4 = (value: number) => Math.round(value * 1e4) / 1e4;

export type PipeTestRing = {
  /** The ends this ring stands for: ends that are alike share one. */
  ends: PipeFittingEndId[];
  outerDiameter: number;
  innerDiameter: number;
  height: number;
};

/** The rings a fitting needs, in the order of its ends. */
export function pipeTestRings(fields: PipeFittingFields): PipeTestRing[] {
  const plan = pipeFittingPlan(fields);
  const rings: PipeTestRing[] = [];
  for (const id of plan.activeEnds) {
    const end = plan.ends[id];
    const ring = {
      outerDiameter: round4(2 * end.rimOuterRadius),
      innerDiameter: round4(2 * end.rimInnerRadius),
      height: Math.min(PIPE_TEST_RING_HEIGHT, end.length),
    };
    const same = rings.find((other) =>
      Math.abs(other.outerDiameter - ring.outerDiameter) < 1e-6
      && Math.abs(other.innerDiameter - ring.innerDiameter) < 1e-6
      && Math.abs(other.height - ring.height) < 1e-6);
    if (same) same.ends.push(id);
    else rings.push({ ends: [id], ...ring });
  }
  return rings;
}

/** The rings of a fitting as one new shape, their middle at the origin: a tube, or a bundle of tubes side by side. */
export function pipeTestRingsShape(fitting: WorkplaneShape): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.id === "tube");
  if (!asset) throw new Error(t("fitTest.failed"));
  const rings = pipeTestRings(pipeFittingFieldsOf(fitting));
  const whole = rings.reduce((sum, ring) => sum + ring.outerDiameter, 0) + (rings.length - 1) * PIPE_TEST_RING_GAP;
  let left = -whole / 2;
  const tubes = rings.map((ring) => {
    const x = left + ring.outerDiameter / 2;
    left += ring.outerDiameter + PIPE_TEST_RING_GAP;
    return canonicalizeShape({
      ...makeShapeFromAsset(asset, { x, z: 0 }),
      id: createLocalId("pipe-test-ring"),
      name: t("pipeFitting.testRingName", { ends: ring.ends.map((id) => id.toUpperCase()).join(" + ") }),
      color: fitting.color,
      x,
      z: 0,
      elevation: 0,
      width: ring.outerDiameter,
      depth: ring.outerDiameter,
      size: ring.outerDiameter,
      height: ring.height,
      bevel: round4((ring.outerDiameter - ring.innerDiameter) / 2),
    });
  });
  if (tubes.length === 1) return tubes[0];
  const bundle = groupedShape(tubes);
  if (!bundle) throw new Error(t("fitTest.failed"));
  return canonicalizeShape({ ...bundle, id: createLocalId("pipe-test-rings"), name: t("pipeFitting.testRingsName"), color: fitting.color, groupOperation: "bundle", elevation: 0 });
}
