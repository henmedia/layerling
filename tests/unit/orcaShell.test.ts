import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const html = readFileSync(path.resolve(__dirname, "../../apps/web/public/orca-shell.html"), "utf8");
const script = html.split("<script>")[1].split("</script>")[0];
const ORIGIN = "https://layerling.example";

type Listener = (event: unknown) => void;

function frame(tag: string) {
  const posted: unknown[] = [];
  return {
    tag,
    id: "",
    src: "",
    srcdoc: "",
    style: {} as Record<string, string>,
    attributes: {} as Record<string, string>,
    posted,
    contentWindow: { postMessage: (message: unknown) => posted.push(message) },
    setAttribute(name: string, value: string) {
      this.attributes[name] = value;
    },
    addEventListener() {},
  };
}

function run({ bridge = true, framed = false, hash = "#t=secret" } = {}) {
  const sent: Array<Record<string, unknown>> = [];
  const frames: Array<ReturnType<typeof frame>> = [];
  const listeners: Record<string, Listener> = {};
  let fromHost: Listener = () => {};
  const window: Record<string, unknown> = {
    addEventListener: (type: string, listener: Listener) => (listeners[type] = listener),
  };
  window.top = framed ? {} : window;
  if (bridge) {
    window.orca = {
      postMessage: (message: Record<string, unknown>) => sent.push(message),
      onMessage: (listener: Listener) => (fromHost = listener),
    };
  }
  const location = { hash, pathname: "/orca-shell.html", search: "", origin: ORIGIN, href: `${ORIGIN}/orca-shell.html` };
  const history = {
    state: null as unknown,
    address: "",
    replaceState(state: unknown, _title: string, address: string) {
      this.state = state;
      this.address = address;
    },
  };
  const document = {
    createElement: (tag: string) => {
      const element = frame(tag);
      frames.push(element);
      return element;
    },
    body: { append() {} },
  };
  new Function("window", "document", "location", "history", script)(window, document, location, history);
  const [bar, app] = frames;
  return { sent, frames, bar, app, history, fromHost: (m: unknown) => fromHost(m), message: (e: unknown) => listeners.message(e) };
}

describe("orca-shell.html", () => {
  it("does nothing in a normal browser, when framed, or without a token", () => {
    for (const options of [{ bridge: false }, { framed: true }, { hash: "" }]) {
      const page = run(options);
      expect(page.frames).toHaveLength(0);
      expect(page.sent).toHaveLength(0);
    }
  });

  it("keeps the toolbar away from this origin and the token out of the address", () => {
    const page = run();
    expect(page.bar.attributes.sandbox).toBe("allow-scripts");
    expect(page.history.address).toBe("/orca-shell.html");
    expect(page.sent).toEqual([{ action: "shell_ready", token: "secret" }]);
    expect(page.bar.srcdoc).toBe("");
  });

  it("takes the toolbar from the host only, for an editor of this origin", () => {
    const page = run();
    page.fromHost({ type: "shell_toolbar", url: "https://elsewhere.example/", html: "<p>x</p>" });
    expect(page.bar.srcdoc).toBe("");
    page.fromHost({ type: "shell_toolbar", url: `${ORIGIN}/`, html: "<p>x</p>" });
    expect(page.bar.srcdoc).toBe("<p>x</p>");
    page.message({ source: page.bar.contentWindow, origin: "null", data: { k: "load" } });
    expect(page.app.src).toBe(`${ORIGIN}/`);
  });

  it("relays only between its own frames, signing what the toolbar sends", () => {
    const page = run();
    const stranger = { source: {}, origin: ORIGIN, data: { k: "orca", message: { action: "file" } } };
    page.message(stranger);
    expect(page.sent).toHaveLength(1);
    page.message({ source: page.bar.contentWindow, origin: "null", data: { k: "orca", message: { action: "log", token: "x" } } });
    expect(page.sent[1]).toEqual({ action: "log", token: "secret" });
    page.message({ source: page.app.contentWindow, origin: "https://elsewhere.example", data: { type: "layerling:hello" } });
    expect(page.bar.posted).toHaveLength(0);
    page.message({ source: page.app.contentWindow, origin: ORIGIN, data: { type: "layerling:hello" } });
    expect(page.bar.posted).toEqual([{ k: "from-editor", origin: ORIGIN, data: { type: "layerling:hello" } }]);
  });
});
