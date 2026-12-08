import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL, PRIVACY_UPDATED } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy — Qalam",
  description: "What Qalam sends, what it stores, and what it never does.",
};

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="mb-3 text-xl font-semibold">{title}</h2>
      <div className="grid gap-3 text-gray-700">{children}</div>
    </section>
  );
}

export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <Link href="/" className="text-accent hover:underline">
        ← Qalam
      </Link>
      <h1 className="mt-6 text-3xl font-bold">Privacy</h1>
      <p className="mt-2 text-gray-500">Last updated: {PRIVACY_UPDATED}</p>
      <p className="mt-6 text-lg text-gray-700">
        Short version: Qalam sends only the text you ask about, never knows who you are, and keeps your saved words in
        your own browser.
      </p>

      <Part title="What is sent when you look something up">
        <ul className="list-disc space-y-1 pl-5">
          <li>The text you selected or typed (up to 200 characters).</li>
          <li>Up to 15 words before and after it, so Qalam can pick the right meaning.</li>
          <li>Your settings: level, explanation language and Arabic type.</li>
          <li>
            A random install ID, created when you install Qalam (or first use this website). It is not linked to your
            name, email or Google account.
          </li>
        </ul>
        <p>Nothing else: no page addresses, no browsing history, no account.</p>
      </Part>

      <Part title="Where it goes">
        <p>
          Qalam&apos;s server forwards the text to one of the AI providers it uses to write explanations (for example
          Groq). They receive the text and context only, not your install ID.
        </p>
        <p>
          <strong>Own-key mode:</strong> if you add your own Groq key in settings, lookups go directly from your
          browser to Groq and never pass through Qalam&apos;s server. Your key stays in your browser.
        </p>
      </Part>

      <Part title="What is stored">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Explanations are cached by word, not by user</strong>, so the next person who looks up the same
            word gets a faster answer. The cache never records who asked.
          </li>
          <li>
            <strong>Daily limits:</strong> your install ID and IP address are kept in a counter for up to two days to
            enforce the free daily limit, then deleted automatically.
          </li>
          <li>
            <strong>Usage counts:</strong> anonymous daily totals, such as the number of lookups and which explanation
            languages were used. No IDs and no text.
          </li>
          <li>
            <strong>“Wrong?” reports</strong> store only the word, the answer you saw and your note. No ID, no IP, no
            time stamp.
          </li>
        </ul>
      </Part>

      <Part title="What stays on your device">
        <p>
          Your saved words, review schedule and recent results are stored in your browser by the extension. They are
          never uploaded to Qalam. Removing the extension deletes them.
        </p>
        <p>
          Your settings (level, language, Arabic type, sites where Qalam is off) use Chrome&apos;s built-in sync, so
          they follow you to your other Chrome browsers if you have Chrome sync turned on. Qalam&apos;s server never sees them.
        </p>
      </Part>

      <Part title="What Qalam never does">
        <p>No ads, no tracking, no selling or sharing of data, no accounts.</p>
      </Part>

      <Part title="Contact">
        <p>
          Questions or requests:{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-accent underline">
            {CONTACT_EMAIL}
          </a>
        </p>
      </Part>
    </main>
  );
}
