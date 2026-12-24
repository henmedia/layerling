import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { profileExtrusionSolid, type ProfileSolidOptions } from "@/lib/cadProfileSolid";
import { EGG_RUNOUT, eggLoop, eggLowerOutline, eggPlan, eggScrewSections, eggThreadProfile, eggUpperOutline, type EggFields, type EggOutline, type EggPlan } from "@/lib/eggPlan";
import { threadPartSolid } from "@/lib/threadSolid";

/*
 * The two halves of an egg (Discussion #3018) as exact bodies, side by side as eggPlan.ts lays them out. Slipped and
 * clicked halves are turned from one section each. Screwed ones are turned with a plain cone
 * where the thread goes; the threaded wall is built on its own (threadSolid.ts) and sewn in instead of the cone. Fused
 * and cut in, the thread would be checked against the egg's outside and hollow, which it never touches: that took the
 * kernel twice as long.
 */

/** How far above the seam the threads start, inside the shoulder's cone. */
const THREAD_START = 0.1;

/** z up to y up. */
const Z_TO_Y_UP = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];

function turned(cad: OcctKernel, own: OwnShape, outline: EggOutline, options?: ProfileSolidOptions) {
  return own(profileExtrusionSolid(cad, { kind: "revolution", loops: [eggLoop(outline)], height: 1 }, options));
}

function oneShell(cad: OcctKernel, own: OwnShape, shape: ShapeHandle, what: string) {
  const shells = cad.getSubShapes(shape, "shell").map(own);
  if (shells.length !== 1) throw new Error(`The egg's ${what} came out as ${shells.length} shells`);
  return shells[0];
}

/** A thread standing on z, from just above the seam to `top` above it. */
function threadOnSeam(cad: OcctKernel, own: OwnShape, plan: EggPlan, role: "rod" | "bore", major: number, top: number) {
  const joint = plan.joint!;
  const body = own(threadPartSolid(cad, {
    role, profile: eggThreadProfile(joint), major, minor: major - joint.depth, pitch: joint.pitch, hand: -1,
    height: top - THREAD_START, shaftBottom: 0, chamfer: 0, chamferLow: 0, chamferBottom: false,
  }));
  // threadPartSolid stands on y; back to z, then up.
  return own(cad.transform(body, [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, plan.seam + THREAD_START]));
}

/** `body` with the wall of `threaded` in place of its cone between the two heights: the same two circles bound both. */
function withWall(cad: OcctKernel, own: OwnShape, body: ShapeHandle, threaded: ShapeHandle, from: number, to: number, what: string) {
  const at = (value: number, height: number) => Math.abs(value - height) < 1e-3;
  const faces = (shape: ShapeHandle) => cad.getSubShapes(shape, "face").map(own).map((face) => ({ face, box: cad.getBoundingBox(face), kind: cad.surfaceType(face) }));
  const around = faces(body);
  const kept = around.filter(({ box, kind }) => !(kind === "cone" && at(box.zmin, from) && at(box.zmax, to)));
  if (kept.length !== around.length - 1) throw new Error(`The egg's ${what} has no single cone for its thread`);
  // The threaded piece's own two ends are inside the half.
  const wall = faces(threaded).filter(({ box, kind }) => !(kind === "plane" && ((at(box.zmin, from) && at(box.zmax, from)) || (at(box.zmin, to) && at(box.zmax, to)))));
  const sewn = own(cad.sew([...kept, ...wall].map(({ face }) => face), 1e-5));
  const shell = oneShell(cad, own, sewn, what);
  const solid = own(cad.makeSolid(shell));
  return cad.getVolume(solid) > 0 ? solid : own(cad.makeSolid(own(cad.reverseShape(shell))));
}

/** Both halves in the closed egg's place, z up from its bottom. */
function closedHalves(cad: OcctKernel, own: OwnShape, plan: EggPlan, options?: ProfileSolidOptions) {
  const joint = plan.joint!;
  if (joint.kind !== "screw") return { lower: turned(cad, own, eggLowerOutline(plan), options), upper: turned(cad, own, eggUpperOutline(plan), options) };
  const sections = eggScrewSections(plan, 0.4);
  const rod = own(cad.common(threadOnSeam(cad, own, plan, "rod", joint.outer - joint.gap, joint.neck + 1), turned(cad, own, sections.trim)));
  const neck = own(cad.fuse(turned(cad, own, sections.shoulder), rod));
  const socket = own(cad.fuse(turned(cad, own, sections.socket), threadOnSeam(cad, own, plan, "bore", joint.outer, joint.socket - EGG_RUNOUT / 2)));
  const lower = withWall(cad, own, turned(cad, own, sections.lower, options), neck, plan.seam, plan.seam + joint.neck, "lower half");
  const upper = withWall(cad, own, turned(cad, own, sections.upper, options), socket, plan.seam, plan.seam + joint.socket, "upper half");
  return { lower, upper };
}

/** The halves of an egg, each standing on its seam side, in the shape's own frame (y up, the bottom at y = 0). */
export function eggHalvesSolid(cad: OcctKernel, fields: EggFields, options?: ProfileSolidOptions): ShapeHandle {
  const plan = eggPlan(fields);
  if (!plan.joint) throw new Error("A whole egg has no halves");
  return withSolidHandles(cad, (own) => {
    const { lower, upper } = closedHalves(cad, own, plan, options);
    for (const half of [lower, upper]) if (!cad.isValid(half) || !(cad.getVolume(half) > 0)) throw new Error("A half of the egg is not a valid solid");
    // The lower half is turned over (half a turn about x), so it stands on its neck.
    return own(cad.makeCompound([
      own(cad.transform(lower, [1, 0, 0, plan.lowerX, 0, 0, -1, plan.seam + plan.joint!.neck, 0, 1, 0, 0])),
      own(cad.transform(own(cad.transform(upper, Z_TO_Y_UP)), [1, 0, 0, plan.upperX, 0, 1, 0, -plan.seam, 0, 0, 1, 0])),
    ]));
  });
}
