import Link from "next/link";

const ITEMS: { q: string; a: React.ReactNode }[] = [
  {
    q: "Is Qalam really free?",
    a: "Yes. Everyone gets a generous number of free lookups every day. If you look up a lot, you can add your own free Groq key in settings and keep going.",
  },
  {
    q: "Which languages can explanations be in?",
    a: "English, Urdu, Turkish, Indonesian, Malay, French, Spanish and German, plus more languages in beta. You can switch at any time.",
  },
  {
    q: "Does it work for the Quran?",
    a: "Yes. Qalam recognizes Quranic text and gives the classical meaning, noting when it differs from modern use. It explains words, not verses: for tafsir, please consult scholars.",
  },
  {
    q: "Can I use it on my phone?",
    a: "Chrome extensions don't run on mobile, but the try-it box on this page works on any phone. Bookmark it.",
  },
  {
    q: "How accurate is it?",
    a: "Qalam uses AI, checked against a strict format, and is right most of the time. When it's wrong, tap “👎 Wrong?” under the answer and we'll fix it.",
  },
  {
    q: "What do you do with my data?",
    a: (
      <>
        Only the text you look up (plus a few words around it) is sent, with a random ID that isn&apos;t linked to you.
        Your saved words stay in your browser. Read the <Link href="/privacy" className="text-accent underline">privacy page</Link>.
      </>
    ),
  },
  {
    q: "Why the name Qalam?",
    a: "قلم (qalam) means “pen”: the first tool of every learner, and a word you can now take apart yourself (root ق ل م).",
  },
];

export function Faq() {
  return (
    <div className="mx-auto grid max-w-2xl gap-3">
      {ITEMS.map((item) => (
        <details key={item.q} className="group rounded-xl border border-gray-200 px-5">
          <summary className="cursor-pointer py-4 font-semibold group-open:text-accent">{item.q}</summary>
          <p className="pb-4 text-gray-600">{item.a}</p>
        </details>
      ))}
    </div>
  );
}
