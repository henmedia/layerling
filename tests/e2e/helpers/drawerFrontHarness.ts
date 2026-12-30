import { drawerLidFacts, lidLatchOnBox } from "@/lib/lidGroup";
import { LID_DEFAULTS, lidForSolid, type LidOptions, type MagnetPostPart } from "@/lib/lidTool";
import { SHELL_INSERT_RULE, shellInsertForSolids } from "@/lib/shellInsert";
import { drawerBench, type DrawerBench, type DrawerCase, type BenchBody, type EdgeBounds } from "../drawerBench";

export type DrawerFrontShapeName =
  | "sharp"
  | "round4"
  | "round6"
  | "round8"
  | "frontRound"
  | "frontLeans"
  | "allLean"
  | "wider"
  | "frontLeansOut"
  | "leftInFrontOut";

/** `degrees` and `at`: turned and set down so on the plate after it was hollowed. */
export type DrawerFrontPlace = { degrees?: number; at?: [number, number]; high?: number; deep?: number; rails?: "none" };
export type DrawerFrontRow = [DrawerFrontShapeName, number, Partial<LidOptions>, DrawerFrontPlace?];

export function createDrawerFrontHarness(bench: DrawerBench) {
  const top = (high: number) => (edge: EdgeBounds) => Math.abs(edge.ymin - high) < 0.01;
  const shapes: Record<DrawerFrontShapeName, (width: number, high: number, deep: number) => BenchBody> = {
    sharp: (width, high, deep) => bench.block(width, high, deep),
    round4: (width, high, deep) => bench.rounded(bench.block(width, high, deep), 4, top(high)),
    round6: (width, high, deep) => bench.rounded(bench.block(width, high, deep), 6, top(high)),
    round8: (width, high, deep) => bench.rounded(bench.block(width, high, deep), 8, top(high)),
    frontRound: (width, high, deep) => bench.rounded(bench.block(width, high, deep), 6, (edge) => top(high)(edge) && Math.abs(edge.zmin - deep / 2) < 0.01),
    frontLeans: (width, high, deep) => bench.lofted(bench.rectangle(width, deep), [[-width / 2, deep / 2 - 8], [width / 2, deep / 2 - 8], [width / 2, -deep / 2], [-width / 2, -deep / 2]], high),
    allLean: (width, high, deep) => bench.lofted(bench.rectangle(width, deep), bench.rectangle(width - 10, deep - 10), high),
    wider: (width, high, deep) => bench.lofted(bench.rectangle(width - 16, deep - 16), bench.rectangle(width, deep), high),
    frontLeansOut: (width, high, deep) => bench.lofted([[-width / 2, deep / 2 - 8], [width / 2, deep / 2 - 8], [width / 2, -deep / 2], [-width / 2, -deep / 2]], bench.rectangle(width, deep), high),
    leftInFrontOut: (width, high, deep) => bench.lofted([[-width / 2, deep / 2 - 8], [width / 2, deep / 2 - 8], [width / 2, -deep / 2], [-width / 2, -deep / 2]], [[-width / 2 + 8, deep / 2], [width / 2, deep / 2], [width / 2, -deep / 2], [-width / 2 + 8, -deep / 2]], high),
  };

  /** The boxes as they were hollowed, or why not: the same one stands under many lids and turns. */
  const hollowed = new Map<string, BenchBody | string>();
  const postSolid = (part: MagnetPostPart) => {
    const upright = part.kind === "cylinder" ? bench.kernel.Manifold.cylinder(part.height, part.width / 2, part.width / 2, 48) : bench.kernel.Manifold.cube([part.width, part.depth, part.height]).translate([-part.width / 2, -part.depth / 2, 0]);
    return upright.rotate([-90, 0, 0]).rotate([0, part.rotation, 0]).translate([part.x, part.elevation, part.z]);
  };

  /** `by`: the rule the drawer is made by; `{ rule: undefined }` is a drawer of a design saved up to 1.212.0. */
  const run = ([name, width, more, { degrees = 0, at = [0, 0], high = 40, deep = 70, rails } = {}]: DrawerFrontRow, by: { rule: number | undefined } = { rule: SHELL_INSERT_RULE }) => {
    const closed = name === "sharp";
    const given: DrawerCase = { original: shapes[name](width, high, deep), openings: closed ? ["front"] : ["top", "front"], ...(rails ? {} : { rails: { kind: "under", size: 4 } }) };
    const back = (solid: BenchBody) => solid.translate([-at[0], 0, -at[1]]).rotate([0, -degrees, 0]);
    const key = JSON.stringify([name, width, high, deep, rails]);
    if (!hollowed.has(key)) {
      try {
        hollowed.set(key, bench.boxFor(given).body);
      } catch (error) {
        hollowed.set(key, (error as Error).message);
      }
    }
    let body = hollowed.get(key)!;
    if (typeof body === "string") return body;
    if (degrees) {
      const { vertProperties, triVerts } = body.rotate([0, degrees, 0]).translate([at[0], 0, at[1]]).getMesh();
      const mesh = new bench.kernel.Mesh({ numProp: 3, vertProperties, triVerts });
      mesh.merge();
      body = new bench.kernel.Manifold(mesh);
    }
    const options = { ...LID_DEFAULTS, type: closed ? "flat" : "plug", ...more } as LidOptions;
    const lid = lidForSolid(bench.kernel, body, options);
    if ("error" in lid) return `lid: ${lid.error.code}`;
    const posts = [...(lid.magnets?.posts ? [lid.magnets.posts] : []), ...(lid.magnets?.postParts ?? []).map(postSolid)];
    const grouped = [...posts, ...(lid.hinge ? [lid.hinge.knuckles] : []), ...(lid.latch ? [lid.latch.body] : [])];
    const loose = lid.latch?.clips && lidLatchOnBox(options.latchStyle) ? [lid.latch.clips] : [];
    const hardware = bench.kernel.Manifold.union([...grouped, ...loose]);
    const drawer = { front: "flat" as const, also: bench.kernel.Manifold.union([body, ...grouped]), hardware, ...drawerLidFacts([options]), ...by };
    try {
      const made = shellInsertForSolids(bench.kernel, body, body, { plain: true, ...(rails ? {} : { rails: "under" as const, railSize: 4 }), ...drawer });
      if ("error" in made) return `drawer: ${made.error}`;
      const inserted = made.insert as BenchBody;
      const front = back(inserted).trimByPlane([0, 0, 1], back(body).boundingBox().max[2] + 0.05).boundingBox().max[1];
      const over = back(hardware).trimByPlane([0, 0, 1], 0);
      const sound = inserted.status() === "NoError" && inserted.decompose().length === 1 && bench.inTheWay(back(inserted), back(body), [0, 1]) < 0.05;
      const hinge = lid.hinge ? back(lid.hinge.knuckles as BenchBody).boundingBox() : null;
      return { front, over: over.isEmpty() ? Infinity : over.boundingBox().min[1], sound, hingeAt: !hinge ? null : hinge.min[2] > 0 ? "over" : hinge.max[2] < 0 ? "behind" : "beside" };
    } catch (error) {
      return (error as Error).message;
    }
  };

  /** How many of `rows` a drawer was made for, and those whose front is not where `right` wants it. */
  const measured = (rows: DrawerFrontRow[], right: (got: { front: number; over: number; hingeAt: string | null }, row: DrawerFrontRow) => boolean) => {
    const wrong: string[] = [];
    let seen = 0;
    for (const row of rows) {
      const got = run(row);
      if (typeof got === "string") continue;
      seen += 1;
      if (!got.sound || !right(got, row)) wrong.push(`${JSON.stringify(row)}: ${JSON.stringify(got)}`);
    }
    return { wrong, seen };
  };

  return { run, measured };
}

export { drawerBench };
