import { isProgramLoadErrorMessage } from "@/lib/programLoadError";

/**
 * WebAssembly out of memory or trapped ("memory access out of bounds", "unreachable", an abort): after such an
 * error the CAD kernel's memory is not to be trusted, so it must reach the worker (which starts a fresh kernel)
 * instead of being read as "not valid", "no face" or "try the other way". Only imports programLoadError.ts (which
 * itself has no imports), so every kernel module can still use it without a cycle.
 */
/**
 * occt-wasm rethrows everything as an OcctError ("fuse: unreachable"), so the name of the original RuntimeError is
 * gone by the time a kernel call fails and only the text is left to go by. These are the texts of the traps the
 * browsers raise: "memory access out of bounds" and "unreachable" (Chrome, Safari), "index out of bounds" and
 * "unreachable executed" (Firefox), a bad function table entry, a C++ allocation that failed, a stack that ran out.
 * A C++ exception that only reached us unnamed ("WebAssembly.Exception") is not one of them: the kernel is intact.
 */
const WASM_FAULT_TEXT =
  /memory access out of bounds|out of bounds memory access|index out of bounds|table index is out of bounds|\bunreachable\b|null function or function signature mismatch|\bbad_alloc\b|out of memory|cannot enlarge memory|maximum call stack size exceeded|too much recursion|\babort(?:ed)?\b/i;

export function isWasmMemoryFaultMessage(message: string, errorName = "") {
  // Emscripten also throws WebAssembly.RuntimeError("Aborted(CompileError: ...)") when fetching/compiling .wasm fails;
  // that is a load failure, not a broken kernel heap.
  if (isProgramLoadErrorMessage(message)) return false;
  return (
    WASM_FAULT_TEXT.test(message) ||
    /^(?:WebAssembly\.)?RuntimeError$/i.test(errorName)
  );
}

/** How far back the causes are followed: brepjs's own words, the OcctError, the trap itself. A chain may close on itself. */
const MAX_CAUSES = 5;

/**
 * The memory fault in a caught value of any kind, or null: the error itself or one of its causes. brepjs catches what the
 * kernel throws in importSTEP, exportSTEP and clone and gives back a plain object with words of its own, "Failed to load
 * STEP file", and the kernel's error as its `cause`. Always an Error, so it can be thrown on.
 */
export function kernelFaultError(error: unknown): Error | null {
  let told: string | null = null;
  let link = error;
  for (let depth = 0; depth < MAX_CAUSES && link !== undefined && link !== null; depth += 1) {
    const { message, name, cause } = link as { message?: unknown; name?: unknown; cause?: unknown };
    const text = typeof message === "string" ? message : String(link);
    if (isWasmMemoryFaultMessage(text, typeof name === "string" ? name : "")) {
      if (link instanceof Error) return link;
      told ??= text;
    }
    link = cause;
  }
  return told === null ? null : new Error(told);
}

/** Whether there is one, for a caught value of any kind, as a `catch (error)` gets it. */
export function isKernelMemoryFault(error: unknown) {
  return kernelFaultError(error) !== null;
}
