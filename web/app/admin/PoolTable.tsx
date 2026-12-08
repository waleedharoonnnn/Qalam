import type { EntryStatus, PoolStatus } from "@/lib/keypool";

const STATUS: Record<EntryStatus, { label: string; className: string }> = {
  ok: { label: "✓ ok", className: "bg-green-50 text-green-800" },
  cooling: { label: "⏸ cooling", className: "bg-amber-50 text-amber-800" },
  disabled: { label: "✕ disabled (401/403)", className: "bg-red-50 text-red-800" },
};

const fmt = (n: number) => n.toLocaleString("en");

function Used({ used, limit }: { used: number; limit: number }) {
  const pct = Math.min(100, Math.round((used / limit) * 100));
  return (
    <div className="min-w-32">
      <div className="tabular-nums">
        {fmt(used)} / {fmt(limit)}
      </div>
      <div className="mt-1 h-1.5 rounded bg-gray-100">
        <div className="h-full rounded bg-accent" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function PoolTable({ pool }: { pool: PoolStatus }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-gray-500">
          <tr>
            <th className="py-2 pr-4 font-medium">Entry</th>
            <th className="py-2 pr-4 font-medium">Status</th>
            <th className="py-2 pr-4 font-medium">Tokens today</th>
            <th className="py-2 font-medium">Requests today</th>
          </tr>
        </thead>
        <tbody>
          {pool.entries.map((e) => (
            <tr key={e.id} className="border-t border-gray-200 align-top">
              <td className="py-2 pr-4">
                <strong>{e.id}</strong>
                <div className="text-xs text-gray-500">{e.model}</div>
              </td>
              <td className="py-2 pr-4">
                <span className={`rounded px-2 py-0.5 text-xs font-semibold ${STATUS[e.status].className}`}>{STATUS[e.status].label}</span>
              </td>
              <td className="py-2 pr-4">
                <Used used={e.tokensToday} limit={e.limits.tpd} />
              </td>
              <td className="py-2">
                <Used used={e.requestsToday} limit={e.limits.rpd} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function GlobalBudget({ pool }: { pool: PoolStatus }) {
  return <Used used={pool.globalUsed} limit={pool.budget} />;
}
