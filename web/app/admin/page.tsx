import type { Metadata } from "next";
import { adminPassword } from "@/lib/adminSession";
import { poolStatus } from "@/lib/keypool";
import { listReports } from "@/lib/reports";
import { readStats, STATS_DAYS } from "@/lib/stats";
import { logout, markFixed } from "./actions";
import { isAdmin } from "./auth";
import { LoginForm } from "./LoginForm";
import { LookupsChart } from "./LookupsChart";
import { GlobalBudget, PoolTable } from "./PoolTable";

export const metadata: Metadata = { title: "Admin — Qalam", robots: { index: false, follow: false } };

function Card({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-gray-200 p-5 ${className}`}>
      <h2 className="mb-3 text-sm font-semibold tracking-wide text-gray-500 uppercase">{title}</h2>
      {children}
    </section>
  );
}

export default async function AdminPage() {
  if (!adminPassword()) {
    return <p className="mx-auto mt-24 max-w-sm text-center">Admin is off. Set ADMIN_PASSWORD (12+ characters) to turn it on.</p>;
  }
  if (!(await isAdmin())) return <LoginForm />;

  const [pool, stats, reports] = await Promise.all([poolStatus(), readStats(), listReports()]);
  const { hit, miss } = stats.cacheToday;
  const served = hit + miss;

  return (
    <main className="mx-auto grid max-w-5xl gap-4 px-6 py-10">
      <header className="flex items-center">
        <h1 className="text-2xl font-semibold">Qalam admin</h1>
        <form action={logout} className="ml-auto">
          <button className="text-sm text-gray-500 hover:underline">Sign out</button>
        </form>
      </header>

      <Card title="Key pool">
        <PoolTable pool={pool} />
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card title="Global token budget today">
          <GlobalBudget pool={pool} />
        </Card>
        <Card title="Cache hit rate today">
          <p className="text-3xl font-semibold tabular-nums">{served ? `${Math.round((hit / served) * 100)}%` : "—"}</p>
          <p className="text-sm text-gray-500">
            {hit} of {served} requests answered without the AI
          </p>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <Card title={`Lookups per day (${STATS_DAYS} days)`}>
          <LookupsChart days={stats.lookups} />
        </Card>
        <Card title="Top languages">
          {stats.languages.length ? (
            <ol className="grid gap-1 text-sm">
              {stats.languages.slice(0, 8).map((l) => (
                <li key={l.lang} className="flex justify-between">
                  <span>{l.lang}</span>
                  <span className="tabular-nums">{l.count}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-gray-500">No lookups yet.</p>
          )}
        </Card>
      </div>

      <Card title={`Wrong-answer reports (${reports.length})`}>
        {reports.length ? (
          <ul className="grid gap-3">
            {reports.map((r) => (
              <li key={r.id} className="flex items-start gap-4 border-t border-gray-200 pt-3 first:border-0 first:pt-0">
                <div className="min-w-0 flex-1">
                  <p dir="auto" className="font-arabic text-[22px]">
                    {r.word}
                  </p>
                  <p dir="auto" className="text-sm break-words text-gray-700">
                    Answer: {r.answer}
                  </p>
                  {r.note && (
                    <p dir="auto" className="text-sm text-gray-500">
                      Note: {r.note}
                    </p>
                  )}
                </div>
                <form action={markFixed}>
                  <input type="hidden" name="id" value={r.id} />
                  <button className="rounded-lg border border-gray-300 px-3 py-1 text-sm hover:bg-gray-50">Mark fixed</button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-gray-500">No open reports.</p>
        )}
      </Card>
    </main>
  );
}
