/*
 * The fingerprints of what a design holds in bulk - meshes, exact bodies - kept apart from the history
 * (editorHistory.ts), which needs every shape's rules: the start page stores and compares these without them.
 */

export type ResourceSignature = {
  fingerprint: string;
  estimatedBytes: number;
};

export const resourceSignatureCache = new WeakMap<object, ResourceSignature>();
// The signature of an exact body's text, kept by the text itself: a string cannot key a WeakMap. Every change of
// the design asks for the texts of all its bodies, in the same order each time, so a cache that holds fewer than a
// scene has finds none of them: each one has been pushed out by the others just before it is asked for again. It
// held 64, and from the 65th exact body on every text was hashed anew on every change. Now it holds as many as fit
// in a budget of text (what bounds the memory: the cache keeps a text alive after its body is gone), like the
// encoded texts of a stored design (lylProject.ts, #1794). The 64 last used stay whatever their length, as they
// always did: a design of a few very large bodies is over the budget with those alone.
const stringSignatureCache = new Map<string, ResourceSignature>();
const MIN_CACHED_STRING_SIGNATURES = 64;
const MAX_CACHED_STRING_SIGNATURES = 4096;
const MAX_CACHED_STRING_SIGNATURE_CHARS = 48 * 1024 * 1024;
let cachedStringSignatureChars = 0;
let stringSignatureCacheEpoch = 0;
export function stringSignatureEpoch() {
  return stringSignatureCacheEpoch;
}
const STREAMED_NUMERIC_ARRAY_LENGTH = 10_000;
const STREAMED_NUMERIC_ARRAY_MARKER = "$layerlingFloat64Array";
export const COMPACT_RESOURCE_KEYS = new Set([
  "cadDisplayEdges",
  "edgeTreatmentHistory",
  "imagePlate",
  "importedMesh",
  "sketchProfile",
]);
export const COMPACT_STRING_KEYS = new Set(["cadBrep"]);

export function signatureFromSerialized(serialized: string): ResourceSignature {
  let hashA = 2166136261;
  let hashB = 5381;
  for (let index = 0; index < serialized.length; index += 1) {
    const code = serialized.charCodeAt(index);
    hashA = Math.imul(hashA ^ code, 16777619);
    hashB = Math.imul(hashB, 33) ^ code;
  }
  return {
    fingerprint: `${serialized.length}:${hashA >>> 0}:${hashB >>> 0}`,
    estimatedBytes: serialized.length * 2,
  };
}

type StreamingHashState = {
  hashA: number;
  hashB: number;
  units: number;
  estimatedBytes: number;
};

function streamingHashState(): StreamingHashState {
  return { hashA: 2166136261, hashB: 5381, units: 0, estimatedBytes: 0 };
}

function appendHashUnit(state: StreamingHashState, unit: number) {
  state.hashA = Math.imul(state.hashA ^ unit, 16777619);
  state.hashB = Math.imul(state.hashB, 33) ^ unit;
  state.units += 1;
}

function appendHashText(state: StreamingHashState, value: string) {
  for (let index = 0; index < value.length; index += 1) {
    appendHashUnit(state, value.charCodeAt(index));
  }
  state.estimatedBytes += value.length * 2;
}

function appendHashNumber(state: StreamingHashState, value: number, view: DataView) {
  view.setFloat64(0, value, true);
  appendHashUnit(state, view.getUint32(0, true));
  appendHashUnit(state, view.getUint32(4, true));
  state.estimatedBytes += 8;
}

function signatureFromStreamingState(state: StreamingHashState, prefix: string): ResourceSignature {
  return {
    fingerprint: `${prefix}:${state.units}:${state.hashA >>> 0}:${state.hashB >>> 0}`,
    estimatedBytes: state.estimatedBytes,
  };
}

function largeNumericArraySignature(value: unknown) {
  if (!Array.isArray(value) || value.length <= STREAMED_NUMERIC_ARRAY_LENGTH) return null;
  const state = streamingHashState();
  const view = new DataView(new ArrayBuffer(8));
  appendHashText(state, `float64-array:${value.length}:`);
  for (let index = 0; index < value.length; index += 1) {
    const number = value[index];
    if (typeof number !== "number") return null;
    appendHashNumber(state, number, view);
  }
  return signatureFromStreamingState(state, "float64-v1");
}

function signatureFromStreamedValue(resource: object) {
  const state = streamingHashState();
  const view = new DataView(new ArrayBuffer(8));
  const active = new WeakSet<object>();

  const appendValue = (value: unknown, arrayValue = false): void => {
    if (value === null || (arrayValue && (value === undefined || typeof value === "function" || typeof value === "symbol"))) {
      appendHashText(state, "null;");
      return;
    }
    if (typeof value === "string") {
      appendHashText(state, `string:${value.length}:`);
      appendHashText(state, value);
      return;
    }
    if (typeof value === "number") {
      appendHashText(state, "number:");
      appendHashNumber(state, value, view);
      return;
    }
    if (typeof value === "boolean") {
      appendHashText(state, value ? "true;" : "false;");
      return;
    }
    if (typeof value === "bigint") {
      throw new TypeError("Cannot serialize a BigInt resource");
    }
    if (value === undefined || typeof value === "function" || typeof value === "symbol") {
      appendHashText(state, "undefined;");
      return;
    }

    if (active.has(value)) throw new TypeError("Cannot fingerprint a circular resource");
    active.add(value);
    if (Array.isArray(value)) {
      appendHashText(state, `array:${value.length}:`);
      for (let index = 0; index < value.length; index += 1) appendValue(value[index], true);
    } else {
      const record = value as Record<string, unknown>;
      const keys = Object.keys(record).filter((key) => {
        const item = record[key];
        return item !== undefined && typeof item !== "function" && typeof item !== "symbol";
      });
      appendHashText(state, `object:${keys.length}:`);
      for (const key of keys) {
        appendHashText(state, `key:${key.length}:`);
        appendHashText(state, key);
        appendValue(record[key]);
      }
    }
    active.delete(value);
  };

  appendValue(resource);
  return signatureFromStreamingState(state, "stream-v1");
}

function signatureWithStreamedNumericArrays(resource: object) {
  let streamedBytes = 0;
  const serialized = JSON.stringify(resource, (_key, value: unknown) => {
    const signature = largeNumericArraySignature(value);
    if (!signature) return value;
    streamedBytes += signature.estimatedBytes;
    return { [STREAMED_NUMERIC_ARRAY_MARKER]: signature.fingerprint };
  });
  const signature = signatureFromSerialized(serialized);
  return { ...signature, estimatedBytes: signature.estimatedBytes + streamedBytes };
}

export function objectResourceSignature(resource: object) {
  const cached = resourceSignatureCache.get(resource);
  if (cached) return cached;
  let signature: ResourceSignature;
  try {
    signature = signatureWithStreamedNumericArrays(resource);
  } catch (error) {
    if (!(error instanceof RangeError) || !/string length/i.test(error.message)) throw error;
    signature = signatureFromStreamedValue(resource);
  }
  resourceSignatureCache.set(resource, signature);
  return signature;
}

export function immutableResourceFingerprint(resource: object) {
  return objectResourceSignature(resource).fingerprint;
}

export function stringResourceSignature(resource: string) {
  const cached = stringSignatureCache.get(resource);
  if (cached) {
    stringSignatureCache.delete(resource);
    stringSignatureCache.set(resource, cached);
    return cached;
  }
  const signature = signatureFromSerialized(resource);
  stringSignatureCache.set(resource, signature);
  cachedStringSignatureChars += resource.length;
  while (
    stringSignatureCache.size > MIN_CACHED_STRING_SIGNATURES
    && (stringSignatureCache.size > MAX_CACHED_STRING_SIGNATURES || cachedStringSignatureChars > MAX_CACHED_STRING_SIGNATURE_CHARS)
  ) {
    const oldest = stringSignatureCache.keys().next().value;
    if (oldest === undefined) break;
    stringSignatureCache.delete(oldest);
    cachedStringSignatureChars -= oldest.length;
  }
  return signature;
}

/**
 * Lets go of the signatures kept for the texts of exact bodies, and with them of the texts themselves. They belong
 * to the design that was open; another one would only push them out piece by piece.
 */
export function forgetStringSignatures() {
  stringSignatureCache.clear();
  cachedStringSignatureChars = 0;
  stringSignatureCacheEpoch += 1;
}
