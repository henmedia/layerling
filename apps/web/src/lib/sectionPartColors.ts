import type { CrossSection, ManifoldToplevel } from "manifold-3d";
import type { MeshData } from "@/lib/editorMeshCore";
import { freeManifold, noteManifoldFault } from "@/lib/manifoldHandle";
import type { SectionMeshesResult } from "@/lib/sectionMeshes";
import { loopArea, type SectionBody, type SectionLoop } from "@/lib/sectionSvg";

/*
 * The cut of a group in several colours (Multicolor), divided among its parts. The group is one body, so its cut is one
 * area; the parts are cut by the same plane, and each colour takes the area its parts cover. Only the colours come from
 * here: together the pieces are exactly the area of the body's own cut, holes left out.
 */

export type SectionColorPiece = NonNullable<SectionBody["pieces"]>[number];

/** What is left of an area below this many square millimetres is rounding. */
const NOTHING = 1e-6;

const polygons = (loops: readonly SectionLoop[]) => loops
  .filter((loop) => loop.closed && loop.points.length >= 3)
  .map((loop) => loop.points.map(({ u, v }) => [u, v] as [number, number]));

function distanceToOutline(u: number, v: number, outline: readonly (readonly [number, number])[]) {
  let best = Infinity;
  for (let index = 0, last = outline.length - 1; index < outline.length; last = index, index += 1) {
    const [au, av] = outline[last];
    const [bu, bv] = outline[index];
    const [du, dv] = [bu - au, bv - av];
    const length = du * du + dv * dv;
    const along = length > 0 ? Math.min(1, Math.max(0, ((u - au) * du + (v - av) * dv) / length)) : 0;
    best = Math.min(best, Math.hypot(u - au - along * du, v - av - along * dv));
  }
  return best;
}

/**
 * The body's cut (`loops`) divided among the colours of its parts, cut by the same plane. Where parts overlap the first
 * one has the area, as on the surface of the group; a part that would vanish that way, lying wholly inside another, is
 * shown instead, the smallest on top. What no part covers (a fillet between two of them) takes the nearest part's
 * colour. Null where there is nothing to divide: fewer than two colours in the cut, or an outline that is not closed.
 */
export function sectionColorPieces(runtime: ManifoldToplevel, loops: readonly SectionLoop[], parts: readonly SectionColorPiece[]): SectionColorPiece[] | null {
  const met = parts.filter((part) => part.loops.some((loop) => loop.closed));
  if (met.length === 0 || loops.length === 0 || loops.some((loop) => !loop.closed)) return null;
  const colourOf = (part: SectionColorPiece) => part.color.toLowerCase();
  if (new Set(met.map(colourOf)).size < 2) return [{ color: met[0].color, loops: [...loops] }];
  const made = new Set<CrossSection>();
  const keep = (section: CrossSection) => {
    made.add(section);
    return section;
  };
  try {
    const whole = keep(new runtime.CrossSection(polygons(loops), "EvenOdd"));
    // Outlines that cross one another are filled in another way by the cut face: such a cut stays whole.
    const filled = loops.reduce((sum, loop) => sum + loopArea(loop.points), 0);
    if (Math.abs(whole.area() - Math.abs(filled)) > 1e-4 * Math.max(1, whole.area())) return null;
    const regions = met.map((part) => {
      const region = keep(keep(new runtime.CrossSection(polygons(part.loops), "NonZero")).intersect(whole));
      return { part, region, area: region.area() };
    }).filter(({ area }) => area > NOTHING);

    const inside: typeof regions = [];
    const first: typeof regions = [];
    let taken: CrossSection | null = null;
    for (const entry of regions) {
      if (taken && keep(entry.region.subtract(taken)).area() <= Math.max(NOTHING, entry.area * 1e-4)) {
        inside.push(entry);
        continue;
      }
      first.push(entry);
      taken = taken ? keep(taken.add(entry.region)) : entry.region;
    }

    const byColour = new Map<string, { color: string; sections: CrossSection[] }>();
    const give = (part: SectionColorPiece, section: CrossSection) => {
      const own = byColour.get(colourOf(part));
      if (own) own.sections.push(section);
      else byColour.set(colourOf(part), { color: part.color, sections: [section] });
    };
    let rest = whole;
    for (const { part, region } of [...inside.sort((a, b) => a.area - b.area), ...first]) {
      const own = keep(region.intersect(rest));
      if (own.area() <= NOTHING) continue;
      give(part, own);
      rest = keep(rest.subtract(region));
    }
    if (rest.area() > NOTHING && regions.length > 0) {
      const outlines = regions.map(({ part, region }) => ({ part, outlines: region.toPolygons() }));
      for (const island of rest.decompose()) {
        keep(island);
        const points = island.toPolygons().flat();
        // Between finely meshed parts lie hundreds of slivers no eye sees: one point of each will do.
        const [low, high] = [island.bounds().min, island.bounds().max];
        const sliver = island.area() < 0.005 * Math.max(high[0] - low[0], high[1] - low[1]);
        const step = sliver ? points.length : Math.max(1, Math.floor(points.length / 12));
        let [nearest, least] = [outlines[0].part, Infinity];
        for (const candidate of outlines) {
          let sum = 0;
          for (let index = 0; index < points.length; index += step) {
            let best = Infinity;
            for (const outline of candidate.outlines) best = Math.min(best, distanceToOutline(points[index][0], points[index][1], outline));
            sum += best;
          }
          if (sum < least - 1e-9) [nearest, least] = [candidate.part, sum];
        }
        give(nearest, island);
      }
    }
    if (byColour.size === 0) return null;
    if (byColour.size === 1) return [{ color: [...byColour.values()][0].color, loops: [...loops] }];
    return [...byColour.values()].map(({ color, sections }) => {
      const joined = sections.length === 1 ? sections[0] : keep(runtime.CrossSection.union(sections));
      const outlines = joined.toPolygons();
      const own = outlines.map((outline) => ({ closed: true, points: outline.map(([u, v]) => ({ u, v })) }));
      // Triangles of their own: pieces often touch themselves in a corner, which outlines alone do not tell apart.
      return { color, loops: own, cap: { points: own.flatMap((loop) => loop.points), triangles: runtime.triangulate(outlines).flat() } };
    });
  } finally {
    made.forEach(freeManifold);
  }
}

/** The pieces of each body of the cut that is a group in several colours (sectionColorPieces); undefined for the others. */
export function sectionPiecesOfBodies(
  runtime: ManifoldToplevel,
  { parts, colorGroups }: Pick<SectionMeshesResult, "parts" | "colorGroups">,
  loopsOfBodies: readonly SectionLoop[][],
  slice: (mesh: MeshData) => SectionLoop[],
): (SectionColorPiece[] | undefined)[] {
  const cut = new Map<number, SectionColorPiece[]>();
  return loopsOfBodies.map((loops, index) => {
    const group = parts[index]?.colorGroup;
    if (group === undefined || !colorGroups?.[group] || loops.length === 0) return undefined;
    if (!cut.has(group)) cut.set(group, colorGroups[group].map(({ mesh, color }) => ({ color, loops: slice(mesh) })));
    try {
      return sectionColorPieces(runtime, loops, cut.get(group)!) ?? undefined;
    } catch (error) {
      // Only the colours are missing then: the body keeps its cut in the group's colour.
      noteManifoldFault(error);
      return undefined;
    }
  });
}

/** The bodies of the cut for a drawing: a divided group gives one body per colour, in the group's name. */
export function sectionBodiesInColours<T extends SectionBody>(bodies: readonly T[]): T[] {
  return bodies.flatMap((body) => (body.pieces ? body.pieces.map(({ color, loops }) => ({ ...body, color, loops, pieces: undefined })) : [body]));
}
