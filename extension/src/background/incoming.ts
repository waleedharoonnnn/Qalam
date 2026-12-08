import { Mode } from "@shared/schemas";
import { z } from "zod";
import type { Message } from "../lib/messages";

// Messages reaching the service worker are validated like API requests: content scripts
// run inside arbitrary pages, so their payloads are treated as untrusted input.
// Limits are generous; the lookup code trims to the product limits itself.

const Text = (max: number) => z.string().max(max);
const Context = z.object({ before: Text(5000), after: Text(5000) });

const IncomingMessage = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("lookup"),
    request: z.object({
      selection: Text(10_000),
      context: Context,
      host: Text(253).optional(),
      url: Text(4096).optional(),
      mode: Mode.optional(),
    }),
  }),
  z.object({ type: z.literal("details"), word: Text(200), arabicType: z.enum(["msa", "quranic"]) }),
  z.object({
    type: z.literal("report"),
    report: z.object({ word: Text(10_000), answer: Text(10_000), note: Text(10_000) }),
  }),
]);

/** The message if it comes from this extension and has a valid shape, else null. */
export function parseIncoming(raw: unknown, sender: chrome.runtime.MessageSender): Message | null {
  if (sender.id !== chrome.runtime.id) return null;
  const parsed = IncomingMessage.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
