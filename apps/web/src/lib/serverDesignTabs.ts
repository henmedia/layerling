import { THIS_TAB } from "@/lib/serverDesignParts";

/*
 * Two tabs of one browser share its copy of a server design. A change that never reached the server may be one another tab
 * is about to send: sent from here as well, one of the two would find the file changed. So a tab asks first.
 */
const CHANNEL = "layerling-server-designs";
/** A tab busy with a large design answers late. Asked only where something here is unsent and another tab wrote it. */
const ANSWER_WAIT_MS = 700;

type Message = { kind: "ask" | "open"; projectId: string; tab: string };
const isMessage = (value: unknown): value is Message => {
  const message = value as Partial<Message> | null;
  return typeof message?.projectId === "string" && typeof message.tab === "string" && (message.kind === "ask" || message.kind === "open");
};
const openChannel = () => {
  try {
    return typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(CHANNEL);
  } catch {
    return null;
  }
};

/** Whether this browser lets the tabs talk to each other: some have the channel and refuse to open it. */
export function canAskOtherTabs() {
  const channel = openChannel();
  channel?.close();
  return channel !== null;
}

/** Answers the other tabs for the designs an editor of this one has. Gives back how to stop. */
export function answerForOpenDesigns(isOpen: (projectId: string) => boolean) {
  const channel = openChannel();
  if (!channel) return () => undefined;
  channel.onmessage = ({ data }: MessageEvent<unknown>) => {
    if (isMessage(data) && data.kind === "ask" && data.tab !== THIS_TAB && isOpen(data.projectId)) channel.postMessage({ kind: "open", projectId: data.projectId, tab: THIS_TAB } satisfies Message);
  };
  return () => channel.close();
}

/** Whether another tab has the design in an editor; also where nobody can be asked. */
export function openInAnotherTab(projectId: string, asker = THIS_TAB): Promise<boolean> {
  const channel = openChannel();
  if (!channel) return Promise.resolve(true);
  return new Promise((resolve) => {
    const end = (open: boolean) => {
      clearTimeout(timer);
      channel.close();
      resolve(open);
    };
    const timer = setTimeout(() => end(false), ANSWER_WAIT_MS);
    channel.onmessage = ({ data }: MessageEvent<unknown>) => {
      if (isMessage(data) && data.kind === "open" && data.projectId === projectId) end(true);
    };
    channel.postMessage({ kind: "ask", projectId, tab: asker } satisfies Message);
  });
}
