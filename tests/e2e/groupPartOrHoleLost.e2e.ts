import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { BooleanOp, type OcctKernel, type ShapeHandle } from "occt-wasm";
import { checkedFuse, checkedHoleCut, holeLiesBeside } from "@/lib/cadFuzzyCut";
import { cadModifierUserErrorMessage, HOLE_CUT_FAILED_MESSAGE, PART_LOST_MESSAGE } from "@/lib/cadModifierRuntime";
import { localizedErrorDetail } from "@/lib/userErrors";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";

/*
 * After Issue #2847 (reported again on Facebook): a group's holes still filled up with a fillet now and then, depending on
 * where the group stood. Coordinates rounded to single precision put the end of a hole a few millionths of a millimetre off
 * a face, and the kernel then hands the body back uncut, in every way of cutting it; with parts a millionth out of flush it
 * now and then hands back only one of the two it was to join. Both without a word. A missed hole is now tried a hair larger
 * and smaller, a lost part is joined once more, and what still does not come out right is refused.
 */

const { occtDir, kernels } = await vi.hoisted(async () => {
  const path = await import("node:path");
  const url = await import("node:url");
  return { occtDir: path.dirname(url.fileURLToPath(import.meta.resolve("occt-wasm"))), kernels: [] as OcctKernel[] };
});

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
  CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(occtDir).href,
}));
vi.mock("occt-wasm", async (importOriginal) => {
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = (async (options: object) => {
    const made = await init({ ...options, wasm: join(occtDir, "occt-wasm.wasm") });
    kernels.push(made);
    return made;
  }) as typeof original.OcctKernel.init;
  return original;
});

type Self = { postMessage: (message: unknown) => void; onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null };
const replies: CadModifierWorkerResponse[] = [];
const self: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = self;

let requestId = 0;
async function ask(request: Record<string, unknown>) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  await self.onmessage!({ data: { ...request, requestId: id } as unknown as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply");
  return reply;
}

async function worker() {
  vi.stubGlobal("WebAssembly", WebAssembly);
  await import("@/workers/cadModifier.worker");
  await self.onmessage!({ data: { type: "warmKernel" } as unknown as CadModifierWorkerRequest });
  return kernels[kernels.length - 1];
}

/** The parts as the editor sends them: two boxes and the capsule hole, as in the reporter's design. */
const parts: CadModifierMeshPart[] = [
  { primitive: { kind: "box", width: 10.000001, depth: 45, height: 33.49999999556015, transform: [1, 0, 0, -6.7499997370605485, 0, 1, 0, 0, 0, 0, 1, 14.5] }, hole: false },
  { primitive: { kind: "box", width: 4.9999990000000025, depth: 35, height: 88, transform: [1, 0, 0, -4.249999500000001, 0, 1, 0, 0, 0, 0, 1, -15.999999761581421] }, hole: false },
  {
    profile: {
      kind: "extrusion",
      loops: [{
        x: 12.5,
        z: -12.5,
        segments: [
          { kind: "arc", x: 12.5, z: 12.5, cx: 12.5, cz: 0, rx: 12.5, rz: 12.5, start: -Math.PI / 2, end: Math.PI / 2 },
          { kind: "line", x: -12.5, z: 12.5 },
          { kind: "arc", x: -12.500000000000002, z: -12.5, cx: -12.5, cz: 0, rx: 12.5, rz: 12.5, start: Math.PI / 2, end: (3 * Math.PI) / 2 },
          { kind: "line", x: 12.5, z: -12.5 },
        ],
      }],
      height: 37,
      transform: [6.123233995736766e-17, -1, 0, 30.25, 1, 6.123233995736766e-17, 0, 31.78, 0, 0, 1, 14],
      expected: { bounds: [-6.75, 6.780000000000001, 1.5, 30.25, 56.78, 26.5], volume: 41277.8074507482 },
    },
    hole: true,
  },
] as CadModifierMeshPart[];

/** The gate moved by an offset, its coordinates rounded to single precision as those of a mesh are. */
function gateAt(dx: number, dy: number, dz: number): CadModifierMeshPart[] {
  const placed = (transform: readonly number[]) => transform.map((value, index) => (index === 3 ? Math.fround(value + dx) : index === 7 ? Math.fround(value + dy) : index === 11 ? Math.fround(value + dz) : value));
  return parts.map((part) => {
    if (part.primitive) return { ...part, primitive: { ...part.primitive, transform: placed(part.primitive.transform!) } };
    const profile = part.profile as unknown as { transform: number[]; expected: { bounds: number[]; volume: number } };
    const offset = [dx, dy, dz, dx, dy, dz];
    return { ...part, profile: { ...profile, transform: placed(profile.transform), expected: { ...profile.expected, bounds: profile.expected.bounds.map((value, index) => value + offset[index]) } } };
  }) as unknown as CadModifierMeshPart[];
}

/** A group of boxes, each [width, depth, height, x, y, z of the middle of its foot, 1 for a hole]. */
const boxes = (list: number[][]) => list.map(([width, depth, height, x, y, z, hole]) => ({ primitive: { kind: "box", width, depth, height, transform: [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z] }, hole: hole === 1 })) as unknown as CadModifierMeshPart[];

/** What the edge tool's body holds, from the mesh it shows for picking a face (exact for boxes). */
async function preparedVolume(group: CadModifierMeshPart[]) {
  const ready = await ask({ type: "prepare", parts: group, sharpAngle: 30, faceMesh: true });
  if (ready.type !== "ready") throw new Error(ready.type === "error" ? ready.message : ready.type);
  const { positions, indices } = ready.faces!.mesh!;
  let six = 0;
  for (let index = 0; index < indices.length; index += 3) {
    const [a, b, c] = [indices[index] * 3, indices[index + 1] * 3, indices[index + 2] * 3];
    // Measured from the first corner: far from the middle single precision would eat the difference.
    const at = (corner: number) => [positions[corner] - positions[0], positions[corner + 1] - positions[1], positions[corner + 2] - positions[2]];
    const [p, q, r] = [at(a), at(b), at(c)];
    six += p[0] * (q[1] * r[2] - q[2] * r[1]) + p[1] * (q[2] * r[0] - q[0] * r[2]) + p[2] * (q[0] * r[1] - q[1] * r[0]);
  }
  return Math.abs(six / 6);
}

const valid = (kernel: OcctKernel, shape: ShapeHandle) => kernel.isValid(shape);

describe("a group's hole or part the kernel misses without a word", () => {
  // Before, the first two came out of the fillet with the hole filled in (28883.2 mm³), the other two without one box (15395.3).
  it.each([[117.004, -3.4, -83.721], [78.771, 0.736, 69.608], [1.676, -5.59, 77.448], [13.327, -22.405, -0.917]])("keeps the gate whole and its hole cut where it stands at %f, %f, %f", async (x, y, z) => {
    const cad = await worker();
    const ready = await ask({ type: "prepare", parts: gateAt(x, y, z), sharpAngle: 30 });
    if (ready.type !== "ready") throw new Error(ready.type === "error" ? ready.message : ready.type);
    const reply = await ask({ type: "preview", quality: "standard", chamferAngle: 45, kind: "fillet", edgeIds: [ready.selectableEdgeIds.at(-1)], amount: 0.5 });
    if (reply.type !== "preview") throw new Error(reply.type === "error" ? reply.message : reply.type);
    const body = cad.fromBREP(reply.brep!);
    expect(cad.isValid(body)).toBe(true);
    // As in the test of #2847: 28883.7 mm³ of boxes less 3004.7 of hole.
    expect(Math.abs(cad.getVolume(body))).toBeGreaterThan(25860);
    expect(Math.abs(cad.getVolume(body))).toBeLessThan(25890);
  }, 120_000);

  // Boxes on a 1 mm grid, moved and rounded; what they hold is counted cube by cube. Each came out wrong before.
  it.each<[string, number, number[][]]>([
    ["a part lost, 91 mm³ left", 106, [
      [3.000000222176189, 2.999999718816707, 2.9999997152090687, 20.126014709472656, -13.565345764160156, 3.905447244644165, 0],
      [1.9999997523916306, 2.0000002054116184, 2.000000046135861, 20.626014709472656, -10.565345764160156, 10.405447006225586, 0],
      [1.9999999530679615, 3.999999951673519, 7.000000213229706, 16.626014709472656, -15.565345764160156, 9.405447006225586, 0],
      [3.0000001768351208, 2.9999998018564327, 3.0000002678765907, 19.126014709472656, -13.565345764160156, 4.905447006225586, 0],
      [2.999999801066228, 3.000000233737261, 2.999999720094826, 19.126014709472656, -9.565345764160156, 4.905447006225586, 1],
    ]],
    ["a part lost, 288 mm³ left", 383, [
      [3.999999927832864, 8.999999903360811, 5.000000286946116, 22.953357696533203, 21.513656616210938, 8.579782485961914, 0],
      [10.999999985139025, 5.000000008919445, 1.9999998316064092, 18.453357696533203, 25.513656616210938, 6.579782009124756, 0],
      [1.999999909109158, 4.000000194889769, 4.999999997619735, 21.953357696533203, 23.513656616210938, 13.079782485961914, 0],
      [5.000000112344491, 5.999999796257774, 4.999999973855909, 20.453357696533203, 20.513656616210938, 10.079782485961914, 0],
      [1.9999999044188752, 3.000000194763742, 4.999999768036816, 21.953357696533203, 23.513656616210938, 10.579782485961914, 1],
    ]],
    ["the larger parts lost, 169 mm³ left", 419, [
      [7.999999878717005, 5.000000019762223, 6.9999997966930305, -10.774168014526367, 15.236943244934082, 11.912059783935547, 0],
      [1.9999997436880588, 5.999999782309108, 2.0000001652039217, -6.774168491363525, 20.236942291259766, 12.412059783935547, 0],
      [6.000000069181058, 9.000000284975922, 2.999999926047776, -9.774168014526367, 23.236942291259766, 8.912059783935547, 0],
      [4.999999790324312, 3.0000001510648846, 4.9999997807075065, -8.274168014526367, 19.236942291259766, 13.912059783935547, 1],
      [2.9999997475169247, 4.000000164135085, 3.9999997169491364, -5.274168491363525, 17.236942291259766, 13.412059783935547, 1],
    ]],
    ["a hole missed, 242 mm³ left", 206, [
      [5.000000238574784, 5.000000151489271, 7.999999926396828, -223.1600799560547, -739.7992553710938, 7.800082683563232, 0],
      [3.0000002801740306, 6.00000009290246, 3.000000084934426, -221.1600799560547, -731.7992553710938, 8.300082206726074, 0],
      [4.00000021163805, 4.000000208690988, 5.0000002007145055, -221.6600799560547, -740.7992553710938, 11.300082206726074, 1],
      [1.9999998694423107, 7.999999787946823, 2.9999999169148537, -221.6600799560547, -731.7992553710938, 8.300082206726074, 1],
    ]],
    // The join was valid and larger than either body, and yet a piece of one was gone.
    ["a piece of a part lost, 620 mm³ left", 650, [
      [3.0000002097345537, 6.0000001090401, 5.0000000086457455, -75.56352233886719, -32.98188400268555, 9.766005516052246, 0],
      [3.0000002369566516, 4.000000234094451, 10.999999730447676, -79.56352233886719, -32.98188400268555, 5.766005039215088, 0],
      [2.00000022545145, 9.999999706751721, 4.00000016252197, -74.06352233886719, -25.981884002685547, 6.766005039215088, 0],
      [3.9999997761808217, 12.000000050349835, 10.000000271068624, -77.06352233886719, -32.98188400268555, 6.766005039215088, 0],
      [3.0000002296659534, 4.000000186751135, 6.000000195679583, -73.56352233886719, -27.981884002685547, 7.766005039215088, 1],
    ]],
    ["a piece of a part lost, 469 mm³ left", 471, [
      [4.000000108349623, 6.000000224027332, 2.0000000321070996, -313.0361328125, 363.9056701660156, 7.482203960418701, 0],
      [2.000000227365394, 8.00000008298716, 6.99999993017689, -312.0361328125, 355.9056701660156, 6.482203960418701, 0],
      [3.9999997651909904, 5.999999743726995, 5.99999976497553, -320.0361328125, 355.9056701660156, 8.48220443725586, 0],
      [7.0000002196136135, 8.000000163801719, 4.9999998460024875, -315.5361328125, 361.9056701660156, 8.48220443725586, 0],
      [4.000000215478687, 7.999999881648321, 3.999999950299378, -312.0361328125, 361.9056701660156, 9.48220443725586, 1],
    ]],
    // The body was right until the repair at the end, which filled a cut again.
    ["a cut filled in, 829 mm³", 797, [
      [3.000000186134211, 2.9999998825455565, 1.9999999576892096, -24.494346618652344, -41.8936767578125, 7.091482639312744, 0],
      [4.9999999431695334, 8.000000219382104, 6.000000050349223, -24.494346618652344, -43.8936767578125, 9.591483116149902, 0],
      [4.000000155025963, 4.999999860043431, 6.99999972135777, -25.994346618652344, -45.8936767578125, 7.091482639312744, 0],
      [7.999999749951999, 8.000000188759977, 9.999999843255118, -27.994346618652344, -46.8936767578125, 11.591483116149902, 0],
      [4.000000288926273, 2.9999997666990206, 3.0000001838737846, -22.994346618652344, -45.8936767578125, 6.091482639312744, 1],
      [1.9999999104375852, 4.000000187382563, 2.000000124494995, -24.994346618652344, -39.8936767578125, 9.591483116149902, 1],
    ]],
    // The last hole took 4 of the 34 mm³ it shares with the body.
    ["a hole cut in part, 384 mm³", 354, [
      [7.000000269960226, 11.999999862678917, 3.0000000215185745, -29.73362922668457, -38.103458404541016, 6.592595100402832, 0],
      [2.0000002445660865, 11.00000002451135, 2.999999822218392, -29.23362922668457, -41.103458404541016, 7.092595100402832, 0],
      [1.9999997622485644, 1.9999998158620567, 2.000000111621102, -33.23362731933594, -41.103458404541016, 8.592595100402832, 0],
      [3.9999999935848356, 4.000000257388302, 5.000000180333039, -35.23362731933594, -39.103458404541016, 6.592595100402832, 0],
      [1.9999999251903515, 5.999999898097128, 7.000000274236812, -30.23362922668457, -45.103458404541016, 5.592595100402832, 1],
      [4.999999718438923, 2.99999974321992, 2.000000002983472, -32.73362731933594, -40.103458404541016, 11.092595100402832, 1],
      [2.0000000971999428, 5.000000277793012, 6.999999839440578, -32.23362731933594, -42.103458404541016, 10.092595100402832, 1],
    ]],
  ])("holds what the boxes add up to: %s before", async (_name, volume, list) => {
    await worker();
    expect(await preparedVolume(boxes(list))).toBeCloseTo(volume, 1);
  }, 120_000);

  it("leaves a group alone whose hole or part changes nothing", async () => {
    await worker();
    const block = [20, 20, 10, 100.1, 0, 50.3, 0];
    // A hole that only touches a side, one standing on top, and one turned so that only its box reaches into the block.
    expect(await preparedVolume(boxes([block, [4, 4, 6, 112.1, 2, 50.3, 1]]))).toBeCloseTo(4000, 1);
    expect(await preparedVolume(boxes([block, [4, 4, 6, 100.1, 10, 50.3, 1]]))).toBeCloseTo(4000, 1);
    const half = Math.SQRT1_2;
    const turned = { primitive: { kind: "box", width: 6, depth: 6, height: 4, transform: [half, 0, half, 100.1 + 13.5, 0, 1, 0, 2, -half, 0, half, 50.3 + 13.5] }, hole: true } as unknown as CadModifierMeshPart;
    expect(await preparedVolume([...boxes([block]), turned])).toBeCloseTo(4000, 1);
    // A part inside another adds nothing, and the same part twice neither.
    expect(await preparedVolume(boxes([block, [4, 4, 4, 100.1, 3, 50.3, 0]]))).toBeCloseTo(4000, 1);
    expect(await preparedVolume(boxes([block, block]))).toBeCloseTo(4000, 1);
  }, 120_000);

  // A ball in a bore of its own width, as at the ends of a pill-shaped hole longer than the plate is thick, takes nothing. The
  // kernel made too much of a hair's breadth between the two round faces: the first group was refused, the second lost
  // 1762 mm³ with the bore standing open to its side, valid and without a word (whole-project check, thirty-third pass).
  it("leaves a ball in a bore of its own width alone", async () => {
    await worker();
    const round = (primitive: object, transform: number[]) => ({ primitive: { ...primitive, transform }, hole: true }) as unknown as CadModifierMeshPart;
    const at = (x: number, y: number, z: number) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
    const plate = [
      ...boxes([[40, 40, 10, 0, 0, 0, 0]]),
      round({ kind: "cylinder", radius: 6, width: 12, depth: 12, height: 30 }, at(0, -10, 0)),
      round({ kind: "sphere", radius: 6.000001, width: 12.000002, depth: 12.000002, height: 12.000002 }, at(0, 5, 0)),
    ];
    // By the mesh, whose bore is a little narrower than the round one.
    expect(Math.abs(await preparedVolume(plate) - (16000 - Math.PI * 360))).toBeLessThan(20);
    const turned = (x: number, y: number, z: number) => [0.913545457642601, -0.3686285868927442, -0.17189433308294197, x, 0, 0.42261826174069944, -0.9063077870366499, y, 0.40673664307580015, 0.8279533620734493, 0.3860809933300278, z];
    const ribbed = [
      { primitive: { kind: "box", width: 60, depth: 60, height: 14, transform: turned(-101.64788818359375, 19.405174255371094, -35.70355987548828) }, hole: false },
      { primitive: { kind: "box", width: 30, depth: 6, height: 18, transform: turned(-118.0182876586914, 43.875484466552734, -55.482688903808594) }, hole: false },
      round({ kind: "cylinder", radius: 8, width: 16, depth: 16, height: 22 }, turned(-100.17337036132812, 17.71470069885254, -39.01537322998047)),
      round({ kind: "sphere", radius: 8.000001339239418, width: 16.000002678478836, depth: 16.000002678478836, height: 16.000002678478836 }, turned(-104.22828674316406, 22.363502502441406, -29.907886505126953)),
    ] as unknown as CadModifierMeshPart[];
    expect(Math.abs(await preparedVolume(ribbed) - 48977.13)).toBeLessThan(60);
  }, 120_000);

  // A rod against the back of a block and one on top of it: joining them turns one inside out, which the repair of the
  // finished group puts right. Putting it right at the join gave the same body with its edges in another order, and a saved
  // fillet, which names its edges by number, then lay on others (whole-project check, thirty-third pass).
  it("keeps the edge numbers of a group whose parts touch along a line", async () => {
    await worker();
    const group = [
      { primitive: { kind: "box", width: 14, depth: 6, height: 6, transform: [1, 0, 0, -106.95436096191406, 0, 1, 0, 51.67304992675781, 0, 0, 1, 134.85150146484375] }, hole: false },
      { primitive: { kind: "cylinder", radius: 3, width: 6, depth: 6, height: 5, transform: [1, 0, 0, -104.95436096191406, 0, 0, -1, 60.67304992675781, 0, 1, 0, 134.35150146484375] }, hole: false },
      { primitive: { kind: "cylinder", radius: 2, width: 4, depth: 4, height: 6, transform: [1, 0, 0, -110.95436096191406, 0, 1, 0, 53.67304992675781, 0, 0, 1, 139.85150146484375] }, hole: false },
    ] as unknown as CadModifierMeshPart[];
    const ready = await ask({ type: "prepare", parts: group, sharpAngle: 25, faceMesh: true });
    if (ready.type !== "ready") throw new Error(ready.type === "error" ? ready.message : ready.type);
    const ends = (id: number) => [...ready.edges[id].points.slice(0, 3), ...ready.edges[id].points.slice(-3)].map((value) => Math.round(value * 10) / 10);
    // As the group came out before its joins were looked at.
    expect(Object.fromEntries([11, 13, 14, 15, 16, 19].map((id) => [id, ends(id)]))).toEqual({
      11: [-114, 57.7, 131.9, -100, 57.7, 131.9],
      13: [-100, 57.7, 131.9, -100, 57.7, 137.9],
      14: [-105, 57.7, 134.4, -105, 57.7, 137.9],
      15: [-114, 51.7, 131.9, -114, 57.7, 131.9],
      16: [-100, 51.7, 131.9, -100, 57.7, 131.9],
      19: [-114, 51.7, 131.9, -114, 51.7, 137.9],
    });
    expect(Math.abs(await preparedVolume(group) - 720.77)).toBeLessThan(5);
  }, 120_000);

  // Two of 1400 random groups. In the first the kernel took 251 mm³ out where the hole and the body share 131, and the body
  // was valid; in the second the union of the two cylinders is valid, its faces merged are not, and no hole could be cut.
  it.each<[string, number, unknown[]]>([
    ["cuts a hole by what it shares with the body", 2015.57, [
      { primitive: { kind: "box", width: 8, depth: 6, height: 9, transform: [1, 0, 0, 85.53947448730469, 0, 1, 0, 5.04298734664917, 0, 0, 1, 22.520750045776367] }, hole: false },
      { primitive: { kind: "cylinder", radius: 4, width: 8, depth: 8, height: 3, transform: [0, 1, 0, 78.53947448730469, -1, 0, 0, 10.042986869812012, 0, 0, 1, 16.520750045776367] }, hole: false },
      { primitive: { kind: "cylinder", radius: 6, width: 12, depth: 12, height: 11, transform: [1, 0, 0, 77.53947448730469, 0, 0, -1, 7.04298734664917, 0, 1, 0, 22.520750045776367] }, hole: false },
      { primitive: { kind: "box", width: 7, depth: 11, height: 5, transform: [1, 0, 0, 83.53947448730469, 0, 1, 0, 6.04298734664917, 0, 0, 1, 12.520750045776367] }, hole: false },
      { primitive: { kind: "cylinder", radius: 4, width: 8, depth: 8, height: 5, transform: [1, 0, 0, 81.53947448730469, 0, 0, -1, 8.042986869812012, 0, 1, 0, 16.520750045776367] }, hole: true },
    ]],
    ["cuts the holes of a union whose merged faces would break it", 832.14, [
      { primitive: { kind: "cylinder", radius: 6, width: 12, depth: 12, height: 6, transform: [0, 1, 0, -2, -1, 0, 0, 22.808979034423828, 0, 0, 1, -2] }, hole: false },
      { primitive: { kind: "cylinder", radius: 4, width: 8, depth: 8, height: 8, transform: [1, 0, 0, 0, 0, 0, -1, 20.808979034423828, 0, 1, 0, -2] }, hole: false },
      { primitive: { kind: "cone", baseRadius: 3, topRadius: 1, width: 6, depth: 6, height: 50, transform: [1, 0, 0, -6, 0, 1, 0, -6.191021919250488, 0, 0, 1, 1] }, hole: true },
      { primitive: { kind: "cylinder", radius: 2, width: 4, depth: 4, height: 8, transform: [1, 0, 0, 3, 0, 1, 0, 18.808979034423828, 0, 0, 1, 5] }, hole: true },
    ]],
  ])("%s", async (_name, volume, group) => {
    await worker();
    // The mesh of round faces holds a little less.
    expect(Math.abs((await preparedVolume(group as CadModifierMeshPart[])) - volume)).toBeLessThan(0.01 * volume);
  }, 120_000);

  it("finds a small stud under a huge cutter, and a small rib beside a large tray", async () => {
    const cad = await worker();
    // Only the bodies as they are are missed; the hole or part made a hair larger, or the fuzzy fuse on copies, comes through.
    const missing = (tool: ShapeHandle) => new Proxy(cad, {
      get(kernel, name) {
        if (name === "cut" || name === "fuse") return (body: ShapeHandle, other: ShapeHandle) => (other === tool ? kernel.copy(name === "fuse" ? other : body) : kernel[name](body, other));
        if (name === "booleanOp") return (kind: BooleanOp, [body]: ShapeHandle[], [other]: ShapeHandle[], options: object) => (other === tool ? { result: kernel.copy(body) } : kernel.booleanOp(kind, [body], [other], options));
        const value = Reflect.get(kernel, name, kernel) as unknown;
        return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(kernel) : value;
      },
    });
    // The cutter's own surface times a hair is more than the whole stud holds.
    const stud = cad.fuse(cad.makeBox(40, 40, 10), cad.translate(cad.makeBox(3, 3, 3), 18, 18, 10));
    const cutter = cad.translate(cad.makeBox(400, 400, 50), -180, -180, 10);
    // The plate may lose a skin of some ten-thousandths of a millimetre with it.
    expect(Math.abs(cad.getVolume(checkedHoleCut(missing(cutter), stud, cutter, valid, {}, true)) - 16000)).toBeLessThan(0.1);
    // Smaller still, and one corner of a block (Antigravity): what the change of size could shave off the plate is more.
    const plate = cad.fuse(cad.makeBox(100, 100, 10), cad.translate(cad.makeBox(2, 2, 1.5), 49, 49, 10));
    const wide = cad.translate(cad.makeBox(200, 200, 20), -50, -50, 10);
    expect(cad.getVolume(checkedHoleCut(missing(wide), plate, wide, valid, {}, true))).toBeCloseTo(100000, 0);
    const corner = cad.translate(cad.makeBox(60, 60, 60), 49, 49, 9);
    expect(cad.getVolume(checkedHoleCut(missing(corner), cad.makeBox(50, 50, 10), corner, valid, {}, true))).toBeCloseTo(24999, 1);
    // The plain cut takes the stud off at once; it was thrown away as having taken nothing beside such a cutter (Antigravity).
    const least = cad.fuse(cad.makeBox(100, 100, 100), cad.translate(cad.makeBox(1, 1, 0.8), 50, 50, 100));
    const slab = cad.translate(cad.makeBox(100, 100, 100), 0, 0, 100);
    const onlyPlain = new Proxy(cad, {
      get(kernel, name) {
        if (name === "booleanOp") return (_kind: BooleanOp, [body]: ShapeHandle[]) => ({ result: kernel.copy(body) });
        const value = Reflect.get(kernel, name, kernel) as unknown;
        return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(kernel) : value;
      },
    });
    expect(cad.getVolume(checkedHoleCut(onlyPlain, least, slab, valid))).toBeCloseTo(1_000_000, 2);
    // The rib stands inside the tray's box: a join that lost it reaches as far as the tray, and holds as much.
    const rib = cad.translate(cad.makeBox(2, 2, 2), 100, 100, 4);
    const tray = cad.cut(cad.makeBox(300, 300, 40), cad.translate(cad.makeBox(290, 290, 40), 5, 5, 5));
    expect(cad.getVolume(checkedFuse(missing(tray), rib, tray, valid)) - cad.getVolume(tray)).toBeCloseTo(2 * 2 * 1, 1);
  }, 120_000);

  it("tells a hole that touches from one that reaches in, made larger and smaller", async () => {
    const cad = await worker();
    const block = cad.makeBox(20, 20, 10);
    const cuts: number[] = [];
    // A kernel that cuts nothing until asked for a hole of another size; `only` lets through the larger or the smaller one.
    const missing = (tool: ShapeHandle, only: (grown: boolean) => boolean) => new Proxy(cad, {
      get(kernel, name) {
        if (name === "cut") return (body: ShapeHandle, other: ShapeHandle) => {
          if (other === tool || !only(kernel.getVolume(other) > kernel.getVolume(tool))) return kernel.copy(body);
          cuts.push(1);
          return kernel.cut(body, other);
        };
        if (name === "booleanOp") return (_kind: BooleanOp, [body]: ShapeHandle[]) => ({ result: kernel.copy(body) });
        const value = Reflect.get(kernel, name, kernel) as unknown;
        return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(kernel) : value;
      },
    });
    const through = cad.translate(cad.makeBox(6, 6, 10), 7, 7, 0);
    for (const only of [() => true, (grown: boolean) => grown, (grown: boolean) => !grown]) {
      expect(cad.getVolume(checkedHoleCut(missing(through, only), block, through, valid, {}, true))).toBeCloseTo(4000 - 360, 1);
    }
    // Flat and wide: scaled as a whole, its flat side moves by the two hundredth part of its long one.
    const flat = cad.translate(cad.makeBox(400, 400, 2), -190, -190, 8);
    expect(cad.getVolume(checkedHoleCut(missing(flat, () => true), block, flat, valid, {}, true))).toBeCloseTo(3200, 1);
    // Against a side, round a post it fits, and wholly beside: nothing to cut, whichever way the size is changed.
    const beside = cad.translate(cad.makeBox(6, 6, 6), 20, 7, 2);
    const post = cad.makeCylinder(5, 20);
    const ring = cad.cut(cad.translate(cad.makeCylinder(9, 8), 0, 0, 4), cad.makeCylinder(5, 30));
    const away = cad.translate(cad.makeBox(6, 6, 6), 20.5, 7, 2);
    for (const [body, hole] of [[block, beside], [post, ring], [block, away]]) {
      const before = cad.getVolume(body);
      expect(cad.getVolume(checkedHoleCut(missing(hole, () => true), body, hole, valid, {}, true, [cad.getBoundingBox(hole)]))).toBeCloseTo(before, 6);
    }
    expect(cuts.length).toBeGreaterThan(0);
    // A small hole in a large body, and a small stud on a large plate (Antigravity).
    for (const [large, hole, takes] of [
      [cad.makeBox(300, 300, 300), cad.translate(cad.makeBox(2, 2, 2), 150, 150, 299), 4],
      [cad.makeBox(500, 500, 500), cad.translate(cad.makeBox(1, 1, 2), 250, 250, 499), 1],
      [cad.makeBox(300, 300, 300), cad.translate(cad.makeBox(0.5, 0.5, 1), 150, 150, 299.5), 0.125],
      [cad.makeBox(1000, 1000, 1000), cad.translate(cad.makeBox(1, 1, 2), 500, 500, 999), 1],
      [cad.fuse(cad.makeBox(300, 300, 10), cad.translate(cad.makeBox(1, 1, 0.2), 150, 150, 10)), cad.translate(cad.makeBox(5, 5, 5), 148, 148, 10), 0.2],
    ] as const) {
      const cut = checkedHoleCut(missing(hole, () => true), large, hole, valid, {}, true);
      expect(Math.abs(cad.getVolume(large) - cad.getVolume(cut) - takes)).toBeLessThan(0.02 * takes + 0.01);
    }
    // Under a flat cone, whose face narrows inward (Antigravity): no skin comes off; a hole that does reach in is cut.
    const cone = cad.makeCone(20, 0, 0.2);
    const wide = (z: number) => cad.fuse(cad.translate(cad.makeBox(60, 60, 60), -30, -30, z - 60), cad.translate(cad.makeBox(4, 60, 61), 24, -30, z - 60));
    for (const [z, off] of [[0, 0], [0.02, cad.getVolume(cone) * (1 - 0.9 ** 3)]]) {
      const hole = wide(z);
      expect(cad.getVolume(checkedHoleCut(missing(hole, () => true), cone, hole, valid, {}, true))).toBeCloseTo(cad.getVolume(cone) - off, off ? 0 : 6);
    }
  }, 120_000);

  it("joins two bodies that only touch without turning one inside out", async () => {
    const cad = await worker();
    const lying = (shape: ShapeHandle, x: number, y: number, z: number) => cad.translate(cad.rotate(shape, { point: { x: 0, y: 0, z: 0 }, direction: { x: 1, y: 0, z: 0 } }, Math.PI / 2), x, y, z);
    // A pin that touches a block at one spot, in two places: the plain join gave one invalid solid with the block's
    // volume less the pin's (121.73 and 28.69 mm³).
    const block = (w: number, d: number, h: number) => cad.translate(cad.makeBox(w, d, h), -w / 2, -d / 2, 0);
    const pairs: Array<[ShapeHandle, ShapeHandle]> = [
      [lying(block(6, 5, 5), 5, 7, 8), lying(cad.makeCylinder(1.5, 4), 3, 3, 4)],
      [lying(block(2, 3, 7), 5, 3, 3), lying(cad.makeCylinder(1.5, 10), 5, 7, 0)],
    ];
    for (const [one, two] of pairs) {
      const both = cad.getVolume(one) + cad.getVolume(two);
      const joined = checkedFuse(cad, one, two, valid);
      expect(cad.isValid(joined)).toBe(true);
      expect(cad.getVolume(joined)).toBeCloseTo(both, 2);
      expect(cad.getSubShapes(joined, "solid").every((solid) => cad.getVolume(solid) > 0)).toBe(true);
    }
  }, 120_000);

  // Told by its core, which a thin frame made smaller as a whole does not have (Antigravity).
  it("does not take a thin body inside a hole, or a thin hole inside a body, for one beside it", async () => {
    const cad = await worker();
    const frame = cad.cut(cad.makeBox(40, 40, 10), cad.translate(cad.makeBox(38, 38, 12), 1, 1, -1));
    const apart = cad.fuse(cad.makeBox(1, 1, 1), cad.translate(cad.makeBox(1, 1, 1), 50, 0, 0));
    for (const thin of [frame, apart]) {
      const around = cad.translate(cad.makeBox(80, 80, 30), -10, -10, -10);
      expect(holeLiesBeside(cad, thin, around)).toBe(false);
      expect(() => checkedHoleCut(cad, thin, around, valid, {}, true)).toThrow(HOLE_CUT_FAILED_MESSAGE);
      expect(holeLiesBeside(cad, around, thin)).toBe(false);
    }
    // A cone in a bore of its own shape, and a wide slab half a thousandth of a millimetre into a plate, take nothing.
    const cone = cad.makeCone(10, 2, 15);
    const bored = cad.cut(cad.translate(cad.makeBox(40, 40, 15), -20, -20, 0), cad.copy(cone));
    expect(holeLiesBeside(cad, bored, cone)).toBe(true);
    const plate = cad.makeBox(200, 200, 10);
    const slab = (deep: number) => cad.translate(cad.makeBox(200, 200, 0.5), 0, 0, 10 - deep);
    expect(holeLiesBeside(cad, plate, slab(0.0005))).toBe(true);
    expect(holeLiesBeside(cad, plate, slab(0.02))).toBe(false);
  }, 120_000);

  it("leaves no kernel object behind, and uses none it let go of, when a step of the looking fails", async () => {
    const cad = await worker();
    const makes = new Set(["cut", "fuse", "common", "copy", "fixShape", "scale", "simplify", "unifySameDomain"]);
    /** The kernel, failing at its `failAt`-th call, its first cut or join replaced by `first`, with the bodies made through it that still live. */
    const watched = (failAt: number, first: (one: ShapeHandle, two: ShapeHandle) => ShapeHandle) => {
      const live = new Set<ShapeHandle>();
      const gone = new Set<ShapeHandle>();
      const count = { calls: 0, booleans: 0, misused: 0 };
      const kept = (made: ShapeHandle) => {
        live.add(made);
        return made;
      };
      const kernel = new Proxy(cad, {
        get(real, name) {
          const value = Reflect.get(real, name, real) as unknown;
          if (typeof value !== "function") return value;
          return (...args: unknown[]) => {
            // A body let go of twice, or used after that.
            if (args.flat().some((given) => gone.has(given as ShapeHandle))) count.misused += 1;
            if (name === "release") {
              gone.add(args[0] as ShapeHandle);
              live.delete(args[0] as ShapeHandle);
              return real.release(args[0] as ShapeHandle);
            }
            count.calls += 1;
            if (count.calls === failAt) throw new Error("a step failed");
            const joins = name === "booleanOp";
            if ((joins || name === "cut" || name === "fuse") && (count.booleans += 1) === 1) {
              const [one, two] = joins ? [(args[1] as ShapeHandle[])[0], (args[2] as ShapeHandle[])[0]] : (args as ShapeHandle[]);
              const made = kept(first(one, two));
              return joins ? { result: made } : made;
            }
            const made = (value as (...given: unknown[]) => unknown).apply(real, args);
            if (joins) kept((made as { result: ShapeHandle }).result);
            else if (name === "getSubShapes") (made as ShapeHandle[]).forEach(kept);
            else if (makes.has(String(name))) kept(made as ShapeHandle);
            return made;
          };
        },
      });
      return { kernel, live, count };
    };
    const block = cad.makeBox(20, 20, 10);
    const pin = cad.translate(cad.makeBox(4, 4, 10), 8, 8, 5);
    const corner = cad.makeBox(3, 3, 3);
    const ways: Array<[number, (kernel: OcctKernel) => ShapeHandle, (one: ShapeHandle, two: ShapeHandle) => ShapeHandle]> = [
      // A cut that takes half of what it should; joins without a piece of the first body, without the second, and with less than the first.
      [4000 - 80, (kernel) => checkedHoleCut(kernel, block, pin, valid, {}, true), (one) => cad.cut(cad.copy(one), cad.translate(cad.makeBox(4, 2, 10), 8, 8, 5))],
      [4000 + 80, (kernel) => checkedFuse(kernel, block, pin, valid), (one, two) => cad.cut(cad.fuse(cad.copy(one), cad.copy(two)), cad.copy(corner))],
      [4000 + 80, (kernel) => checkedFuse(kernel, block, pin, valid), (one) => cad.copy(one)],
      [4000 + 80, (kernel) => checkedFuse(kernel, block, pin, valid), (one, two) => cad.cut(cad.fuse(cad.copy(one), cad.copy(two)), cad.makeBox(5, 5, 5))],
    ];
    for (const [volume, run, first] of ways) {
      const whole = watched(0, first);
      expect(cad.getVolume(run(whole.kernel))).toBeCloseTo(volume, 1);
      expect([whole.live.size, whole.count.misused]).toEqual([1, 0]);
      const left: string[] = [];
      for (let failAt = 1; failAt <= whole.count.calls; failAt += 1) {
        const { kernel, live, count } = watched(failAt, first);
        let made: ShapeHandle | null = null;
        try {
          made = run(kernel);
        } catch {
          // Refused, or the failure handed on: whoever opened the group lets go of everything made since then.
        }
        if (count.misused > 0 || (made !== null && (live.size !== 1 || !live.has(made)))) left.push(`${failAt}: ${live.size} left, ${count.misused} misused`);
      }
      expect(left).toEqual([]);
    }
  }, 120_000);

  it("refuses the group when a hole or a part stays missed, and says which", async () => {
    const cad = await worker();
    const block = cad.makeBox(20, 20, 10);
    const pin = cad.translate(cad.makeBox(4, 4, 10), 8, 8, 5);
    // A kernel that never cuts and never joins: each way hands the first body back, valid and unchanged.
    const deaf = new Proxy(cad, {
      get(kernel, name) {
        if (name === "cut" || name === "fuse") return (body: ShapeHandle) => kernel.copy(body);
        if (name === "booleanOp") return (_kind: BooleanOp, [body]: ShapeHandle[]) => ({ result: kernel.copy(body) });
        const value = Reflect.get(kernel, name, kernel) as unknown;
        return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(kernel) : value;
      },
    });
    expect(() => checkedFuse(deaf, block, pin, valid)).toThrow(PART_LOST_MESSAGE);
    expect(cad.getVolume(checkedFuse(cad, block, pin, valid))).toBeCloseTo(4000 + 4 * 4 * 5, 3);
    // The first pass hands the body on as it was, for the hole may lie beside it; the second asks closer.
    expect(cad.getVolume(checkedHoleCut(deaf, block, pin, valid))).toBeCloseTo(4000, 3);
    // Only the hole made larger or smaller cuts here, and takes far more than it holds: that is no cut to go on with.
    const spoilt = new Proxy(deaf, {
      get(kernel, name) {
        if (name === "cut") return (body: ShapeHandle, tool: ShapeHandle) => (tool === pin ? kernel.copy(body) : kernel.makeBox(5, 5, 5));
        return Reflect.get(kernel, name, kernel) as unknown;
      },
    });
    expect(() => checkedHoleCut(spoilt, block, pin, valid, {}, true)).toThrow(HOLE_CUT_FAILED_MESSAGE);
    expect(cad.getVolume(checkedHoleCut(cad, block, pin, valid, {}, true))).toBeCloseTo(4000 - 4 * 4 * 5, 3);
    for (const message of [PART_LOST_MESSAGE, HOLE_CUT_FAILED_MESSAGE]) expect(cadModifierUserErrorMessage(message)).toBe(localizedErrorDetail(message));
    expect(cadModifierUserErrorMessage(PART_LOST_MESSAGE)).toMatch(/Two parts of this group/);
  }, 120_000);
});
