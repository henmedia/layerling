import { describe, expect, it } from "vitest";
import {
  EMBED_HOST_NAME_MAX,
  acceptedFormats,
  createEmbedHostLink,
  fetchEmbedHostOrigins,
  hostAcceptsFile,
  normalizeHostOrigin,
  parseHostMessage,
  parseHostOrigins,
  parseOpenPath,
  sanitizeHostName,
  type EmbedHost,
  type EmbedHostOpenRequest,
  type EmbedHostWindow,
} from "@/lib/embedHost";

type Posted = { message: Record<string, unknown>; origin: string; transfer?: Transferable[] };

/** The editor's window inside a frame: `parent` records what it is sent, `deliver` plays a message to the editor. */
function framedEditor() {
  const posted: Posted[] = [];
  const parent = { postMessage: (message: unknown, origin: string, transfer?: Transferable[]) => posted.push({ message: message as Record<string, unknown>, origin, transfer }) };
  const listeners = new Set<(event: MessageEvent) => void>();
  const self: EmbedHostWindow = {
    parent,
    addEventListener: (_type, listener) => listeners.add(listener),
    removeEventListener: (_type, listener) => listeners.delete(listener),
  };
  const deliver = (data: unknown, { source = parent as unknown, origin = "https://host.example" } = {}) => {
    for (const listener of listeners) listener({ data, source, origin } as MessageEvent);
  };
  return { self, parent, posted, listeners, deliver };
}

const introduction = (extra: Record<string, unknown> = {}) => ({ type: "layerling:host", version: 1, name: "OrcaSlicer", ...extra });

describe("embedding host handshake", () => {
  it("stays silent when the editor is not framed", () => {
    const listeners: unknown[] = [];
    const self = { addEventListener: (...args: unknown[]) => listeners.push(args), removeEventListener: () => undefined } as unknown as EmbedHostWindow;
    (self as { parent: unknown }).parent = self;
    expect(createEmbedHostLink(self, () => undefined)).toBeNull();
    expect(listeners).toHaveLength(0);
  });

  it("says hello to the framing window, carrying nothing about the design", () => {
    const frame = framedEditor();
    createEmbedHostLink(frame.self, () => undefined);
    expect(frame.posted).toEqual([{ message: { type: "layerling:hello", version: 1 }, origin: "*", transfer: undefined }]);
  });

  it("answers a host's introduction with ready, to the host's origin", () => {
    const frame = framedEditor();
    const heard: EmbedHost[] = [];
    const link = createEmbedHostLink(frame.self, (host) => heard.push(host))!;
    frame.deliver(introduction({ accepts: ["3mf"] }));
    expect(heard).toEqual([{ name: "OrcaSlicer", accepts: ["3mf"] }]);
    expect(link.host()).toEqual({ name: "OrcaSlicer", accepts: ["3mf"] });
    expect(frame.posted.at(-1)).toEqual({ message: { type: "layerling:ready", version: 1 }, origin: "https://host.example", transfer: undefined });
  });

  it("answers a host page with the opaque origin (a plugin tab) on any origin", () => {
    const frame = framedEditor();
    createEmbedHostLink(frame.self, () => undefined);
    frame.deliver(introduction(), { origin: "null" });
    expect(frame.posted.at(-1)?.origin).toBe("*");
  });

  it("ignores messages from anyone but the framing window", () => {
    const frame = framedEditor();
    const heard: EmbedHost[] = [];
    const link = createEmbedHostLink(frame.self, (host) => heard.push(host))!;
    frame.deliver(introduction(), { source: { postMessage: () => undefined } });
    frame.deliver(introduction(), { source: null });
    expect(heard).toHaveLength(0);
    expect(link.host()).toBeNull();
    expect(frame.posted).toHaveLength(1); // the hello only
  });

  it("ignores other versions, other types and malformed messages", () => {
    const frame = framedEditor();
    const heard: EmbedHost[] = [];
    createEmbedHostLink(frame.self, (host) => heard.push(host));
    for (const data of [
      introduction({ version: 2 }),
      introduction({ version: "1" }),
      { type: "layerling:host", name: "OrcaSlicer" },
      { type: "layerling:request-model", version: 1, requestId: 1 },
      introduction({ name: "   " }),
      introduction({ name: 42 }),
      "layerling:host",
      null,
      [introduction()],
    ]) frame.deliver(data);
    expect(heard).toHaveLength(0);
    expect(frame.posted).toHaveLength(1);
  });

  it("has no way for the host to ask for the design", () => {
    const frame = framedEditor();
    createEmbedHostLink(frame.self, () => undefined);
    frame.deliver(introduction());
    frame.deliver({ type: "layerling:request-model", version: 1, requestId: 7, format: "stl" });
    frame.deliver({ type: "layerling:file", version: 1 });
    expect(frame.posted.map((entry) => entry.message.type)).toEqual(["layerling:hello", "layerling:ready"]);
  });

  it("takes a later introduction as the host from then on", () => {
    const frame = framedEditor();
    const link = createEmbedHostLink(frame.self, () => undefined)!;
    frame.deliver(introduction());
    frame.deliver(introduction({ name: "PrusaSlicer", accepts: ["stl"] }), { origin: "http://127.0.0.1:8000" });
    expect(link.host()).toEqual({ name: "PrusaSlicer", accepts: ["stl"] });
    expect(frame.posted.at(-1)?.origin).toBe("http://127.0.0.1:8000");
  });

  it("sends a file only when asked to by the editor, as a transferred ArrayBuffer", async () => {
    const frame = framedEditor();
    const link = createEmbedHostLink(frame.self, () => undefined)!;
    await expect(link.send("part.stl", new Blob(["solid"]))).rejects.toThrow();
    frame.deliver(introduction());
    await link.send("part.stl", new Blob(["solid part"], { type: "model/stl" }));
    const sent = frame.posted.at(-1)!;
    expect(sent.origin).toBe("https://host.example");
    expect(sent.message).toMatchObject({ type: "layerling:file", version: 1, fileName: "part.stl", mediaType: "model/stl", size: 10 });
    expect(sent.message.data).toBeInstanceOf(ArrayBuffer);
    expect(new TextDecoder().decode(sent.message.data as ArrayBuffer)).toBe("solid part");
    expect(sent.transfer).toEqual([sent.message.data]);
  });

  it("names the media type from the extension when the blob has none", async () => {
    const frame = framedEditor();
    const link = createEmbedHostLink(frame.self, () => undefined)!;
    frame.deliver(introduction());
    await link.send("plates.zip", new Blob([new Uint8Array([1, 2])]));
    expect(frame.posted.at(-1)?.message.mediaType).toBe("application/zip");
  });

  it("sends the documented media types, also where the export's own blob says another", async () => {
    const frame = framedEditor();
    const link = createEmbedHostLink(frame.self, () => undefined)!;
    frame.deliver(introduction());
    for (const [file, own, documented] of [["part.obj", "text/plain", "model/obj"], ["part.step", "application/step", "model/step"], ["part.dxf", "application/dxf", "image/vnd.dxf"], ["part.svg", "image/svg+xml;charset=utf-8", "image/svg+xml"]]) {
      await link.send(file, new Blob(["x"], { type: own }));
      expect(frame.posted.at(-1)?.message.mediaType, file).toBe(documented);
    }
  });

  it("stops listening once disposed", () => {
    const frame = framedEditor();
    const link = createEmbedHostLink(frame.self, () => undefined)!;
    link.dispose();
    expect(frame.listeners.size).toBe(0);
    expect(link.host()).toBeNull();
  });
});

describe("embedding host details", () => {
  it("keeps the host's name to one short line of text", () => {
    expect(sanitizeHostName("  Orca\nSlicer\t 2.5 ")).toBe("Orca Slicer 2.5");
    expect(sanitizeHostName("Bambu\u202eoiduts")).toBe("Bambu oiduts");
    expect(sanitizeHostName("x".repeat(100))).toHaveLength(EMBED_HOST_NAME_MAX);
    expect(sanitizeHostName("<b>Prusa</b>")).toBe("<b>Prusa</b>"); // shown as text, never as markup
    expect(sanitizeHostName(null)).toBe("");
  });

  it("knows the formats the export window writes and falls back to STL and 3MF", () => {
    expect(acceptedFormats(["STL", ".3mf", "exe", 3])).toEqual(["stl", "3mf"]);
    expect(acceptedFormats(["step"])).toEqual(["step"]);
    expect(acceptedFormats(["exe"])).toEqual(["stl", "3mf"]);
    expect(acceptedFormats(undefined)).toEqual(["stl", "3mf"]);
    expect(parseHostMessage(introduction({ accepts: "stl" }))?.accepts).toEqual(["stl", "3mf"]);
  });

  it("offers the target only for a file the host takes", () => {
    const host = { name: "OrcaSlicer", accepts: ["stl", "3mf"] as const };
    expect(hostAcceptsFile(host, "Bracket.STL")).toBe(true);
    expect(hostAcceptsFile(host, "Bracket.zip")).toBe(false);
    expect(hostAcceptsFile(host, "Bracket")).toBe(false);
    expect(hostAcceptsFile(null, "Bracket.stl")).toBe(false);
  });
});

describe("open and saved for an origin the operator listed (Discussion #2536)", () => {
  const CLASS = "https://class.example.org";
  const open = (path: unknown = "Homework/Rocket.lyl") => ({ type: "layerling:open", version: 1, path });
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  function linked(origins: readonly string[] = [CLASS]) {
    const frame = framedEditor();
    const opened: EmbedHostOpenRequest[] = [];
    let asked = 0;
    const link = createEmbedHostLink(frame.self, () => undefined, {
      allowedOrigins: async () => { asked += 1; return origins; },
      onOpen: (request) => opened.push(request),
    })!;
    return { ...frame, link, opened, asked: () => asked };
  }

  it("offers both in ready to a listed origin, once the server has answered", async () => {
    const frame = linked();
    frame.deliver(introduction(), { origin: CLASS });
    expect(frame.posted).toHaveLength(1); // waits for the list instead of answering without it
    await settle();
    expect(frame.posted.at(-1)).toEqual({ message: { type: "layerling:ready", version: 1, features: ["open", "saved"] }, origin: CLASS, transfer: undefined });
    expect(frame.asked()).toBe(1);
  });

  it("does not ask the server when the page is not framed", () => {
    let asked = 0;
    const self = { addEventListener: () => undefined, removeEventListener: () => undefined } as unknown as EmbedHostWindow;
    (self as { parent: unknown }).parent = self;
    expect(createEmbedHostLink(self, () => undefined, { allowedOrigins: async () => { asked += 1; return [CLASS]; } })).toBeNull();
    expect(asked).toBe(0);
  });

  it("keeps ready as it was for any other origin, the opaque one included", async () => {
    for (const origin of ["https://other.example", "null", "https://class.example.org:8443"]) {
      const frame = linked([CLASS, "null"]);
      frame.deliver(introduction(), { origin });
      await settle();
      expect(frame.posted.at(-1)?.message, origin).toEqual({ type: "layerling:ready", version: 1 });
    }
  });

  it("opens a design for the listed host that introduced itself", async () => {
    const frame = linked();
    frame.deliver(introduction(), { origin: CLASS });
    frame.deliver(open(), { origin: CLASS });
    await settle();
    expect(frame.opened).toEqual([{ path: "Homework/Rocket.lyl", folder: "Homework", fileName: "Rocket.lyl" }]);
    frame.deliver(open("Rocket.lyl"), { origin: CLASS });
    expect(frame.opened.at(-1)).toEqual({ path: "Rocket.lyl", folder: "", fileName: "Rocket.lyl" });
  });

  it("ignores open from an origin that is not listed, without an introduction, or from another window", async () => {
    const frame = linked();
    await settle();
    frame.deliver(open(), { origin: CLASS }); // no introduction yet
    frame.deliver(introduction(), { origin: "https://other.example" });
    frame.deliver(open(), { origin: "https://other.example" });
    frame.deliver(open(), { origin: CLASS }); // the host on record is the other origin
    frame.deliver(introduction(), { origin: CLASS });
    frame.deliver(open(), { origin: CLASS, source: { postMessage: () => undefined } });
    frame.deliver({ ...open(), version: 2 }, { origin: CLASS });
    expect(frame.opened).toEqual([]);
  });

  it("ignores open when the operator listed nothing, or the server could not be asked", async () => {
    const answers: Array<() => Promise<readonly string[]>> = [async () => [], async () => { throw new Error("offline"); }];
    for (const allowedOrigins of answers) {
      const frame = framedEditor();
      const opened: unknown[] = [];
      createEmbedHostLink(frame.self, () => undefined, {
        allowedOrigins,
        onOpen: (request) => opened.push(request),
      });
      frame.deliver(introduction(), { origin: CLASS });
      frame.deliver(open(), { origin: CLASS });
      await settle();
      expect(opened).toEqual([]);
      expect(frame.posted.at(-1)?.message).toEqual({ type: "layerling:ready", version: 1 });
    }
  });

  it("refuses paths that could leave the user's folder or are no design", () => {
    for (const path of ["", "/Rocket.lyl", "../Rocket.lyl", "Homework/../Rocket.lyl", "Homework//Rocket.lyl", "./Rocket.lyl",
      "Homework\\Rocket.lyl", "Rocket.stl", "Rocket", "Rock\u0000et.lyl", "Homework/", "x".repeat(1030) + ".lyl", 42, null]) {
      expect(parseOpenPath(path), String(path)).toBeNull();
    }
    expect(parseOpenPath(".users/anna/Rocket.LYL")).toEqual({ path: ".users/anna/Rocket.LYL", folder: ".users/anna", fileName: "Rocket.LYL" });
  });

  it("says saved, with the path only, to the listed origin and never to \"*\"", async () => {
    const frame = linked();
    frame.link.saved("Rocket.lyl"); // nobody introduced: nothing
    frame.deliver(introduction(), { origin: CLASS });
    await settle();
    frame.link.saved("Homework/Rocket.lyl");
    expect(frame.posted.at(-1)).toEqual({ message: { type: "layerling:saved", version: 1, path: "Homework/Rocket.lyl" }, origin: CLASS, transfer: undefined });
    const count = frame.posted.length;
    frame.link.saved("../elsewhere.lyl");
    frame.deliver(introduction(), { origin: "null" });
    frame.link.saved("Rocket.lyl");
    expect(frame.posted.slice(count).map((entry) => entry.message.type)).toEqual(["layerling:ready"]);
    expect(frame.posted.every((entry) => entry.message.type !== "layerling:saved" || entry.origin === CLASS)).toBe(true);
  });

  it("says nothing of saves to a host whose origin is not listed", async () => {
    const frame = linked();
    frame.deliver(introduction(), { origin: "https://other.example" });
    await settle();
    frame.link.saved("Rocket.lyl");
    expect(frame.posted.map((entry) => entry.message.type)).toEqual(["layerling:hello", "layerling:ready"]);
  });

  it("drops what waited for the server once disposed", async () => {
    const frame = linked();
    frame.deliver(introduction(), { origin: CLASS });
    frame.link.dispose();
    await settle();
    expect(frame.posted).toHaveLength(1);
  });

  it("handles no more of the queued messages once the first one disposed the link (Antigravity, round 1 of #2677)", async () => {
    const frame = framedEditor();
    let heard = 0;
    let link: ReturnType<typeof createEmbedHostLink> = null;
    link = createEmbedHostLink(frame.self, () => { heard += 1; link?.dispose(); }, { allowedOrigins: async () => [CLASS] })!;
    frame.deliver(introduction(), { origin: CLASS });
    frame.deliver(introduction({ name: "Second" }), { origin: CLASS });
    await settle();
    // Only the hello went out, and the first queued introduction was heard: nothing after the dispose.
    expect(heard).toBe(1);
    expect(frame.posted.filter((entry) => entry.message.type === "layerling:ready")).toHaveLength(1);
  });
});

describe("the operator's list of host origins", () => {
  it("takes full http(s) origins and writes them as a browser does", () => {
    expect(normalizeHostOrigin(" https://Class.Example.org/ ")).toBe("https://class.example.org");
    expect(normalizeHostOrigin("https://class.example.org:443")).toBe("https://class.example.org");
    expect(normalizeHostOrigin("http://127.0.0.1:8098")).toBe("http://127.0.0.1:8098");
    for (const value of ["*", "null", "class.example.org", "https://class.example.org/class", "ftp://class.example.org", "https://a@class.example.org", "https://", 7]) {
      expect(normalizeHostOrigin(value), String(value)).toBeNull();
    }
  });

  it("reads the setting and the server's answer alike, without doubles", () => {
    expect(parseHostOrigins("https://a.example, *, https://A.example/ ,http://b.example:8080")).toEqual(["https://a.example", "http://b.example:8080"]);
    expect(parseHostOrigins(["https://a.example", 3, "null"])).toEqual(["https://a.example"]);
    expect(parseHostOrigins(undefined)).toEqual([]);
  });

  it("asks the shared projects endpoint and takes any failure as no list", async () => {
    const answer = (body: unknown, ok = true) => (async () => ({ ok, json: async () => body })) as unknown as typeof fetch;
    let asked = "";
    const spy = (async (url: string) => { asked = url; return { ok: true, json: async () => ({ embedHostOrigins: ["https://a.example"] }) }; }) as unknown as typeof fetch;
    expect(await fetchEmbedHostOrigins("store.php", spy)).toEqual(["https://a.example"]);
    expect(asked).toBe("store.php?embedHost=1");
    expect(await fetchEmbedHostOrigins("store.php", answer({}, false))).toEqual([]);
    expect(await fetchEmbedHostOrigins("store.php", answer(null))).toEqual([]);
    expect(await fetchEmbedHostOrigins("store.php", (async () => { throw new Error("offline"); }) as unknown as typeof fetch)).toEqual([]);
  });
});
