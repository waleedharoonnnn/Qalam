import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySession } from "@/lib/adminSession";

/** True when the request carries a valid admin session cookie. */
export async function isAdmin(): Promise<boolean> {
  return verifySession((await cookies()).get(SESSION_COOKIE)?.value);
}
