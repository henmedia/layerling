/**
 * One place that decides whether an error means a part of layerling (a WebAssembly engine,
 * a Braille translation table, or a lazily loaded code chunk/module) could not be loaded —
 * as opposed to an error about a body (not manifold, too large, out of memory) or an ordinary
 * server request (bare "Failed to fetch"). No imports, so kernelFault.ts, newVersionWatch.ts,
 * userErrors.ts, workers and tools can all share it without a cycle.
 */

const ENGINE_LOAD_ERROR =
  /both async and sync fetching of the wasm failed|WebAssembly\.(?:instantiate|compile)(?:Streaming)?\b.*(?:\b(?:magic word|magic number|wasm decoding failed|compiling function|extends past end|doesn't parse|invalid|expected|MIME|response|fetch|network|HTTP|status|CompileError|LinkError)\b)|WebAssembly\.(?:Module|Instance)\(\):.*(?:\b(?:magic word|magic number|wasm decoding failed|compiling function|extends past end|doesn't parse|invalid|expected|import|link)\b)|Failed to execute '(?:compile|instantiate)(?:Streaming)?' on 'WebAssembly':.*(?:\b(?:HTTP|status|MIME|response|fetch|network)\b)|WebAssembly(?::\s*Response|\s+response) has unsupported MIME type|(?:^|:\s*)Response has unsupported MIME type\b|WebAssembly\.Module doesn't parse|\bwasm validation error\b|Aborted\((?:CompileError|LinkError|NetworkError\b|both async and sync fetching of the wasm failed|TypeError:\s*(?:Failed to fetch|Load failed|NetworkError|Response has unsupported MIME type)|Error:\s*[45]\d\d\b|wasm\s+(?:streaming compile|validation|decoding)\b|\[Exception\.\.\.\s*"Failure"[^\n)]*NS_ERROR_FAILURE)|(?:CompileError|LinkError):\s*(?:WebAssembly\.|import object field\b)|Could not load liblouis table\b/i;

const PROGRAM_CHUNK_ERROR =
  /ChunkLoadError|Loading chunk|Loading CSS chunk|Failed to fetch dynamically imported module|Failed to load chunk|error loading dynamically imported module|Importing a module script failed|Failed to load module script|Failed to execute 'importScripts' on 'WorkerGlobalScope'|Failed to load worker script|Loading module from .* was blocked because of a disallowed MIME type|is not a valid JavaScript MIME type/i;

/** True when `message` comes from a program file or WebAssembly engine that could not be loaded. */
export function isProgramLoadErrorMessage(message: string): boolean {
  return ENGINE_LOAD_ERROR.test(message) || PROGRAM_CHUNK_ERROR.test(message);
}

/** True when `error` (or one of its `cause` links, up to 5 deep) is a program/engine load failure. */
export function isProgramLoadError(error: unknown): boolean {
  let link = error;
  for (let depth = 0; depth < 5 && link !== undefined && link !== null; depth += 1) {
    const { message, name, cause } = link as { message?: unknown; name?: unknown; cause?: unknown };
    const text = typeof message === "string"
      ? (typeof name === "string" && name && !message.includes(name) ? `${name}: ${message}` : message)
      : String(link);
    if (isProgramLoadErrorMessage(text)) return true;
    link = cause;
  }
  return false;
}
