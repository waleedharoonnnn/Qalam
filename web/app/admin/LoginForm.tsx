"use client";

import { useActionState } from "react";
import { login, type LoginState } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="mx-auto mt-24 grid max-w-xs gap-3">
      <h1 className="text-xl font-semibold">Qalam admin</h1>
      <input
        type="password"
        name="password"
        required
        autoFocus
        autoComplete="current-password"
        aria-label="Password"
        placeholder="Password"
        className="rounded-lg border border-gray-300 px-3 py-2"
      />
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
      <button disabled={pending} className="rounded-lg bg-accent py-2 font-semibold text-white disabled:opacity-60">
        Sign in
      </button>
    </form>
  );
}
