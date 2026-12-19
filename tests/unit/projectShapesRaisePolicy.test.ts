import { afterEach, describe, expect, it, vi } from "vitest";
import { createRaisePolicy, toleratesRaisedStorage } from "@/lib/projectShapesRaisePolicy";

function fakeChannel() {
  const sent: unknown[] = [];
  const channel = {
    onmessage: null as ((event: MessageEvent) => void) | null,
    onmessageerror: null as (() => void) | null,
    postMessage: (message: unknown) => { sent.push(message); },
    close: vi.fn(),
  };
  const say = (data: unknown) => channel.onmessage?.({ data } as MessageEvent);
  return { channel, sent, say };
}
const here = (version: string, kind: "here" | "hello" = "here") => ({ kind, tabId: "x", version, projectId: null });

afterEach(() => vi.useRealTimers());

describe("raising the design storage: who has to be asked", () => {
  it("knows which versions cope with a raised storage", () => {
    expect(toleratesRaisedStorage("1.206.0")).toBe(true);
    expect(toleratesRaisedStorage("1.207.3")).toBe(true);
    expect(toleratesRaisedStorage("2.0.0")).toBe(true);
    expect(toleratesRaisedStorage("1.205.9")).toBe(false);
    expect(toleratesRaisedStorage("1.206.0-beta")).toBe(false);
    expect(toleratesRaisedStorage("unknown")).toBe(false);
    expect(toleratesRaisedStorage(undefined)).toBe(false);
  });

  it("asks with the listener already in place, and clears when nobody answers", async () => {
    vi.useFakeTimers();
    const { channel, sent } = fakeChannel();
    const policy = createRaisePolicy({ createChannel: () => channel, waitMs: 3000 });
    policy.start();
    expect(channel.onmessage).toBeTypeOf("function");
    expect(sent).toEqual([expect.objectContaining({ kind: "ask" })]);
    expect(policy.raiseAllowed()).toBe(false);
    await vi.advanceTimersByTimeAsync(3000);
    expect(policy.raiseAllowed()).toBe(true);
    expect(policy.proceed()).toBe(true);
    expect(channel.close).toHaveBeenCalled();
    expect(policy.raiseAllowed()).toBe(false);
  });

  it("asks only once however often it is started", () => {
    const { channel, sent } = fakeChannel();
    const policy = createRaisePolicy({ createChannel: () => channel });
    policy.start();
    policy.start();
    expect(sent).toHaveLength(1);
  });

  it("denies when an old tab answers", async () => {
    vi.useFakeTimers();
    const { channel, say } = fakeChannel();
    const policy = createRaisePolicy({ createChannel: () => channel, waitMs: 3000 });
    policy.start();
    say(here("1.150.0"));
    await vi.advanceTimersByTimeAsync(5000);
    expect(policy.raiseAllowed()).toBe(false);
    expect(policy.proceed()).toBe(false);
  });

  it("denies when an old tab answers late, after the first wait but before the raise begins", async () => {
    vi.useFakeTimers();
    const { channel, say } = fakeChannel();
    const policy = createRaisePolicy({ createChannel: () => channel, waitMs: 3000 });
    policy.start();
    await vi.advanceTimersByTimeAsync(3000);
    expect(policy.raiseAllowed()).toBe(true);
    say(here("1.100.0"));
    expect(policy.raiseAllowed()).toBe(false);
    expect(policy.proceed()).toBe(false);
  });

  it("denies when an old tab announces itself with hello", async () => {
    vi.useFakeTimers();
    const { channel, say } = fakeChannel();
    const policy = createRaisePolicy({ createChannel: () => channel, waitMs: 3000 });
    policy.start();
    await vi.advanceTimersByTimeAsync(3000);
    say(here("1.100.0", "hello"));
    expect(policy.proceed()).toBe(false);
  });

  it("does not count an early answer of a current tab as a release", async () => {
    vi.useFakeTimers();
    const { channel, say } = fakeChannel();
    const policy = createRaisePolicy({ createChannel: () => channel, waitMs: 3000 });
    policy.start();
    say(here("1.207.0"));
    expect(policy.raiseAllowed()).toBe(false);
    await vi.advanceTimersByTimeAsync(3000);
    expect(policy.raiseAllowed()).toBe(true);
  });

  it("denies for a version it does not know", () => {
    const { channel, say } = fakeChannel();
    const policy = createRaisePolicy({ createChannel: () => channel });
    policy.start();
    say(here("banana"));
    expect(policy.raiseAllowed()).toBe(false);
  });

  it("ignores bye, ask and strangers' messages", async () => {
    vi.useFakeTimers();
    const { channel, say } = fakeChannel();
    const policy = createRaisePolicy({ createChannel: () => channel, waitMs: 10 });
    policy.start();
    say({ kind: "bye", tabId: "x" });
    say({ kind: "ask", tabId: "x" });
    say("noise");
    await vi.advanceTimersByTimeAsync(10);
    expect(policy.raiseAllowed()).toBe(true);
  });

  it("never raises without a channel or when the channel fails", () => {
    const none = createRaisePolicy({ createChannel: () => { throw new Error("no channel"); } });
    none.start();
    expect(none.raiseAllowed()).toBe(false);
    const broken = fakeChannel();
    broken.channel.postMessage = () => { throw new Error("closed"); };
    const policy = createRaisePolicy({ createChannel: () => broken.channel });
    policy.start();
    expect(policy.raiseAllowed()).toBe(false);
    const erroring = fakeChannel();
    const third = createRaisePolicy({ createChannel: () => erroring.channel });
    third.start();
    erroring.channel.onmessageerror?.();
    expect(third.raiseAllowed()).toBe(false);
  });

  it("does not try again after a failed raise", async () => {
    vi.useFakeTimers();
    const { channel } = fakeChannel();
    const policy = createRaisePolicy({ createChannel: () => channel, waitMs: 10 });
    policy.start();
    await vi.advanceTimersByTimeAsync(10);
    expect(policy.proceed()).toBe(true);
    policy.failed();
    expect(policy.raiseAllowed()).toBe(false);
    policy.start();
    expect(policy.raiseAllowed()).toBe(false);
  });
});
