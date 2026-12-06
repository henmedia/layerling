/// <reference lib="webworker" />

import { buildMessage } from "@/lib/buildStamp";
import { designContentOf } from "@/lib/fileBackupRules";

self.postMessage(buildMessage());

self.onmessage = (event: MessageEvent<{ bytes: Uint8Array }>) => {
  try {
    const content = designContentOf(event.data.bytes);
    // The content may be the bytes sent in themselves (no ZIP): either way it goes back without a copy.
    self.postMessage({ content }, [content.buffer]);
  } catch {
    self.postMessage({ content: null });
  }
};
