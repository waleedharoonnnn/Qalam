import Link from "next/link";
import { Faq } from "@/components/landing/Faq";
import { RootExplainer } from "@/components/landing/RootExplainer";
import { TryIt } from "@/components/tryit/TryIt";
import { CHROME_STORE_URL, GITHUB_URL } from "@/lib/site";

const AUDIENCES = [
  {
    title: "Quran students",
    text: "Highlight any word on a Quran site and see its root, pattern and classical meaning, with full tashkeel.",
  },
  {
    title: "MSA learners",
    text: "Read real news and articles. Qalm picks the right meaning from the sentence and shows how the word is built.",
  },
  {
    title: "Urdu speakers",
    text: "Thousands of Urdu words come from Arabic roots. Get explanations in Urdu and see the family each word belongs to.",
  },
];

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="border-t border-gray-100 px-6 py-16">
      <h2 className="mb-8 text-center text-2xl font-semibold sm:text-3xl">{title}</h2>
      {children}
    </section>
  );
}

function AddToChrome() {
  return (
    <a href={CHROME_STORE_URL} className="inline-block rounded-xl bg-accent px-6 py-3 font-semibold text-white hover:bg-accent-dark">
      Add to Chrome — it&apos;s free
    </a>
  );
}

export default function Home() {
  return (
    <main className="mx-auto max-w-5xl">
      <header className="px-6 pt-16 pb-12 text-center sm:pt-24">
        <p dir="rtl" lang="ar" className="font-arabic text-6xl text-accent">
          قلم
        </p>
        <h1 className="mx-auto mt-4 max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">
          See how every Arabic word is built
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-gray-600">
          Highlight Arabic on any page. Qalm shows the meaning, pronunciation, root, pattern and word family — in your
          language.
        </p>
        <div className="mt-8">
          <AddToChrome />
        </div>
      </header>

      <section id="try" className="px-6 pb-16">
        <h2 className="sr-only">Try it</h2>
        <TryIt />
      </section>

      <Section title="One root, many words">
        <RootExplainer />
      </Section>

      <Section title="Who it's for">
        <div className="grid gap-4 sm:grid-cols-3">
          {AUDIENCES.map((a) => (
            <div key={a.title} className="rounded-xl bg-accent-light p-6">
              <h3 className="mb-2 font-semibold text-accent">{a.title}</h3>
              <p className="text-gray-700">{a.text}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Free and private">
        <div className="mx-auto grid max-w-2xl gap-3 text-center text-gray-600">
          <p>
            Qalm is free and open source. There are no accounts and no ads. Only the text you look up is sent, with a
            random ID, and your saved words never leave your browser.
          </p>
          <p>
            <a href={GITHUB_URL} className="text-accent underline">
              Read the code on GitHub
            </a>{" "}
            ·{" "}
            <Link href="/privacy" className="text-accent underline">
              Privacy
            </Link>
          </p>
        </div>
      </Section>

      <Section title="Questions">
        <Faq />
      </Section>

      <footer className="border-t border-gray-100 px-6 py-10 text-center">
        <AddToChrome />
        <p className="mt-6 text-sm text-gray-500">
          Qalm · <Link href="/privacy" className="hover:underline">Privacy</Link> ·{" "}
          <a href={GITHUB_URL} className="hover:underline">
            GitHub
          </a>{" "}
          · GPL-3.0
        </p>
        <p className="mt-2 text-xs text-gray-400">
          Quran word data from the{" "}
          <a href="https://corpus.quran.com" className="hover:underline">
            Quranic Arabic Corpus
          </a>{" "}
          (GPL). Dictionary data from{" "}
          <a href="https://en.wiktionary.org" className="hover:underline">
            Wiktionary
          </a>{" "}
          (CC BY-SA 4.0).
        </p>
      </footer>
    </main>
  );
}
