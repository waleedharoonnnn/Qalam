"use client";

import { useState } from "react";
import { messageOf, reportApi } from "./api";

type State = "closed" | "open" | "sending" | "sent";

/** "👎 Wrong?" → a small note field that posts word, answer and note to /report. */
export function Report({ word, answer }: { word: string; answer: string }) {
  const [state, setState] = useState<State>("closed");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  if (state === "sent") return <p className="text-sm text-gray-500">Thanks! We&apos;ll take a look.</p>;
  if (state === "closed") {
    return (
      <button type="button" onClick={() => setState("open")} className="text-sm text-accent hover:underline">
        👎 Wrong?
      </button>
    );
  }

  const send = async () => {
    setState("sending");
    setError("");
    try {
      await reportApi({ word, answer: answer.slice(0, 2000), note: note.trim() });
      setState("sent");
    } catch (e) {
      setError(messageOf(e));
      setState("open");
    }
  };

  return (
    <div className="grid gap-2 rounded-lg border border-gray-200 p-3">
      <strong className="text-sm">Report a wrong answer</strong>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={500}
        placeholder="What's wrong? (optional)"
        aria-label="Note"
        className="min-h-16 rounded-md border border-gray-300 p-2 text-sm"
        autoFocus
      />
      {error && <p role="status" className="text-sm text-red-700">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => setState("closed")} className="rounded-md px-3 py-1 text-sm">
          Cancel
        </button>
        <button
          type="button"
          onClick={() => void send()}
          disabled={state === "sending"}
          className="rounded-md bg-accent px-3 py-1 text-sm text-white disabled:opacity-60"
        >
          Send
        </button>
      </div>
    </div>
  );
}
