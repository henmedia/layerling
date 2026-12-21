import { describe, expect, it } from "vitest";
import { createEmbedHostLink, parseOpenPath, type EmbedHostWindow } from "@/lib/embedHost";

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
  const deliver = (data: unknown, { source = parent as unknown, origin = "https://host.example" } = {}) => {
    for (const listener of listeners) listener({ data, source, origin } as MessageEvent);
  };
  return { self, parent, posted, deliver };
}

describe("audit gp23-08: embedHost origin and path hardening", () => {
  it("rejects whitespace-padded dot segments in open paths while keeping valid paths", () => {
    for (const bad of [" .. /Rocket.lyl", " . /Rocket.lyl", "Homework/ .. /Rocket.lyl", "Homework/ . /Rocket.lyl"]) {
      expect(parseOpenPath(bad), bad).toBeNull();
    }
    expect(parseOpenPath("Homework/Rocket.lyl")).toEqual({ path: "Homework/Rocket.lyl", folder: "Homework", fileName: "Rocket.lyl" });
    expect(parseOpenPath(".users/anna/Rocket.LYL")).toEqual({ path: ".users/anna/Rocket.LYL", folder: ".users/anna", fileName: "Rocket.LYL" });
  });

  it("never posts an exported file to '*' if dispose() or host change happens while reading the blob", async () => {
    const frame = framedEditor();
    const link = createEmbedHostLink(frame.self, () => undefined)!;
    frame.deliver({ type: "layerling:host", version: 1, name: "Host" }, { origin: "https://host.example" });

    let resolveBuffer!: (buf: ArrayBuffer) => void;
    const pendingBlob = {
      type: "model/stl",
      arrayBuffer: () => new Promise<ArrayBuffer>((resolve) => { resolveBuffer = resolve; }),
    } as unknown as Blob;

    const sending = link.send("part.stl", pendingBlob);
    link.dispose();
    resolveBuffer(new Uint8Array([1, 2, 3]).buffer);

    await expect(sending).rejects.toThrow("No app to send to");
    expect(frame.posted.filter((entry) => entry.message.type === "layerling:file")).toHaveLength(0);
    expect(frame.posted.some((entry) => entry.message.type === "layerling:file" && entry.origin === "*")).toBe(false);
  });

  it("still sends exports to the introduced origin when active", async () => {
    const frame = framedEditor();
    const link = createEmbedHostLink(frame.self, () => undefined)!;
    frame.deliver({ type: "layerling:host", version: 1, name: "Host" }, { origin: "https://host.example" });
    await link.send("part.stl", new Blob(["solid"]));
    const filePost = frame.posted.at(-1)!;
    expect(filePost.message.type).toBe("layerling:file");
    expect(filePost.origin).toBe("https://host.example");
  });
});
