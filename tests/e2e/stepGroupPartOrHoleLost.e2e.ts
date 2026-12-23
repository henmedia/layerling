import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { groupedShape } from "@/lib/editorBooleans";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * After Issue #2847: the STEP export cut and joined a group without looking at what came out. With coordinates rounded in the
 * seventh digit the CAD kernel now and then cuts a hole in part or not at all, or leaves a part out of a join, valid and
 * without a word: of 1,919 groups of boxes put together at random 44 went into the file with a hole or a part missing.
 */

vi.mock("@/lib/brepKernel", async () => {
  // An object of its own, so that a test can put another cut in.
  const brep = { ...(await import("brepjs")) };
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let brep: typeof import("brepjs");
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

beforeAll(async () => {
  brep = await import("brepjs");
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

function shape(overrides: Partial<WorkplaneShape>): WorkplaneShape {
  return { id: Math.random().toString(36).slice(2), name: "Shape", kind: "box", color: "#0098c7", x: 0, z: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...overrides } as WorkplaneShape;
}

async function exportedVolume(shapes: WorkplaneShape[]) {
  const { blob, skipped, exportedCount } = await exportShapesToStep(shapes);
  const back = await brep.importSTEP(blob);
  if (!back.ok) throw new Error("the STEP file does not read back");
  const volume = brep.measureVolume(back.value);
  if (!volume.ok) throw new Error("measureVolume failed");
  return { volume: volume.value, skipped, exportedCount };
}

/** What went wrong before, what the group holds in mm3, and its boxes: x, z, elevation, width, depth, height, hole. */
const GROUPS: Array<[string, number, number[][]]> = [
  ["a part left out of the join", 170, [
    [250.29693603515625, -39.8057746887207, 6.462604999542236, 7.999999846475018, 1.999999705619316, 7.999999943842311, 0],
    [254.29693603515625, -40.8057746887207, 9.462605476379395, 1.9999999577231746, 9.9999998533978, 4.000000256821581, 0],
    [253.79693603515625, -42.3057746887207, 10.462605476379395, 7.000000000307999, 2.999999776544548, 2.9999997842159116, 1],
    [252.79693603515625, -39.3057746887207, 7.462604999542236, 2.9999997168248664, 4.99999987553227, 2.0000002708544877, 1],
    [255.79693603515625, -43.3057746887207, 4.462604999542236, 3.0000000513782776, 9.000000114712742, 4.000000177057553, 1],
  ]],
  ["two holes cut only in part", 204, [
    [3.5640485286712646, 6.808780193328857, 10.11708927154541, 4.999999763022514, 1.999999919398998, 3.0000001389564654, 0],
    [4.0640482902526855, 13.3087797164917, 4.117088794708252, 8.00000024131248, 2.9999997388457484, 4.9999997804930105, 0],
    [6.5640482902526855, 6.808780193328857, 7.117088794708252, 3.0000001460310224, 1.9999997433930174, 2.000000006444534, 0],
    [4.5640482902526855, 10.8087797164917, 7.117088794708252, 6.999999713277635, 6.000000257217446, 3.000000053601554, 0],
    [3.0640485286712646, 8.3087797164917, 7.117088794708252, 4.000000281313627, 5.000000038119905, 3.9999998812346265, 1],
    [2.5640485286712646, 7.308780193328857, 7.117088794708252, 3.0000001103700984, 6.999999790245908, 6.000000262975453, 1],
  ]],
  ["a part cut away whole that a hole only reaches into", 393, [
    [7.033108234405518, 5.719891548156738, 8.94973087310791, 4.000000257535328, 6.999999996263137, 8.000000194544214, 0],
    [10.033108711242676, 7.219891548156738, 4.949731349945068, 7.999999704589957, 8.000000043412012, 4.000000025668831, 0],
    [14.033108711242676, 9.719891548156738, 5.949731349945068, 2.0000000160417555, 3.0000002137807327, 11.000000212777486, 0],
    [11.033108711242676, 3.2198917865753174, 6.949731349945068, 12.000000151223364, 8.00000001109961, 5.999999951154168, 1],
  ]],
  ["a join that comes back empty", 81, [
    [15.010348320007324, 3.134772300720215, 8.852348327636719, 1.9999999462388056, 3.0000000356066363, 3.0000002407372417, 0],
    [14.510348320007324, 3.134772300720215, 5.8523478507995605, 3.0000002708206677, 7.000000082963166, 1.9999999619279227, 0],
    [14.010348320007324, 5.134772300720215, 8.852348327636719, 1.9999997225961073, 3.0000002727745096, 2.9999999211860997, 0],
    [15.510348320007324, 7.634772300720215, 11.852348327636719, 3.00000017477414, 5.99999982897514, 2.0000001851746965, 0],
    [11.010348320007324, 5.634772300720215, 4.8523478507995605, 12.000000031125078, 7.999999919181903, 4.000000090242071, 1],
  ]],
  ["two of three parts lost", 615, [
    [8.234344482421875, 0.9034063816070557, 12.657970428466797, 7.999999941444448, 9.999999856825491, 2.000000266038544, 0],
    [6.734344482421875, -1.0965936183929443, 5.657970428466797, 9.000000109812047, 6.000000011074898, 9.00000013582284, 0],
    [10.234344482421875, 1.4034063816070557, 6.657970428466797, 1.9999997744523994, 11.000000021476783, 8.999999760292017, 0],
    [7.734344482421875, 3.9034063816070557, 11.657970428466797, 3.0000002279238323, 5.999999715851612, 2.999999718041721, 1],
  ]],
  ["a hole not cut", 98, [
    [-39.27501678466797, 40.002933502197266, 10.925450325012207, 3.9999999958984302, 10.000000064914591, 2.0000002195330957, 0],
    [-44.27501678466797, 43.002933502197266, 10.925450325012207, 10.000000292737152, 4.000000033316096, 2.0000001436126222, 0],
    [-41.27501678466797, 43.002933502197266, 4.925450801849365, 1.9999998973383626, 2.0000001658601456, 7.00000001146972, 0],
    [-44.27501678466797, 40.002933502197266, 5.925450801849365, 10.000000171596284, 5.9999998187289405, 7.00000017730651, 1],
    [-41.27501678466797, 37.002933502197266, 9.925450325012207, 1.9999997905164528, 8.00000001002399, 2.999999873208518, 1],
  ]],
  ["a join the kernel misjudges what its parts share", 490, [
    [906.0235595703125, -71.93809509277344, 7.179108142852783, 3.999999849464034, 8.000000142020772, 7.000000143101666, 0],
    [903.0235595703125, -76.43809509277344, 8.179107666015625, 9.99999970969034, 4.999999965526506, 7.000000203979455, 0],
    [905.0235595703125, -70.93809509277344, 6.179108142852783, 7.999999882690508, 1.9999999793664525, 2.0000000119651, 0],
    [899.0235595703125, -72.43809509277344, 13.179107666015625, 4.000000097438168, 5.000000243281173, 2.9999998266797725, 1],
    [901.5235595703125, -71.93809509277344, 8.179107666015625, 9.000000006939151, 4.000000226314015, 3.000000259640718, 1],
    [903.0235595703125, -72.93809509277344, 6.179108142852783, 7.99999998154664, 2.0000000543904717, 7.999999740656075, 1],
  ]],
  ["a join that goes wrong the checked way as well", 63, [
    [4.141800880432129, 4.678067207336426, 2.6961421966552734, 5.0000000096875485, 5.000000218631683, 7.000000142706679, 0],
    [1.6418006420135498, 7.178067207336426, 6.696142196655273, 4.000000271160448, 3.9999997936409804, 4.99999972395525, 0],
    [3.64180064201355, 5.178067207336426, 4.696142196655273, 7.999999715889608, 5.999999756645278, 4.000000137182769, 1],
    [2.64180064201355, 5.178067207336426, 0.6961421370506287, 7.999999830805018, 3.9999997399508267, 8.999999753542607, 1],
  ]],
  ["a join of three that goes wrong both ways by as much", 81, [
    [4.141800880432129, 4.678067207336426, 2.6961421966552734, 5.0000000096875485, 5.000000218631683, 7.000000142706679, 0],
    [1.6418006420135498, 7.178067207336426, 6.696142196655273, 4.000000271160448, 3.9999997936409804, 4.99999972395525, 0],
    [1.6418006420135498, 7.178067207336426, 10.696142196655273, 3, 3, 3, 0],
    [3.64180064201355, 5.178067207336426, 4.696142196655273, 7.999999715889608, 5.999999756645278, 4.000000137182769, 1],
    [2.64180064201355, 5.178067207336426, 0.6961421370506287, 7.999999830805018, 3.9999997399508267, 8.999999753542607, 1],
  ]],
];

/** Eight boxes and two holes: joined right before, and apart when what the kernel says the boxes share is believed at once. */
const EIGHT = [
    [-155.79949951171875, -174.8997344970703, 5.525006294250488, 7.999999872658798, 1.9999999764241243, 3.999999760258906, 0],
    [-159.79949951171875, -174.3997344970703, 9.525006294250488, 4.000000271431412, 3.0000001477332496, 7.0000001527281075, 0],
    [-152.29949951171875, -179.8997344970703, 10.525006294250488, 3.000000101305934, 1.9999998488303192, 5.000000291174326, 0],
    [-152.79949951171875, -179.8997344970703, 7.525006294250488, 4.000000166904821, 2.000000169315567, 7.999999886732886, 0],
    [-159.79949951171875, -177.8997344970703, 8.525006294250488, 6.000000119616238, 1.999999790106426, 3.9999997186992413, 0],
    [-153.79949951171875, -185.3997344970703, 9.525006294250488, 6.000000178150853, 3.0000001813878066, 1.9999999848613101, 0],
    [-154.79949951171875, -181.8997344970703, 8.525006294250488, 5.9999999640396116, 1.9999998137562995, 8.000000002126326, 0],
    [-157.29949951171875, -174.8997344970703, 8.525006294250488, 6.999999737171936, 1.9999998487229727, 7.000000287002118, 0],
    [-154.79949951171875, -178.3997344970703, 9.525006294250488, 6.000000244600675, 2.999999803537621, 2.999999856801259, 1],
    [-156.29949951171875, -174.3997344970703, 13.525006294250488, 4.9999998587652446, 2.99999986746998, 1.9999997679553203, 1],
    [-156.79949951171875, -178.8997344970703, 8.525006294250488, 6.0000000250677274, 8.000000113291602, 8.00000029196313, 1],
];

/** Cylinders on one tilted axis: name, volume in mm³, and each part as x, z, elevation, diameter, height, 1 for a hole, tilt. */
const TILTED: Array<[string, number, number[][]]> = [
  ["a speck beside the joined body", 816.814, [
    [-238.46470642089844, -78.11775970458984, 10.7470121383667, 6, 2.000000009832306, 0, 45],
    [-238.46470642089844, -76.70354461669922, 9.161225318908691, 6, 8.000000251569702, 0, 45],
    [-238.46470642089844, -76.34999084472656, 12.014779090881348, 12, 2.999999931987574, 0, 45],
    [-238.46470642089844, -72.814453125, 14.550312995910645, 12, 4.999999915160349, 0, 45],
    [-238.46470642089844, -72.46089935302734, 16.403865814208984, 8, 2.0000002999812576, 0, 45],
    [-238.46470642089844, -77.05709838867188, 9.307672500610352, 6, 6.999999984999595, 1, 45],
    [-238.46470642089844, -75.64288330078125, 11.721885681152344, 2, 4.999999888180141, 1, 45],
  ]],
  ["five parts joined to a sliver", 1253.495, [
    [-431.1936340332031, 788.4298095703125, 4.996603012084961, 6, 3.9999998691495904, 0, 15],
    [-431.1936340332031, 788.1710205078125, 5.030677318572998, 12, 1.9999997971636556, 0, 15],
    [-431.1936340332031, 790.8886108398438, 12.672898292541504, 12, 7.000000129559014, 0, 15],
    [-431.1936340332031, 789.9827270507812, 8.792158126831055, 8, 8.000000098345273, 0, 15],
    [-431.1936340332031, 789.335693359375, 6.877343654632568, 6, 6.999999889012489, 0, 15],
    [-431.1936340332031, 789.0768432617188, 5.911417484283447, 2, 7.000000032908835, 1, 15],
  ]],
  ["a hollow between two parts closed up", 1074.425, [
    [-49.77604675292969, -36.17803192138672, 6.950150966644287, 12, 5.999999817359211, 0, 37],
    [-49.77604675292969, -33.46986389160156, 11.044010162353516, 12, 4.999999956266733, 0, 37],
    [-49.77604675292969, -35.87712097167969, 7.84946870803833, 12, 4.999999974981628, 0, 37],
    [-49.77604675292969, -36.77984619140625, 8.151515007019043, 6, 2.0000001162205794, 1, 37],
    [-49.77604675292969, -28.354434967041016, 17.332412719726562, 2, 5.999999719279491, 1, 37],
  ]],
];

describe("STEP export of a group whose hole or part the kernel misses without a word", () => {
  it.each(GROUPS)("%s: %d mm3", async (_what, holds, boxes) => {
    const parts = boxes.map(([x, z, elevation, width, depth, height, hole], index) => shape({ id: `p${index}`, name: `P${index}`, x, z, elevation, width, depth, height, hole: hole === 1 }));
    const { volume, skipped } = await exportedVolume([{ ...groupedShape(parts)!, multicolor: false } as WorkplaneShape]);
    expect(skipped).toEqual([]);
    expect(Math.abs(volume - holds)).toBeLessThan(0.06);
  }, 60_000);

  it("keeps eight boxes joined that were joined right", async () => {
    const parts = EIGHT.map(([x, z, elevation, width, depth, height, hole], index) => shape({ id: `p${index}`, name: `P${index}`, x, z, elevation, width, depth, height, hole: hole === 1 }));
    const { blob } = await exportShapesToStep([{ ...groupedShape(parts)!, multicolor: false } as WorkplaneShape]);
    const back = await brep.importSTEP(blob);
    if (!back.ok) throw new Error("the STEP file does not read back");
    expect(brep.getSolids(back.value)).toHaveLength(4);
    const volume = brep.measureVolume(back.value);
    expect(volume.ok && volume.value).toBeCloseTo(278, 1);
  }, 60_000);

  /** The export with the kernel's first way, `name`, given another result. */
  async function exportedWith(name: "cutAll" | "fuseAll", instead: (own: (...args: never[]) => unknown, args: unknown[]) => unknown, parts: WorkplaneShape[]) {
    const { loadBrepWithOcct } = await import("@/lib/brepKernel");
    const kernel = await loadBrepWithOcct() as unknown as Record<string, (...args: never[]) => unknown>;
    const own = kernel[name];
    kernel[name] = (...args: unknown[]) => instead(own, args);
    try {
      return await exportedVolume([{ ...groupedShape(parts)!, multicolor: false } as WorkplaneShape]);
    } finally {
      kernel[name] = own;
    }
  }

  it("cuts a small hole the kernel missed beside two large ones", async () => {
    const hole = (id: string, x: number, size: number, height: number, elevation: number) => shape({ id, name: id, hole: true, x, width: size, depth: size, height, elevation });
    const { volume } = await exportedWith("cutAll", (own, [body, cutters]) => (own as unknown as typeof brep.cutAll)(body as never, (cutters as never[]).slice(0, 2)), [
      shape({ id: "plate", name: "Plate", width: 200, depth: 200, height: 5 }), hole("a", -50, 50, 9, -2), hole("b", 50, 50, 9, -2), hole("c", 0, 1.5, 4, 3),
    ]);
    expect(volume).toBeCloseTo(175_000 - 1.5 * 1.5 * 2, 1);
  }, 60_000);

  it("finds the piece a join of three lost of a thin plate", async () => {
    const stud = (id: string, x: number) => shape({ id, name: id, x, width: 10, depth: 10, height: 5 });
    const { volume } = await exportedWith("fuseAll", (own, [bodies]) => {
      const joined = (own as unknown as typeof brep.fuseAll)(bodies as never);
      if (!joined.ok) return joined;
      return brep.cutAll(joined.value as never, [brep.box(10, 3, 10, { at: [80, 0.5, 80], centered: true })] as never);
    }, [shape({ id: "plate", name: "Plate", width: 200, depth: 200, height: 1 }), stud("a", -30), stud("b", 30)]);
    expect(volume).toBeCloseTo(40_000 + 2 * 400, 1);
  }, 60_000);

  it("cuts a small hole the kernel missed in a large plate", async () => {
    const { loadBrepWithOcct } = await import("@/lib/brepKernel");
    const kernel = await loadBrepWithOcct() as unknown as { cutAll: typeof brep.cutAll };
    const cutAll = kernel.cutAll;
    let missed = 0;
    // The kernel hands the plate back uncut, valid: 15.7 of 200,000 mm3 too much.
    kernel.cutAll = ((body: Parameters<typeof cutAll>[0]) => {
      missed += 1;
      return brep.clone(body);
    }) as unknown as typeof cutAll;
    try {
      const plate = shape({ id: "plate", name: "Plate", width: 200, depth: 200, height: 5 });
      const bore = shape({ id: "bore", name: "Bore", kind: "cylinder", hole: true, x: 30, size: 2, width: 2, depth: 2, height: 9, elevation: -2 });
      const { volume, skipped } = await exportedVolume([{ ...groupedShape([plate, bore])!, multicolor: false } as WorkplaneShape]);
      expect(missed).toBeGreaterThan(0);
      expect(skipped).toEqual([]);
      expect(volume).toBeCloseTo(200_000 - Math.PI * 5, 1);
    } finally {
      kernel.cutAll = cutAll;
    }
  }, 60_000);

  it.each(TILTED)("tilted cylinders, %s: %d mm3", async (_name, volume, list) => {
    const parts = list.map(([x, z, elevation, size, height, hole, rotationX], index) => shape({ id: `p${index}`, name: `P${index}`, kind: "cylinder", x, z, elevation, size, width: size, depth: size, height, hole: hole === 1, rotationX }));
    const result = await exportedVolume([{ ...groupedShape(parts)!, multicolor: false } as WorkplaneShape]);
    expect(result.skipped).toEqual([]);
    expect(Math.abs(result.volume - volume)).toBeLessThan(0.1);
  }, 60_000);

  it("keeps a chain of boxes when a last small piece will not join", async () => {
    const [, , group] = GROUPS.find(([name]) => name === "a join that goes wrong the checked way as well")!;
    const chain = Array.from({ length: 7 }, (_, index) => [1.6418006420135498, 7.178067207336426, 10.696142196655273 + index * 1.5, 2, 2, 2, 0]);
    const parts = [...group.slice(0, 2), ...chain, ...group.slice(2)].map(([x, z, elevation, width, depth, height, hole], index) => shape({ id: `p${index}`, name: `P${index}`, x, z, elevation, width, depth, height, hole: hole === 1 }));
    const { volume } = await exportedVolume([{ ...groupedShape(parts)!, multicolor: false } as WorkplaneShape]);
    expect(volume).toBeCloseTo(103, 1);
  }, 60_000);
});
