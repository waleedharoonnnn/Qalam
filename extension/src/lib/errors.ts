import type { ErrorCode, ErrorResponse } from "@shared/schemas";

/** Friendly copy for errors raised in the extension itself. Server errors carry their own message. */
export const MESSAGES = {
  limit: "You've used today's free lookups. Come back tomorrow or add your own free Groq key in settings.",
  ownKeyLimit: "You've reached today's lookups with your own key. Come back tomorrow.",
  ownKeyInvalid: "Your Groq key didn't work. Check it in Qalm's settings.",
  ownKeyBusy: "Groq is busy right now. Please try again in a minute.",
  busy: "Qalm is busy right now. Please try again in a minute.",
  invalid: "Qalm couldn't read that. Try selecting a single word or a shorter phrase.",
  offline: "Qalm can't reach its servers. Check your connection and try again.",
  noSelection: "Select a word or phrase first, then try again.",
  noArabic: "Qalm needs an Arabic word here.",
} as const;

const DEFAULT_MESSAGE: Record<ErrorCode, string> = {
  limit: MESSAGES.limit,
  busy: MESSAGES.busy,
  invalid: MESSAGES.invalid,
  offline: MESSAGES.offline,
};

/** An error that is safe to show: a code and a friendly message. */
export class QalmError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string = DEFAULT_MESSAGE[code],
  ) {
    super(message);
    this.name = "QalmError";
  }
}

/** Anything thrown → { code, message } for the UI. Never surfaces raw error text. */
export function toErrorResponse(e: unknown): ErrorResponse {
  if (e instanceof QalmError) return { code: e.code, message: e.message };
  return { code: "busy", message: MESSAGES.busy };
}
