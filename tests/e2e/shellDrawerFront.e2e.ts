import { beforeAll, describe, expect, it } from "vitest";
import { drawerLidFacts, lidLatchOnBox } from "@/lib/lidGroup";
import { LID_DEFAULTS, lidForSolid, type LidOptions, type MagnetPostPart } from "@/lib/lidTool";
import { SHELL_INSERT_RULE, shellInsertForSolids } from "@/lib/shellInsert";
import { drawerBench, type DrawerBench, type DrawerCase, type BenchBody, type EdgeBounds } from "./drawerBench";

/*
 * Where the front of a drawer on rails ends below what a lid put onto the box (counter-review of PR #2985). Of its own,
 * beside shellDrawerPrint, so that the two can run at the same time.
 */
describe("a drawer on rails ends its front below what the lid latches and swings over, and only there (PR #2985)", () => {
  let bench: DrawerBench;
  beforeAll(async () => {
    bench = await drawerBench();
  });

  const top = (high: number) => (edge: EdgeBounds) => Math.abs(edge.ymin - high) < 0.01;
  const shapes = {
    sharp: (width: number, high: number, deep: number) => bench.block(width, high, deep),
    round4: (width: number, high: number, deep: number) => bench.rounded(bench.block(width, high, deep), 4, top(high)),
    round6: (width: number, high: number, deep: number) => bench.rounded(bench.block(width, high, deep), 6, top(high)),
    round8: (width: number, high: number, deep: number) => bench.rounded(bench.block(width, high, deep), 8, top(high)),
    frontRound: (width: number, high: number, deep: number) => bench.rounded(bench.block(width, high, deep), 6, (edge) => top(high)(edge) && Math.abs(edge.zmin - deep / 2) < 0.01),
    frontLeans: (width: number, high: number, deep: number) => bench.lofted(bench.rectangle(width, deep), [[-width / 2, deep / 2 - 8], [width / 2, deep / 2 - 8], [width / 2, -deep / 2], [-width / 2, -deep / 2]], high),
    allLean: (width: number, high: number, deep: number) => bench.lofted(bench.rectangle(width, deep), bench.rectangle(width - 10, deep - 10), high),
    wider: (width: number, high: number, deep: number) => bench.lofted(bench.rectangle(width - 16, deep - 16), bench.rectangle(width, deep), high),
    frontLeansOut: (width: number, high: number, deep: number) => bench.lofted([[-width / 2, deep / 2 - 8], [width / 2, deep / 2 - 8], [width / 2, -deep / 2], [-width / 2, -deep / 2]], bench.rectangle(width, deep), high),
    leftInFrontOut: (width: number, high: number, deep: number) => bench.lofted([[-width / 2, deep / 2 - 8], [width / 2, deep / 2 - 8], [width / 2, -deep / 2], [-width / 2, -deep / 2]], [[-width / 2 + 8, deep / 2], [width / 2, deep / 2], [width / 2, -deep / 2], [-width / 2 + 8, -deep / 2]], high),
  };
  /** `degrees` and `at`: turned and set down so on the plate after it was hollowed. */
  type Place = { degrees?: number; at?: [number, number]; high?: number; deep?: number; rails?: "none" };
  type Row = [keyof typeof shapes, number, Partial<LidOptions>, Place?];
  /** The boxes as they were hollowed, or why not: the same one stands under many lids and turns. */
  const hollowed = new Map<string, BenchBody | string>();
  /** `by`: the rule the drawer is made by; `{ rule: undefined }` is a drawer of a design saved up to 1.212.0. */
  const run = ([name, width, more, { degrees = 0, at = [0, 0], high = 40, deep = 70, rails } = {}]: Row, by: { rule: number | undefined } = { rule: SHELL_INSERT_RULE }) => {
    const closed = name === "sharp";
    const given: DrawerCase = { original: shapes[name](width, high, deep), openings: closed ? ["front"] : ["top", "front"], ...(rails ? {} : { rails: { kind: "under", size: 4 } }) };
    // Turned on the plate after it was hollowed: the lid goes by the sides as the box stands then.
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
      // As the design keeps it, in single precision: the last digit of its turn is not the exact one.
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
      // The edge the hinge is in, seen from the drawer, however the lid took the box's sides.
      const hinge = lid.hinge ? back(lid.hinge.knuckles as BenchBody).boundingBox() : null;
      return { front, over: over.isEmpty() ? Infinity : over.boundingBox().min[1], sound, hingeAt: !hinge ? null : hinge.min[2] > 0 ? "over" : hinge.max[2] < 0 ? "behind" : "beside" };
    } catch (error) {
      return (error as Error).message;
    }
  };
  const postSolid = (part: MagnetPostPart) => {
    const upright = part.kind === "cylinder" ? bench.kernel.Manifold.cylinder(part.height, part.width / 2, part.width / 2, 48) : bench.kernel.Manifold.cube([part.width, part.depth, part.height]).translate([-part.width / 2, -part.depth / 2, 0]);
    return upright.rotate([-90, 0, 0]).rotate([0, part.rotation, 0]).translate([part.x, part.elevation, part.z]);
  };

  const inFront: Row[] = [
    ...(["sharp", "round6", "round8", "frontRound", "frontLeans"] as const).flatMap((name) => [35, 100].flatMap((width) => [0, 3].flatMap((hingeKnuckles) => (["flush", "outside"] as const).map((hingeStyle): Row => [name, width, { hinge: true, hingeSide: "front", hingeStyle, hingeKnuckles }])))),
    ...(["frontRound", "frontLeans", "round8"] as const).flatMap((name) => ([[36, "snap", 2], [40, "clip", 2], [50, "slider", 1], [60, "turn", 2], [100, "snap", 2], [100, "clip", 2], [100, "draw", 2]] as const).map(([width, latchStyle, latches]): Row => [name, width, { hinge: true, latchStyle, latches }])),
  ];
  // Many narrow knuckles, thick pins, a box turned by quarters, and posts at the back beside a hinge at the front.
  inFront.push(
    ...(["sharp", "round6", "round8"] as const).flatMap((name) => ([[40, 7, 1.75], [60, 11, 1.75], [30, 0, 4], [100, 15, 3]] as const).map(([width, hingeKnuckles, hingePin]): Row => [name, width, { hinge: true, hingeSide: "front", hingeStyle: "flush", hingeKnuckles, hingePin }])),
    ...(["sharp", "round6"] as const).flatMap((name) => (["right", "back", "left"] as const).map((hingeSide, index): Row => [name, 100, { hinge: true, hingeSide, hingeStyle: "flush" }, { degrees: 90 * (index + 1) }])),
    ["frontRound", 100, { thickness: 4, magnets: true, magnetDiameter: 6, magnetHeight: 2, twoCorners: true, hinge: true, hingeSide: "front", hingeKnuckles: 3 }],
  );
  // Very shallow boxes, where the knuckles reach down past the middle.
  const shallow: Row[] = (["sharp", "round4", "round6", "frontRound", "frontLeans"] as const).flatMap((name) => ([[14, 1.75, 0], [15, 1.75, 3], [18, 3, 0], [22, 4, 3], [22, 4, 7]] as const).map(([high, hingePin, hingeKnuckles]): Row => [name, 60, { hinge: true, hingeSide: "front", hingeStyle: "flush", hingePin, hingeKnuckles }, { high }]));
  shallow.push(...(["round4", "round6", "frontRound"] as const).map((name): Row => [name, 100, { hinge: true, hingeSide: "front", hingeStyle: "flush" }, { high: 12, rails: "none" }]));
  const shallowElsewhere: Row[] = (["sharp", "round4", "frontRound", "allLean"] as const).flatMap((name) => ([[15, { hingeSide: "left", hingeStyle: "flush" }], [22, { hingeSide: "right", hingeStyle: "flush", hingePin: 4, hingeKnuckles: 9 }], [15, { hingeSide: "back", hingeStyle: "flush" }], [22, { hingeSide: "left", hingeStyle: "flush", latchStyle: "snap", latches: 2 }], [22, { hingeSide: "back", hingeStyle: "pivot" }]] as const).map(([high, more]): Row => [name, 100, { hinge: true, ...more }, { high }]));
  // An exact diagonal: which of two sides the lid takes the drawer's for is in the last digit.
  const diagonal: Row[] = (["sharp", "round6"] as const).flatMap((name) => [45, 135, 225, 315].flatMap((degrees) => (["front", "right", "back", "left"] as const).map((hingeSide): Row => [name, 60, { hinge: true, hingeSide, hingeStyle: "flush", hingeKnuckles: name === "sharp" ? 15 : 0 }, { degrees, at: name === "sharp" ? [37.3, -81.7] : [0, 0] }])));
  const besideLatched = [
    ["sharp", 38, 40, { latchStyle: "clip", latches: 2 }], ["sharp", 38, 40, { latchStyle: "clip", latches: 2, latchInPlace: true }], ["sharp", 38, 40, { latchStyle: "draw", latches: 2 }],
    ["round4", 32, 40, { latchStyle: "clip", latches: 1, latchWidth: 18 }], ["round6", 36, 40, { latchStyle: "draw", latches: 1, latchWidth: 18 }],
  ] as const;
  const elsewhere: Row[] = [
    ...(["sharp", "round6", "round8", "frontRound", "frontLeans", "allLean"] as const).flatMap((name): Row[] => [
      [name, 100, { hinge: true, hingeSide: "left", hingeStyle: "flush" }], [name, 100, { hinge: true, hingeSide: "right", hingeStyle: "outside" }],
      [name, 100, { hinge: true, hingeSide: "left", latchStyle: "snap", latches: 2 }], [name, 100, { hinge: true, hingeSide: "left", latchStyle: "draw", latches: 2 }],
      [name, 100, { hinge: true, hingeSide: "back", hingeStyle: "pivot" }], [name, 100, { hinge: true, hingeSide: "back", hingeStyle: "flush" }],
      [name, 100, { thickness: 4, magnets: true, magnetDiameter: 6, magnetHeight: 2 }], [name, 100, { thickness: 4, magnets: true, magnetDiameter: 6, magnetHeight: 2, twoCorners: true, hinge: true }],
      [name, 100, { thickness: 4, cornerScrews: true, cornerScrewSize: "M3", twoCorners: true, hinge: true }],
    ]),
  ];
  /** How many of `rows` a drawer was made for, and those whose front is not where `right` wants it. */
  const measured = (rows: Row[], right: (got: { front: number; over: number; hingeAt: string | null }, row: Row) => boolean) => {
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
  it.each([["sharp", 12], ["round6", 12], ["round8", 12], ["frontRound", 12], ["frontLeans", 10]] as const)("ends below it: %s", (name, least) => {
    const { wrong, seen } = measured(inFront.filter(([one]) => one === name), ({ front, over }) => front < over);
    expect(wrong).toEqual([]);
    expect(seen).toBeGreaterThanOrEqual(least);
  });
  it.each([["sharp", 4], ["round6", 4], ["round8", 4], ["frontRound", 4], ["frontLeans", 4], ["allLean", 4]] as const)("stays as high as the box otherwise: %s", (name, least) => {
    const { wrong, seen } = measured(elsewhere.filter(([one]) => one === name), ({ front }) => Math.abs(front - 40) < 0.01);
    expect(wrong).toEqual([]);
    expect(seen).toBeGreaterThanOrEqual(least);
  });
  it("ends below it in very shallow boxes too, and stays as high as the box for one elsewhere", () => {
    const { wrong, seen } = measured(shallow, ({ front, over }) => front < over);
    expect(wrong).toEqual([]);
    expect(seen).toBeGreaterThanOrEqual(24);
    const other = measured(shallowElsewhere, ({ front }, [, , , place]) => Math.abs(front - place!.high!) < 0.01);
    expect(other.wrong).toEqual([]);
    expect(other.seen).toBeGreaterThanOrEqual(14);
  });
  it.each([45, 135, 225, 315])("ends below a hinge over it, and only below that one, in a box turned by %s degrees", (degrees) => {
    let over = 0;
    const { wrong, seen } = measured(diagonal.filter(([, , , place]) => place!.degrees === degrees), (got) => {
      if (got.hingeAt === "over") over += 1;
      return got.hingeAt === "over" ? got.front < got.over : Math.abs(got.front - 40) < 0.01;
    });
    expect(wrong).toEqual([]);
    expect(seen).toBe(8);
    expect(over).toBe(2);
  });
  it.each(besideLatched)("keeps its whole height on a diagonal with a hinge beside it and latches opposite: %s, %s mm deep, %s high, %o", (name, deep, high, more) => {
    let beside = 0;
    const rows = [45, 135, 225, 315].flatMap((degrees) => (["front", "right", "back", "left"] as const).map((hingeSide): Row => [name, 60, { hinge: true, hingeSide, hingeStyle: "flush", ...more }, { degrees, high, deep }]));
    // Behind the drawer the hinge puts the latches over it.
    const { wrong, seen } = measured(rows, ({ front, over, hingeAt }) => {
      if (hingeAt === "beside") beside += 1;
      return hingeAt === "beside" ? Math.abs(front - high) < 0.01 : front < over;
    });
    expect(wrong).toEqual([]);
    expect([seen, beside]).toEqual([16, 8]);
  });
  // The wall filled to the knuckles' depth joins them, two and two or all in one, and reaches far down behind the front.
  it.each([["wider", 40, 0, 10], ["frontLeansOut", 40, 3, 10], ["frontLeansOut", 60, 0, 10], ["leftInFrontOut", 40, 0, 5]] as const)("ends below the knuckles, not below the wall filled under them, turned or not: %s, %s mm wide, %s knuckles", (name, width, hingeKnuckles, besides) => {
    let over = 0;
    let beside = 0;
    const rows = [0, 45, 135, 225, 315].flatMap((degrees) => (["front", "right", "back", "left"] as const).map((hingeSide): Row => [name, width, { hinge: true, hingeSide, hingeStyle: "flush", hingeWallFill: true, hingeKnuckles }, { degrees, deep: 50 }]));
    // 42 mm to the top of the lid, less the knuckles' 5.35 mm and the room below them.
    const { wrong } = measured(rows, ({ front, hingeAt }) => {
      if (hingeAt === "over") over += 1;
      if (hingeAt === "beside") beside += 1;
      return Math.abs(front - (hingeAt === "over" ? 35.65 : 40)) < 0.02;
    });
    expect(wrong).toEqual([]);
    expect([over, beside]).toEqual([5, besides]);
  });
  it("makes no drawer where the wall filled under the knuckles closes the mouth down to the floor", () => {
    for (const degrees of [0, 45, 135]) for (const hingeSide of ["front", "right"] as const) {
      const got = run(["frontLeans", 60, { hinge: true, hingeSide, hingeStyle: "flush", hingeWallFill: true }, { degrees, deep: 50 }]);
      if (typeof got === "string") expect(got).toMatch(/lipped|tooSmall/);
      else expect(got).toMatchObject({ hingeAt: "beside", front: expect.closeTo(40, 2) });
    }
  });
  it("stays where it was for a drawer of a saved design, made up to 1.212.0", () => {
    const front = { hinge: true, hingeSide: "front", hingeStyle: "flush" } as const;
    const low = run(["round4", 60, front, { high: 15 }], { rule: undefined });
    const turned = run(["sharp", 60, { ...front, hingeSide: "right" }, { degrees: 135 }], { rule: undefined });
    expect([low, turned]).toEqual([expect.objectContaining({ front: expect.closeTo(15, 2) }), expect.objectContaining({ front: expect.closeTo(40, 2), hingeAt: "over" })]);
  });
});
