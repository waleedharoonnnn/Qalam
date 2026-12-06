import { Redis } from "@upstash/redis";
import { z } from "zod";

const RedisEnv = z.object({
  UPSTASH_REDIS_REST_URL: z.url(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1),
});

let client: Redis | undefined;

/** Lazily created so builds and tests don't need Redis env vars. */
export function getRedis(): Redis {
  if (!client) {
    const env = RedisEnv.parse(process.env);
    client = new Redis({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN });
  }
  return client;
}
