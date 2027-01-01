import type { CadModifierDeflection } from "@/lib/cadModifierTypes";
import type { CableCut } from "@/lib/tagCableOffset";
import type { SketchLoftSection } from "@/lib/cadSketchLoft";
import type { SketchInset, SketchProfile, SketchRevolveSmoothness, SketchStroke } from "@/types/layerling";

/** One layer of a body built in straight layers (cadPrismStack.ts): an outline pulled up from `from` to `to`, added to the body or cut out of it. */
export type SketchPrism = {
  op: "add" | "cut";
  profile: SketchProfile;
  from: number;
  to: number;
  /** Pulled along z instead of up, the outline's own z being the height. */
  turned?: true;
};

/**
 * A stored body cut into facets again, at `deflection` (`capped` where the mesh would stray from a torus face, as the
 * edge tool does): for bodies an old Chamfillet meshed far finer than needed (Discussion #1042, lib/cadMeshRelief.ts).
 */
export type SketchCadRemeshRequest = {
  type: "remesh";
  requestId: number;
  brep: string;
  deflection: CadModifierDeflection;
  capped: CadModifierDeflection;
};

export type SketchCadBuildRequest = SketchCadRemeshRequest | {
  type: "build";
  requestId: number;
  profile: SketchProfile;
  height: number;
  /** Set for a revolve: the sketch is turned about the vertical axis instead of pulled up by `height`. */
  revolve?: { startAngle: number; sweepAngle: number; smoothness?: SketchRevolveSmoothness };
  /** Set for a sweep (#400): the outlines are the cross-section, the construction line is the path they are pulled along. */
  sweep?: true;
  /** Set for a stroked or widened sketch: the kernel moves the outlines itself (cadSketchStroke.ts). */
  stroke?: SketchStroke;
  /** Set for a sketch built set in from its outlines (the face tool): the kernel moves them itself (cadSketchInset.ts). */
  inset?: SketchInset;
  /** Set for a stroke with a cutting edge (#982): the top edges get a 45° chamfer reaching this far in, in mm. */
  topChamfer?: number;
  /** Set for a loft through sketches: its sections, lowest first, each placed where its body stands, and whether it runs smoothly through more than two; `profile` is the lowest one, for the fineness. */
  loft?: { sections: SketchLoftSection[]; smooth?: boolean };
  /** Set for a name tag with a cable channel that was offset (tagCableOffset.ts): the channel is cut along the outline's prism. */
  cable?: { cut: CableCut; bounds: { minX: number; maxX: number; minZ: number; maxZ: number } };
  /** Set for a body built in straight layers (cadPrismStack.ts), at `deflection`; `profile` is its first layer's outline. */
  prisms?: SketchPrism[];
  /** What a body in layers holds, in mm³, as the 2D kernel works it out: the CAD kernel's is measured against it. */
  volume?: number;
  deflection?: CadModifierDeflection;
};

/** The message of the error the worker answers with when the kernel cannot chamfer a cutting edge along the outline. */
export const SKETCH_EDGE_FAILED = "stroke-edge-failed";

/** The message of the error the worker answers with when a stroke is for the polygon route to build. */
export const SKETCH_STROKE_UNSUPPORTED = "stroke-unsupported";

/** The message of the error the worker answers with when an inset is for the polygon route to build. */
export const SKETCH_INSET_UNSUPPORTED = "inset-unsupported";

export type SketchCadBuildResponse =
  | {
      type: "built";
      requestId: number;
      positions: Float32Array;
      normals: Float32Array;
      indices: Uint32Array;
      triangleCount: number;
      brep: string;
      /** How finely the body was cut, kept with it so that an edge treatment later does not cut it coarser (#573). */
      deflection: CadModifierDeflection;
    }
  | { type: "error"; requestId: number; message: string };
