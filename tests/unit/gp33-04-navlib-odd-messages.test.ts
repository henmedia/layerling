// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { NavlibSession, type NavlibModel } from "@/lib/navlib";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A session past its handshake, with everything it sends and every command it passes on. */
async function connected(model: NavlibModel | null = { read: () => 1, write: () => true }) {
  const sent: unknown[][] = [];
  const commands: string[] = [];
  let ready = 0;
  const session = new NavlibSession("Layerling", "http://localhost:3000/", {
    send: (message) => { sent.push(message); },
    model: () => model,
    ready: () => { ready += 1; },
    command: (id) => { commands.push(id); },
    failed: () => undefined,
  });
  session.handle('[0,"s",1,"Nl-Proxy v1.5.0.21893"]');
  session.handle(`[3,"${String(sent.find((message) => message[0] === 2)![1])}",{"connexion":"mouse-1"}]`);
  await flush();
  session.handle(`[3,"${String(sent.filter((message) => message[0] === 2)[1][1])}",{"instance":7}]`);
  await flush();
  return { session, sent, commands, ready: () => ready };
}

const nested = (depth: number) => "[".repeat(depth) + "]".repeat(depth);

describe("messages 3DxWare's server never sends (gp33-04)", () => {
  it("drops one whose id, procedure or property is no text or number, and goes on", async () => {
    const { session, sent, commands } = await connected();
    sent.length = 0;
    const odd = '{"toString":1,"valueOf":1}';
    for (const text of [
      `[8,"topic",[2,"a",${odd},"","motion",true]]`,
      `[8,"topic",[2,"b","self:update","",${odd},true]]`,
      `[8,"topic",[2,"c","self:read","",${nested(50_000)}]]`,
      `[3,${odd},1]`,
      `[4,${nested(50_000)},"error","why"]`,
      `[8,"topic",[2]]`,
      `[8,"topic",[2,null,"self:read","","view.fov"]]`,
      `[8,"topic",[2,true,"self:read","","view.fov"]]`,
      "null",
      "{}",
      "[",
    ]) {
      expect(() => session.handle(text)).not.toThrow();
    }
    expect(sent.filter((message) => typeof message[1] !== "string")).toEqual([]);
    session.handle('[8,"topic",[2,"d","self:read","","view.fov"]]');
    expect(sent.at(-1)).toEqual([3, "d", 1]);
    expect(commands).toEqual([]);
  });

  it("starts once, however often the server says welcome", async () => {
    const { session, sent, ready } = await connected();
    const before = sent.length;
    session.handle('[0,"s",1,"Nl-Proxy v1.5.0.21893"]');
    await flush();
    expect(sent).toHaveLength(before);
    expect(ready()).toBe(1);
  });
});
