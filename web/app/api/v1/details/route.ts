import { details } from "@/lib/details";
import { api, preflight } from "@/lib/http";
import { DetailsRequest } from "@/lib/schemas";
import { recordRequest } from "@/lib/stats";
import { withUsage } from "@/lib/usage";

// Not counted as a lookup: details are the lazy-loaded part of an explain lookup.
export const POST = api(DetailsRequest, async (body) => {
  const { value, usage } = await withUsage(() => details(body));
  await recordRequest("details", body.lang, usage.calls === 0);
  return value;
});

export const OPTIONS = preflight;
