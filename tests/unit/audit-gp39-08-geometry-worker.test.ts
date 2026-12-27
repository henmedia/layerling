import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

const pageStats = vi.hoisted(() => ({
  groupCalls: [] as number[],
  hollowCalls: [] as number[],
  faceCalls: [] as number[],
  simplifyCalls: [] as number[],
  moldCalls: [] as number[],
}));

vi.mock("@/lib/editorBooleans", () => ({
  buildGroupedShapeFromSelection: async (selected: Array<{ id: string }>) => {
    const tag = Number(selected[0]?.id?.replace("task-", "") ?? -1);
    pageStats.groupCalls.push(tag);
    return { group: { id: `page-group-${tag}` }, consumed: false, failureNotice: "" };
  },
  splitShapeIfCrossed: async () => ({ parts: null, error: "page" }),
  splitShapesByPlane: async () => ({ status: "done", replacements: new Map(), splitCount: 0 }),
  faceReadJoins: (shape: { groupedShapes?: unknown[] }) => Boolean(shape.groupedShapes),
  faceReadPositions: async (shape: { id: string }) => {
    const tag = Number(shape.id.replace("face-", "") ?? -1);
    pageStats.faceCalls.push(tag);
    return new Float64Array([tag]);
  },
}));

vi.mock("@/lib/meshHollow", () => ({
  meshHollowPositions: async (shape: { id: string }) => {
    const tag = Number(shape.id.replace("hollow-", "") ?? -1);
    pageStats.hollowCalls.push(tag);
    return { positions: [tag], warnings: [] };
  },
}));

vi.mock("@/lib/meshSimplify", () => ({
  simplifyTrianglePositions: async (_pos: unknown, target: number) => {
    pageStats.simplifyCalls.push(target);
    return { positions: [target], triangleCount: 1 };
  },
}));

vi.mock("@/lib/moldTool", () => ({
  analyseMoldForShapes: async () => {
    pageStats.moldCalls.push(1);
    return { analysis: null, notes: ["page"] };
  },
  moldForShapes: async () => ({ parts: null }),
}));

type PostedMsg = { requestId: number; task: string; payload: any };

class SimWorker {
  static instances: SimWorker[] = [];
  static failOnCreate = false;
  static failNextPost = false;

  id: number;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: { preventDefault: () => void }) => void) | null = null;
  onmessageerror: (() => void) | null = null;
  posted: PostedMsg[] = [];
  unanswered: PostedMsg[] = [];
  terminated = false;
  saidHello = false;
  corrupted = false;

  constructor() {
    if (SimWorker.failOnCreate) throw new Error("Worker creation blocked");
    this.id = SimWorker.instances.length;
    SimWorker.instances.push(this);
  }

  postMessage(message: PostedMsg) {
    if (SimWorker.failNextPost) {
      SimWorker.failNextPost = false;
      throw new Error("DataCloneError");
    }
    this.posted.push(message);
    this.unanswered.push(message);
  }

  terminate() {
    this.terminated = true;
  }

  hello(build = "v1") {
    this.saidHello = true;
    this.onmessage?.({ data: { type: "build", build } });
  }

  answerOk(msg: PostedMsg, kernelLost = false) {
    this.unanswered = this.unanswered.filter((m) => m !== msg);
    if (kernelLost) this.corrupted = true;
    let payload: unknown;
    if (msg.task === "group") {
      const tag = msg.payload?.selected?.[0]?.id ?? "unknown";
      payload = { group: { id: `worker-${tag}` }, consumed: true, failureNotice: "" };
    } else if (msg.task === "meshHollow") {
      const tag = msg.payload?.shape?.id ?? "unknown";
      payload = { positions: [Number(tag.replace("hollow-", ""))], warnings: [] };
    } else if (msg.task === "face") {
      const tag = msg.payload?.shape?.id ?? "unknown";
      payload = new Float64Array([Number(tag.replace("face-", ""))]);
    } else if (msg.task === "simplify") {
      payload = { positions: [msg.payload?.target ?? 0], triangleCount: 1 };
    } else if (msg.task === "moldCheck") {
      payload = { analysis: null, notes: [`w-${msg.payload?.options?.wall ?? 0}`] };
    } else {
      payload = null;
    }
    this.onmessage?.({
      data: {
        requestId: msg.requestId,
        ok: true,
        payload,
        buffers: [],
        ...(kernelLost ? { kernelLost: true } : {}),
      },
    });
  }

  answerErr(msg: PostedMsg, kind: "normal" | "oom" | "occtOom" | "kernelLost") {
    this.unanswered = this.unanswered.filter((m) => m !== msg);
    if (kind !== "normal") this.corrupted = true;
    if (kind === "normal") {
      this.onmessage?.({ data: { requestId: msg.requestId, ok: false, name: "Error", message: `err-${msg.requestId}` } });
    } else if (kind === "oom") {
      this.onmessage?.({ data: { requestId: msg.requestId, ok: false, name: "RuntimeError", message: "memory access out of bounds" } });
    } else if (kind === "occtOom") {
      this.onmessage?.({ data: { requestId: msg.requestId, ok: false, name: "OcctError", message: "fuse: unreachable" } });
    } else {
      this.onmessage?.({ data: { requestId: msg.requestId, ok: false, name: "Error", message: "oom", kernelLost: true } });
    }
  }

  crash() {
    this.onerror?.({ preventDefault: () => undefined });
  }
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const flush = async () => {
  for (let i = 0; i < 6; i++) await Promise.resolve();
};

async function loadMod(build = "v1") {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_BUILD_ID", build);
  return import("@/lib/geometryWorker");
}

const solidAndHole = (tag: number) =>
  [{ id: `task-${tag}`, kind: "box" }, { id: `h-${tag}`, kind: "cylinder", hole: true }] as unknown as WorkplaneShape[];

describe("Audit gp39-08: geometryWorker lifecycle invariants", () => {
  beforeEach(() => {
    pageStats.groupCalls = [];
    pageStats.hollowCalls = [];
    pageStats.faceCalls = [];
    pageStats.simplifyCalls = [];
    pageStats.moldCalls = [];
    SimWorker.instances = [];
    SimWorker.failOnCreate = false;
    SimWorker.failNextPost = false;
    vi.stubGlobal("Worker", SimWorker);
    vi.stubGlobal("window", {
      location: { href: "http://localhost/editor/" },
      dispatchEvent: () => undefined,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("replaces the worker and hands waiting work over when an aborted task hits kernel OOM", async () => {
    const mod = await loadMod();
    const ac1 = new AbortController();
    let abortedSettled = false;
    void mod.buildGroupedShapeOffThread(solidAndHole(1), 1000, ac1.signal).then(
      () => { abortedSettled = true; },
      () => { abortedSettled = true; },
    );
    const second = mod.buildGroupedShapeOffThread(solidAndHole(2), 1000);
    const w0 = SimWorker.instances[0];
    w0.hello();
    await flush();
    expect(w0.posted).toHaveLength(2);

    // Abort task 1 while task 2 waits behind it: worker keeps running task 1.
    ac1.abort();
    expect(w0.terminated).toBe(false);

    // Task 1 hits a WASM memory fault: w0 must be replaced and task 2 must move to a fresh worker.
    w0.answerErr(w0.posted[0], "oom");
    await flush();
    expect(w0.terminated).toBe(true);
    expect(SimWorker.instances).toHaveLength(2);
    expect(abortedSettled).toBe(false);

    const w1 = SimWorker.instances[1];
    w1.hello();
    await flush();
    expect(w1.posted).toHaveLength(1);
    w1.answerOk(w1.posted[0]);
    expect((await second).group?.id).toBe("worker-task-2");
    expect(pageStats.groupCalls).toEqual([]);
  }, 30_000);

  it("replaces the worker when an aborted finishCalledOff task reports kernelLost", async () => {
    const mod = await loadMod();
    const ac = new AbortController();
    void mod.simplifyKeptSourceOffThread([0, 0, 0, 1, 0, 0, 0, 1, 0], 1, ac.signal);
    const w0 = SimWorker.instances[0];
    w0.hello();
    await flush();
    ac.abort();
    expect(w0.terminated).toBe(false);

    w0.answerOk(w0.posted[0], true);
    await flush();
    expect(w0.terminated).toBe(true);

    // Next task starts a fresh worker instead of reusing the broken one.
    const next = mod.buildGroupedShapeOffThread(solidAndHole(3), 1000);
    expect(SimWorker.instances).toHaveLength(2);
    const w1 = SimWorker.instances[1];
    w1.hello();
    await flush();
    w1.answerOk(w1.posted[0]);
    expect((await next).group?.id).toBe("worker-task-3");
  });

  it("releases an idle replacement worker that is still starting once all pending work is called off, but keeps one a caller still awaits", async () => {
    vi.useFakeTimers();
    const mod = await loadMod();
    const ac2 = new AbortController();
    const first = mod.buildGroupedShapeOffThread(solidAndHole(1), 1000);
    void mod.buildGroupedShapeOffThread(solidAndHole(2), 1000, ac2.signal);
    SimWorker.instances[0].hello();
    await vi.advanceTimersByTimeAsync(mod.GEOMETRY_WORKER_TIMEOUT_MS);
    await first;

    // Replacement worker w1 is mid-start for task 2: not idle yet.
    const w1 = SimWorker.instances[1];
    expect(w1.terminated).toBe(false);
    expect(mod.releaseIdleGeometryWorker()).toBe(false);
    expect(w1.terminated).toBe(false);

    // Editor closes: task 2 is called off and idle worker is released while w1 has not said hello.
    mod.callOffGeometryTask(ac2, true);
    expect(mod.releaseIdleGeometryWorker()).toBe(true);
    expect(w1.terminated).toBe(true);
    expect(mod.releaseIdleGeometryWorker()).toBe(false);

    // A worker that a live caller is still awaiting during start must not be released.
    const third = mod.buildGroupedShapeOffThread(solidAndHole(3), 1000);
    const w2 = SimWorker.instances[2];
    expect(mod.releaseIdleGeometryWorker()).toBe(false);
    expect(w2.terminated).toBe(false);
    w2.hello();
    await flush();
    w2.answerOk(w2.posted[0]);
    expect((await third).group?.id).toBe("worker-task-3");
  });

  it("leaves no stale workerReady handle when Worker construction throws", async () => {
    SimWorker.failOnCreate = true;
    const mod = await loadMod();
    const res = await mod.buildGroupedShapeOffThread(solidAndHole(1), 1000);
    expect(res.group?.id).toBe("page-group-1");
    expect(mod.releaseIdleGeometryWorker()).toBe(false);
  });

  it("holds worker lifecycle invariants across 100 seeded random schedules", async () => {
    const sharedPos = [0, 0, 0, 1, 0, 0, 0, 1, 0];
    const sharedMaster = [{ id: "m1", kind: "box" }] as unknown as WorkplaneShape[];

    for (let seed = 1; seed <= 100; seed += 1) {
      vi.useFakeTimers();
      SimWorker.instances = [];
      SimWorker.failOnCreate = false;
      SimWorker.failNextPost = false;
      pageStats.groupCalls = [];
      pageStats.hollowCalls = [];
      pageStats.faceCalls = [];
      pageStats.simplifyCalls = [];
      pageStats.moldCalls = [];

      const rng = mulberry32(seed * 2654435761 + 17);
      const mod = await loadMod("v1");
      let lastBusy = false;
      const unsub = mod.subscribeGeometryBusy((b) => { lastBusy = b; });

      type Tracked = {
        tag: number;
        kind: "group" | "hollow" | "face" | "simplify" | "mold";
        controller: AbortController | null;
        settledCount: number;
        outcome: { ok: true; value: any } | { ok: false; error: any } | null;
      };
      const tasks: Tracked[] = [];
      let nextTag = 1;
      let workerCrashedOrUnstartable = false;
      let postFailed = false;

      const checkStep = () => {
        const live = SimWorker.instances.filter((w) => !w.terminated);
        expect(live.length, `seed ${seed}: at most one live worker`).toBeLessThanOrEqual(1);
        for (const w of live) {
          expect(w.corrupted, `seed ${seed}: no live corrupted worker`).toBe(false);
        }
        for (const w of SimWorker.instances) {
          const ids = w.posted.map((m) => m.requestId);
          expect(new Set(ids).size, `seed ${seed}: no duplicate requestId`).toBe(ids.length);
        }
      };

      for (let step = 0; step < 18; step += 1) {
        const action = rng();
        const live = SimWorker.instances.filter((w) => !w.terminated);
        const starting = live.filter((w) => !w.saidHello);
        const running = live.filter((w) => w.saidHello);

        if (action < 0.28 && tasks.length < 8) {
          if (rng() < 0.06) {
            SimWorker.failOnCreate = true;
            workerCrashedOrUnstartable = true;
          }
          if (rng() < 0.05) {
            SimWorker.failNextPost = true;
            postFailed = true;
          }
          const tag = nextTag++;
          const controller = rng() < 0.7 ? new AbortController() : null;
          const r = rng();
          let kind: Tracked["kind"];
          let promise: Promise<any>;
          if (r < 0.35) {
            kind = "group";
            promise = mod.buildGroupedShapeOffThread(solidAndHole(tag), 1000, controller?.signal);
          } else if (r < 0.6) {
            kind = "hollow";
            promise = mod.meshHollowPositionsOffThread({ id: `hollow-${tag}`, kind: "box" } as unknown as WorkplaneShape, 2, [], {}, controller?.signal);
          } else if (r < 0.75) {
            kind = "face";
            promise = mod.faceReadPositionsOffThread({ id: `face-${tag}`, kind: "box", groupedShapes: [{ id: "a", kind: "box" }] } as unknown as WorkplaneShape, controller?.signal, false);
          } else if (r < 0.88) {
            kind = "simplify";
            promise = mod.simplifyKeptSourceOffThread(sharedPos, tag, controller?.signal);
          } else {
            kind = "mold";
            promise = mod.analyseMoldOffThread(sharedMaster, { kind: "twoPart", wall: tag } as never, controller?.signal);
          }
          const entry: Tracked = { tag, kind, controller, settledCount: 0, outcome: null };
          tasks.push(entry);
          promise.then(
            (value) => { entry.settledCount += 1; entry.outcome = { ok: true, value }; },
            (error) => { entry.settledCount += 1; entry.outcome = { ok: false, error }; },
          );
        } else if (action < 0.45 && starting.length > 0) {
          const w = starting[0];
          const r2 = rng();
          if (r2 < 0.74) w.hello("v1");
          else if (r2 < 0.86) { workerCrashedOrUnstartable = true; w.hello("wrong"); }
          else { workerCrashedOrUnstartable = true; w.crash(); }
        } else if (action < 0.68 && running.length > 0 && running[0].unanswered.length > 0) {
          const w = running[0];
          const msg = w.unanswered[0];
          const r2 = rng();
          if (r2 < 0.35) w.answerOk(msg, false);
          else if (r2 < 0.50) w.answerOk(msg, true);
          else if (r2 < 0.62) w.answerErr(msg, "normal");
          else if (r2 < 0.75) w.answerErr(msg, "oom");
          else if (r2 < 0.85) w.answerErr(msg, "occtOom");
          else if (r2 < 0.93) w.answerErr(msg, "kernelLost");
          else { workerCrashedOrUnstartable = true; w.crash(); }
        } else if (action < 0.82) {
          const abortable = tasks.filter((t) => t.controller && !t.controller.signal.aborted);
          if (abortable.length > 0) {
            const pick = abortable[Math.floor(rng() * abortable.length)];
            if (rng() < 0.5) mod.callOffGeometryTask(pick.controller, rng() < 0.3);
            else pick.controller!.abort();
          }
        } else {
          const dt = [0, 50, 5_000, 15_000, 180_000][Math.floor(rng() * 5)];
          if (dt >= 15_000 && starting.length > 0) workerCrashedOrUnstartable = true;
          await vi.advanceTimersByTimeAsync(dt);
        }

        if (rng() < 0.7) await flush();
        checkStep();
      }

      SimWorker.failOnCreate = false;
      SimWorker.failNextPost = false;
      for (let drain = 0; drain < 30; drain += 1) {
        await flush();
        const live = SimWorker.instances.filter((w) => !w.terminated);
        expect(live.length).toBeLessThanOrEqual(1);
        let progressed = false;
        for (const w of live) {
          if (!w.saidHello) { w.hello("v1"); progressed = true; }
          else if (w.unanswered.length > 0) { w.answerOk(w.unanswered[0], false); progressed = true; }
        }
        await flush();
        if (!progressed) {
          if (tasks.every((t) => t.controller?.signal.aborted || t.settledCount > 0)) break;
          await vi.advanceTimersByTimeAsync(180_000);
        }
      }

      for (const t of tasks) {
        expect(t.settledCount, `seed ${seed} task#${t.tag} settles at most once`).toBeLessThanOrEqual(1);
        if (!t.controller?.signal.aborted) {
          expect(t.settledCount, `seed ${seed} non-aborted task#${t.tag} settles`).toBe(1);
        }
        if (t.settledCount === 1 && t.outcome?.ok) {
          if (t.kind === "group") {
            const id = t.outcome.value?.group?.id;
            if (id !== undefined) expect([`worker-task-${t.tag}`, `page-group-${t.tag}`]).toContain(id);
          } else if (t.kind === "hollow") {
            expect(t.outcome.value?.positions?.[0]).toBe(t.tag);
          } else if (t.kind === "face") {
            expect(t.outcome.value?.[0]).toBe(t.tag);
          } else if (t.kind === "simplify") {
            expect(t.outcome.value?.positions?.[0]).toBe(t.tag);
          }
        }
      }
      if (!workerCrashedOrUnstartable && !postFailed) {
        expect(pageStats.groupCalls).toEqual([]);
        expect(pageStats.hollowCalls).toEqual([]);
        expect(pageStats.faceCalls).toEqual([]);
      }
      expect(lastBusy, `seed ${seed}: busy resets`).toBe(false);

      unsub();
      vi.useRealTimers();
    }
  }, 30_000);
});
