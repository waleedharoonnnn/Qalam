import type { Details, ErrorResponse, ExplainResponse, ResolvedType } from "@shared/schemas";
import { MESSAGES } from "./errors";
import type { Context, Mode } from "./text";

/** What the user asked to look up, from any entry point. */
export type LookupRequest = {
  selection: string;
  context: Context;
  /** Page host, for Quran-site detection. Never sent to the server. */
  host?: string;
  /** Page URL, kept only in saved words. Never sent to the server. */
  url?: string;
  /** Forces a mode, e.g. "word" when a word inside a sentence result is clicked. */
  mode?: Mode;
};

export type LookupResult = {
  response: ExplainResponse;
  /** The text actually explained (whitespace collapsed, trimmed, punctuation stripped for words). */
  selection: string;
  type: ResolvedType;
  /** The extension cut the selection to 30 words / 200 characters. */
  trimmed: boolean;
};

/** Current side-panel result, kept in chrome.storage.session under LOOKUP_KEY. */
export type LookupState =
  | { status: "loading"; id: string; request: LookupRequest }
  | { status: "done"; id: string; request: LookupRequest; result: LookupResult }
  | { status: "error"; id: string; request: LookupRequest; error: ErrorResponse };

export const LOOKUP_KEY = "lookup";

export type SelectionInfo = { selection: string; context: Context; host: string; url: string };

export type ReportInput = { word: string; answer: string; note: string };

export type Message =
  | { type: "lookup"; request: LookupRequest }
  | { type: "details"; word: string; arabicType: ResolvedType }
  | { type: "report"; report: ReportInput }
  | { type: "getSelection" }
  | { type: "getHost" };

/** Response envelope for request/response messages. */
export type Reply<T> = { ok: true; data: T } | { ok: false; error: ErrorResponse };

export type Replies = { details: Details; report: null };

/** Sends a request/response message to the service worker. */
export async function ask<K extends keyof Replies>(
  message: Extract<Message, { type: K }>,
): Promise<Reply<Replies[K]>> {
  try {
    const reply = (await chrome.runtime.sendMessage(message)) as Reply<Replies[K]> | undefined;
    if (reply) return reply;
  } catch {
    // Service worker unreachable: fall through to a friendly error.
  }
  return { ok: false, error: { code: "busy", message: MESSAGES.busy } };
}

/** Starts a lookup; resolves once delivered. Never rejects (e.g. "extension context invalidated" after an update). */
export async function requestLookup(request: LookupRequest): Promise<void> {
  try {
    await chrome.runtime.sendMessage({ type: "lookup", request } satisfies Message);
  } catch {
    // No reply is sent for lookups, or the extension was reloaded under an old content script.
  }
}
