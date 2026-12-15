import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { createCdpSender, waitForSocketOpen } from "../../scripts/guide-screenshots.mjs";

const root = resolve(__dirname, "../..");

class FakeSocket extends EventTarget {
  sent: string[] = [];
  send(data: string) {
    this.sent.push(data);
  }
}

describe("audit gp4-02: guide-screenshots WebSocket lifecycle and cleanup", () => {
  it("waitForSocketOpen resolves on open and rejects on error or close", async () => {
    const ok = new FakeSocket();
    const okPromise = waitForSocketOpen(ok);
    ok.dispatchEvent(new Event("open"));
    await expect(okPromise).resolves.toBeUndefined();

    const errored = new FakeSocket();
    const errorPromise = waitForSocketOpen(errored);
    errored.dispatchEvent(new Event("error"));
    await expect(errorPromise).rejects.toThrow("failed to open");

    const closed = new FakeSocket();
    const closePromise = waitForSocketOpen(closed);
    closed.dispatchEvent(new Event("close"));
    await expect(closePromise).rejects.toThrow("closed before opening");
  });

  it("createCdpSender resolves matching replies and rejects in-flight calls on close or error", async () => {
    const socket = new FakeSocket();
    const send = createCdpSender(socket);

    const first = send("Page.enable");
    const { id } = JSON.parse(socket.sent[0]);
    socket.dispatchEvent(new MessageEvent("message", { data: JSON.stringify({ id, result: { ok: true } }) }));
    await expect(first).resolves.toEqual({ ok: true });

    const second = send("Runtime.evaluate", { expression: "1+1" });
    socket.dispatchEvent(new Event("close"));
    await expect(second).rejects.toThrow("CDP Runtime.evaluate: WebSocket closed");
  });

  it("session() cleans up Edge and profile on startup error", () => {
    const source = readFileSync(resolve(root, "scripts/guide-screenshots.mjs"), "utf8");
    const sessionStart = source.indexOf("async function session(");
    const runStart = source.indexOf("async function run(", sessionStart);
    const body = source.slice(sessionStart, runStart);
    expect(body).toContain("catch (error) {\n    close();\n    throw error;\n  }");
  });
});

describe("audit gp4-02: measure-main-thread browser cleanup and build-static-export node check", () => {
  it("measure-main-thread closes the browser in a finally block", () => {
    const source = readFileSync(resolve(root, "scripts/measure-main-thread.mjs"), "utf8");
    expect(source).toMatch(/try\s*\{[\s\S]*openEditor\(context\)[\s\S]*\}\s*finally\s*\{\s*await browser\.close\(\);/);
  });

  it("build-static-export checks the Node.js version first", () => {
    const source = readFileSync(resolve(root, "scripts/build-static-export.mjs"), "utf8");
    const checkPos = source.indexOf('run(["scripts/check-node-version.mjs"])');
    const copyPos = source.indexOf('run(["scripts/copy-occt-wasm.mjs"])');
    expect(checkPos).toBeGreaterThan(-1);
    expect(checkPos).toBeLessThan(copyPos);
  });
});
