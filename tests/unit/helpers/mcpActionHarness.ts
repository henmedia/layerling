import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import * as protocol from "@/lib/layerlingMcpProtocol";
import * as parts from "@/lib/mcpActiveParts";
import * as limits from "@/lib/mcpLimits";

const source = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

/** The editor's own code for one command of the AI bridge, from its `if` to the next one. */
function actionCode(action: string) {
  const from = source.indexOf(`\n      if (command.action === "${action}"`);
  if (from < 0) throw new Error(`No command ${action}`);
  const to = source.indexOf("\n      }\n", from);
  return source.slice(from, to + 9);
}

const functionCode = (name: string) => {
  const from = source.indexOf(`\nfunction ${name}(`);
  if (from < 0) throw new Error(`No function ${name}`);
  return source.slice(from, source.indexOf("\n}\n", from) + 3);
};

/**
 * Runs the command with `scope` for what it takes from round about. The bridge's own checks are the real ones; anything
 * else that is not given is an error when it is called, so a test cannot pass over a name it forgot.
 */
export async function runMcpAction(action: string, params: Record<string, unknown>, scope: Record<string, unknown>, functions: readonly string[] = []): Promise<Record<string, unknown>> {
  const code = `return (async () => { const command = { action: ${JSON.stringify(action)} }; ${["mcpNumber", "mcpString", "mcpOptionalNumber", "mcpCheckRange", "mcpStringArray", ...functions].map(functionCode).join("")}${actionCode(action)} })();`;
  const js = ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
  const given: Record<string, unknown> = {
    ...protocol, ...limits, ...parts, MCP_MAX_POSITION: 1e6, MCP_MAX_DIMENSION: 1e6, MIN_SHAPE_DIMENSION: 0.1,
    t: (key: string) => key, tPlural: (_count: number, one: string) => one, setNotice: () => undefined, madeToKeep: (make: () => unknown) => make(),
    params: protocol.mcpShapeParams(action, params), ...scope,
  };
  const names = new Proxy(given, {
    has: (_target, key) => typeof key === "string" && !(key in globalThis),
    get: (target, key) => {
      if (key === Symbol.unscopables) return undefined;
      if (key in target) return target[key as string];
      throw new Error(`The test gives no ${String(key)}`);
    },
  });
  return new Function("scope", `with (scope) { ${js} }`)(names) as Promise<Record<string, unknown>>;
}
