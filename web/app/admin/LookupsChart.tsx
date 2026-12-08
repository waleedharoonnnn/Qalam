import type { Stats } from "@/lib/stats";

const HEIGHT_PX = 120;

/** Lookups per day: one teal series, hover tooltip per bar, today's value labelled, table fallback. */
export function LookupsChart({ days }: { days: Stats["lookups"] }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const label = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" });
  const today = days.at(-1);

  return (
    <figure>
      <div className="flex items-end gap-0.5 border-b border-gray-300" style={{ height: HEIGHT_PX }} role="img" aria-label="Lookups per day, last 14 days">
        {days.map((d) => (
          <div key={d.date} className="group relative flex h-full flex-1 items-end" title={`${label(d.date)}: ${d.count} lookups`}>
            <div className="w-full rounded-t bg-accent group-hover:bg-accent-dark" style={{ height: `${(d.count / max) * 100}%`, minHeight: d.count ? 2 : 0 }} />
            <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 rounded bg-gray-800 px-1.5 py-0.5 text-xs whitespace-nowrap text-white group-hover:block">
              {label(d.date)}: {d.count}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-gray-500">
        <span>{days[0] && label(days[0].date)}</span>
        <span>Today: {today?.count ?? 0}</span>
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-gray-500">Table</summary>
        <table className="mt-1">
          <tbody>
            {days.map((d) => (
              <tr key={d.date}>
                <td className="pr-4 text-gray-500">{d.date}</td>
                <td className="text-right tabular-nums">{d.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
