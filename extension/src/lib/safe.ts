/**
 * Runs a promise for its side effects. A failure is logged by name only (never
 * message or data, which could echo user text) and never left as an unhandled rejection.
 */
export function fireAndForget(work: Promise<unknown>): void {
  work.catch((e: unknown) => console.warn(`[qalam] ${e instanceof Error ? e.name : "error"}`));
}
