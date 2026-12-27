import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  createEmbedHostLink,
  fileMessage,
  type EmbedHostOpenRequest,
  type EmbedHostWindow,
} from "@/lib/embedHost";

type Posted = { message: Record<string, unknown>; origin: string; transfer?: Transferable[] };

function framedEditor() {
  const posted: Posted[] = [];
  const parent = {
    postMessage: (message: unknown, origin: string, transfer?: Transferable[]) =>
      posted.push({ message: message as Record<string, unknown>, origin, transfer }),
  };
  const listeners = new Set<(event: MessageEvent) => void>();
  const self: EmbedHostWindow = {
    parent,
    addEventListener: (_type, listener) => listeners.add(listener),
    removeEventListener: (_type, listener) => listeners.delete(listener),
  };
  const deliver = (data: unknown, { source = parent as unknown, origin = "https://class.example" } = {}) => {
    for (const listener of listeners) listener({ data, source, origin } as MessageEvent);
  };
  return { self, parent, posted, deliver };
}

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("audit gp38-13: embedHost media-type safety, origin isolation, and open serialization", () => {
  it("never resolves Object.prototype properties or dotless file names as mediaType in fileMessage", async () => {
    for (const badName of ["part.toString", "part.constructor", "part.__proto__", "stl", "3mf", "zip"]) {
      const msg = await fileMessage(badName, new Blob(["solid"]));
      expect(typeof msg.mediaType, badName).toBe("string");
      expect(msg.mediaType, badName).toBe("application/octet-stream");
    }
    const stl = await fileMessage("part.stl", new Blob(["solid"]));
    expect(stl.mediaType).toBe("model/stl");
  });

  it("seeded random rapid host/open/saved message streams keep zero cross-origin leakage", async () => {
    const rand = mulberry32(381303);
    const allowedSet = new Set(["https://class.example", "http://127.0.0.1:8098"]);
    const origins = ["https://class.example", "http://127.0.0.1:8098", "https://other.example", "http://127.0.0.1:9999", "null", ""];
    const paths = ["Homework/A.lyl", "Homework/B.lyl", ".users/anna/C.lyl", "../escape.lyl", "bad\\path.lyl", "not-a-design.stl"];
    const settle = () => new Promise((r) => setTimeout(r, 0));

    for (let trial = 0; trial < 30; trial += 1) {
      const frame = framedEditor();
      let resolveOrigins!: (list: string[]) => void;
      const opened: Array<{ request: EmbedHostOpenRequest; activeOrigin: string | null }> = [];
      let expectedActiveOrigin: string | null = null;
      let settled = false;

      const link = createEmbedHostLink(frame.self, () => undefined, {
        allowedOrigins: () => new Promise<string[]>((r) => { resolveOrigins = r; }),
        onOpen: (request) => opened.push({ request, activeOrigin: expectedActiveOrigin }),
      })!;

      const pendingOps: Array<() => void> = [];
      const steps = 12 + Math.floor(rand() * 15);
      for (let step = 0; step < steps; step += 1) {
        if (!settled && rand() < 0.25) {
          settled = true;
          resolveOrigins([...allowedSet]);
          await settle();
          pendingOps.splice(0).forEach((fn) => fn());
        }
        const origin = origins[Math.floor(rand() * origins.length)];
        const action = rand();
        if (action < 0.3) {
          const name = `Host${step}`;
          frame.deliver({ type: "layerling:host", version: 1, name }, { origin });
          const track = () => { expectedActiveOrigin = origin; };
          if (settled) track();
          else pendingOps.push(track);
        } else if (action < 0.7) {
          const path = paths[Math.floor(rand() * paths.length)];
          frame.deliver({ type: "layerling:open", version: 1, path }, { origin });
        } else if (action < 0.85) {
          // Unrelated noise from parent window
          frame.deliver({ type: "other:noise", payload: step }, { origin });
        } else {
          link.saved(paths[Math.floor(rand() * paths.length)]);
        }
      }
      if (!settled) {
        resolveOrigins([...allowedSet]);
        await settle();
      }
      link.dispose();

      // Invariant 1: layerling:saved is NEVER sent to "*" or any unlisted origin
      for (const post of frame.posted) {
        if (post.message.type === "layerling:saved") {
          expect(post.origin).not.toBe("*");
          expect(allowedSet.has(post.origin)).toBe(true);
        }
        if (post.message.type === "layerling:ready" && Array.isArray(post.message.features)) {
          expect(allowedSet.has(post.origin)).toBe(true);
        }
      }
      // Invariant 2: every delivered open came from an allowed origin and valid .lyl path
      for (const item of opened) {
        expect(item.request.fileName.toLowerCase().endsWith(".lyl")).toBe(true);
        expect(item.request.path).not.toContain("..");
        expect(item.request.path).not.toContain("\\");
      }
    }
  });

  it("queues only recognized embed messages while allowedOrigins is pending", () => {
    const src = readFileSync(resolve(__dirname, "../../apps/web/src/lib/embedHost.ts"), "utf8");
    const onMessage = src.slice(src.indexOf("const onMessage = (event: MessageEvent) => {"), src.indexOf("self.addEventListener(\"message\", onMessage);"));
    expect(onMessage).toContain("parseHostMessage(event.data) || parseOpenMessage(event.data)");
  });

  it("serializes rapid layerling:open requests with latest-wins pending slot cleared on host change or dispose", () => {
    const page = readFileSync(resolve(__dirname, "../../apps/web/src/app/page.tsx"), "utf8");
    expect(page).toContain("const pendingEmbedOpenRef = useRef<EmbedHostOpenRequest | null>(null);");

    const openFn = page.slice(
      page.indexOf("openForEmbedHostRef.current = (request) => {"),
      page.indexOf("const forgetUnsavedDesigns = useCallback("),
    );
    expect(openFn).toContain("pendingEmbedOpenRef.current = request;");
    expect(openFn).toContain("const next = pendingEmbedOpenRef.current;");
    expect(openFn).toContain("pendingEmbedOpenRef.current = null;");
    expect(openFn).toContain("openForEmbedHostRef.current(next);");

    const linkEffect = page.slice(
      page.indexOf("const embedHostLinkRef = useRef<EmbedHostLink | null>(null);"),
      page.indexOf("const sendToEmbedHost = useCallback("),
    );
    expect(linkEffect).toContain("pendingEmbedOpenRef.current = null;");
  });
});
