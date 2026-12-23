import type { CrisisResource } from "../../api/crisis";

type Line = Pick<WebSocket, "onmessage" | "onclose" | "onerror">;

/** How long the app listens after a hang up. The server closes the line well before this. */
export const LAST_WORDS_MS = 1000;

/**
 * Someone can say "I want to die" and hang up at once. The server answers with
 * the helpline and closes the line, so the app listens until then. Everything
 * else that still comes in is ignored: the call is over.
 */
export function helplineAfterHangUp(line: Line, waitMs = LAST_WORDS_MS): Promise<CrisisResource | null> {
  return new Promise((resolve) => {
    const done = (resource: CrisisResource | null) => {
      clearTimeout(limit);
      line.onmessage = null;
      line.onclose = null;
      line.onerror = null;
      resolve(resource);
    };
    const limit = setTimeout(() => done(null), waitMs);
    line.onclose = () => done(null);
    line.onerror = () => done(null);
    line.onmessage = (event: { data?: unknown }) => {
      if (typeof event.data !== "string") return;
      try {
        const message = JSON.parse(event.data);
        if (message?.type === "crisis_resources" && message.resource) done(message.resource);
      } catch {
        // Not for us.
      }
    };
  });
}
