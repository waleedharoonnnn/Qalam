"use server";

import { cookies, headers } from "next/headers";
import { refresh } from "next/cache";
import { checkPassword, createSession, SESSION_COOKIE, SESSION_TTL_S } from "@/lib/adminSession";
import { clientIp } from "@/lib/http";
import { checkAdminLoginLimit } from "@/lib/ratelimit";
import { deleteReport } from "@/lib/reports";
import { isAdmin } from "./auth";

export type LoginState = { error?: string };

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  if (!(await checkAdminLoginLimit(clientIp(await headers())))) {
    return { error: "Too many attempts. Try again in 15 minutes." };
  }
  const password = form.get("password");
  if (typeof password !== "string" || !checkPassword(password)) return { error: "Wrong password." };

  (await cookies()).set(SESSION_COOKIE, createSession(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/admin",
    maxAge: SESSION_TTL_S,
  });
  refresh();
  return {};
}

export async function logout(): Promise<void> {
  (await cookies()).delete({ name: SESSION_COOKIE, path: "/admin" });
  refresh();
}

/** Server actions are public endpoints: re-check the session on every call. */
export async function markFixed(form: FormData): Promise<void> {
  if (!(await isAdmin())) return;
  const id = form.get("id");
  if (typeof id === "string") await deleteReport(id);
  refresh();
}
