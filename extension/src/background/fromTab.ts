import { MESSAGES } from "../lib/errors";
import type { LookupRequest, Message, SelectionInfo } from "../lib/messages";
import { runLookup, showError } from "./lookup";

/** Asks the tab's frames for the current selection; the frame holding one answers. */
async function selectionIn(tabId: number, frameId?: number): Promise<SelectionInfo | undefined> {
  const message: Message = { type: "getSelection" };
  try {
    const info = frameId === undefined ? chrome.tabs.sendMessage(tabId, message) : chrome.tabs.sendMessage(tabId, message, { frameId });
    return (await info) as SelectionInfo | undefined;
  } catch {
    return undefined; // no content script (e.g. chrome:// pages) or no frame had a selection
  }
}

/**
 * Alt+Q and the context menu: look up the selection in any language. The content
 * script supplies context; the menu's selectionText is the fallback where it can't run.
 */
export async function lookupFromTab(tab: chrome.tabs.Tab, fallbackText?: string, frameId?: number): Promise<void> {
  const info = tab.id === undefined ? undefined : await selectionIn(tab.id, frameId);
  const request: LookupRequest | undefined = info?.selection
    ? info
    : fallbackText?.trim()
      ? { selection: fallbackText, context: { before: "", after: "" } }
      : undefined;
  if (request) await runLookup(request);
  else await showError({ code: "invalid", message: MESSAGES.noSelection });
}
