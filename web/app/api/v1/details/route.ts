import { details } from "@/lib/details";
import { api, preflight } from "@/lib/http";
import { DetailsRequest } from "@/lib/schemas";

// Not counted as a lookup: details are the lazy-loaded part of an explain lookup.
export const POST = api(DetailsRequest, (body) => details(body));

export const OPTIONS = preflight;
