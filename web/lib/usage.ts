import { AsyncLocalStorage } from "node:async_hooks";

// Counts model calls and tokens spent inside one unit of work (a request, or one
// prefill word) without threading a counter through every function.

export type Usage = { calls: number; tokens: number };

const current = new AsyncLocalStorage<Usage>();

export async function withUsage<T>(fn: () => Promise<T>): Promise<{ value: T; usage: Usage }> {
  const usage: Usage = { calls: 0, tokens: 0 };
  const value = await current.run(usage, fn);
  return { value, usage };
}

/** Called after every model response, valid or not: the tokens were spent either way. */
export function recordModelCall(tokens: number): void {
  const usage = current.getStore();
  if (!usage) return;
  usage.calls++;
  usage.tokens += tokens;
}
