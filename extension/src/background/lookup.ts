import type { ErrorResponse } from "@shared/schemas";
import { toErrorResponse } from "../lib/errors";
import { LOOKUP_KEY, type LookupRequest, type LookupState } from "../lib/messages";
import { recordSuccess } from "../lib/stats";
import { explain } from "./explain";

let currentId = "";

const setState = (state: LookupState) => chrome.storage.session.set({ [LOOKUP_KEY]: state });

/**
 * Runs a lookup and publishes each step to chrome.storage.session, where the side
 * panel picks it up (even if it is still loading). A newer lookup wins.
 */
export async function runLookup(request: LookupRequest): Promise<void> {
  const id = crypto.randomUUID();
  currentId = id;
  try {
    await setState({ status: "loading", id, request });
    const result = await explain(request);
    if (currentId === id) await setState({ status: "done", id, request, result });
  } catch (e) {
    if (currentId === id) await setState({ status: "error", id, request, error: toErrorResponse(e) });
    return;
  }
  // Only feeds the rating prompt: a failure here must not turn a good result into an error.
  await recordSuccess().catch(() => {});
}

/** Shows a friendly message in the panel without calling anything. */
export function showError(error: ErrorResponse): Promise<void> {
  currentId = crypto.randomUUID();
  return setState({ status: "error", id: currentId, request: { selection: "", context: { before: "", after: "" } }, error });
}
