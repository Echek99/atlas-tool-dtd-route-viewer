'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useData, fmtDateLong, stopMatch } from '@/lib/data';
import StopRow from '@/components/StopRow';

export default function RoutePage() {
  const { id } = useParams<{ id: string }>();
  const { byRouteId, filters } = useData();
  const r = byRouteId.get(id);

  if (!r) return <div className="text-red-400 py-12 text-center">Route not found.</div>;

  const stops = r.stops.filter((s) => stopMatch(s, filters));
  const miles = r.total_miles ? r.total_miles.toFixed(1) + ' mi' : '--';

  return (
    <>
      <nav className="text-xs text-slate-400 font-mono mb-2">
        <Link href="/" className="hover:text-blue-600">Overview</Link>
        <span className="px-1">/</span>
        <Link href={`/driver/${encodeURIComponent(r.driver)}`} className="hover:text-blue-600">{r.driver}</Link>
        <span className="px-1">/</span>
        <span className="text-slate-600">{r.name || fmtDateLong(r.date)}</span>
      </nav>

      <div className="mb-5 bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 className="text-xl font-semibold text-slate-800 font-mono">{r.name || '(unnamed)'}</h2>
          <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">{r.driver}</span>
        </div>
        <div className="mt-1 text-xs text-slate-400 font-mono">{fmtDateLong(r.date)}</div>
        <div className="mt-3 text-sm text-slate-500 flex flex-wrap gap-4">
          <span><span className="text-slate-400">Stops</span> <b className="text-slate-700">{r.total_stops}</b></span>
          <span><span className="text-slate-400">Miles</span> <b className="text-slate-700">{miles}</b></span>
          <span><span className="text-slate-400">Duration</span> <b className="text-slate-700">{r.duration_human}</b></span>
          <span className="text-emerald-600 font-medium">{r.completed} completed</span>
          <span className="text-red-500 font-medium">{r.failed} failed</span>
          <span className="text-amber-500 font-medium">{r.pending} pending</span>
        </div>
      </div>

      {stops.length === 0 ? (
        <div className="text-slate-400 text-center py-12">No stops match your filters.</div>
      ) : (
        <ol className="bg-white border border-gray-200 rounded-xl px-4 pb-2 shadow-sm">
          {stops.map((s, i) => <StopRow key={i} stop={s} />)}
        </ol>
      )}
    </>
  );
}
