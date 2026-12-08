import { rootRuns } from "@/lib/rootMarkup";

/** Vocalized Arabic with the root letters drawn in the accent color. */
export function RootWord({ vocalized, root, className = "" }: { vocalized: string; root: string[]; className?: string }) {
  return (
    <span dir="rtl" lang="ar" className={`font-arabic ${className}`}>
      {rootRuns(vocalized, root).map((run, i) =>
        run.root ? (
          <span key={i} className="font-bold text-accent">
            {run.text}
          </span>
        ) : (
          run.text
        ),
      )}
    </span>
  );
}

/** Root letters spaced out in the accent color: ك ت ب */
export function RootLetters({ root }: { root: string[] }) {
  return (
    <span dir="rtl" lang="ar" className="font-arabic text-[22px] font-bold tracking-[.3em] text-accent">
      {root.join(" ")}
    </span>
  );
}

/** Plain Arabic text at the minimum readable size. */
export function Ar({ children, className = "" }: { children: string; className?: string }) {
  return (
    <span dir="rtl" lang="ar" className={`font-arabic text-[22px] ${className}`}>
      {children}
    </span>
  );
}
