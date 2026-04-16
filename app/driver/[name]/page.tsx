'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useData, fmtDateLong, dotColor, mondayOf, fmtWeekLabel } from '@/lib/data';

export default function DriverPage() {
  const { name } = useParams<{ name: string }>();
  const driverName = decodeURIComponent(name);
  const { driverMap } = useData();
  const d = driverMap.get(driverName);

  if (!d) return <div className="text-slate-400 py-12 text-center">Driver not found.</div>;

  const weekGroups = new Map<string, Map<string, typeof d.routes>>();
  for (const r of d.routes) {
    const wk = mondayOf(r.date);
    if (!weekGroups.has(wk)) weekGroups.set(wk, new Map());
    const dayMap = weekGroups.get(wk)!;
    if (!dayMap.has(r.date)) dayMap.set(r.date, []);
    dayMap.get(r.date)!.push(r);
  }
  const weeksSorted = [...weekGroups.keys()].sort();

  return (
    <>
      <nav className="text-xs text-slate-400 font-mono mb-2">
        <Link href="/" className="hover:text-blue-600">Overview</Link>
        <span className="px-1">/</span>
        <span className="text-slate-600">{driverName}</span>
      </nav>

      {/* Driver header */}
      <div className="mb-6 bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
        <h2 className="text-2xl font-semibold text-slate-800 mb-4">{driverName}</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-4">
          {([
            ['Routes', d.routes.length, 'text-slate-800'],
            ['Stops', d.totalStops, 'text-slate-800'],
            ['Completed', d.completed, 'text-emerald-600'],
            ['Failed', d.failed, 'text-red-500'],
            ['Pending', d.pending, 'text-amber-500'],
            ['Miles', `${d.miles.toFixed(0)}`, 'text-slate-800'],
            ['Success', `${d.rate}%`, 'text-blue-600'],
          ] as const).map(([label, val, color]) => (
            <div key={label} className="text-center">
              <div className={`text-xl font-semibold font-mono ${color}`}>{typeof val === 'number' ? val.toLocaleString() : val}</div>
              <div className="text-[11px] text-slate-400 uppercase">{label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Routes by week > day */}
      {weeksSorted.map((wk) => {
        const dayMap = weekGroups.get(wk)!;
        const days = [...dayMap.keys()].sort();
        let wOk = 0, wFail = 0, wPend = 0, wStops = 0;
        for (const routes of dayMap.values()) for (const r of routes) { wOk += r.completed; wFail += r.failed; wPend += r.pending; wStops += r.total_stops; }

        return (
          <section key={wk} className="mb-6">
            <div className="flex items-center gap-2 mb-3">
              <span className={`w-2 h-2 rounded-full ${dotColor(wOk, wFail)}`} />
              <h3 className="text-sm font-semibold text-slate-600">Week {fmtWeekLabel(wk)}</h3>
              <span className="text-xs text-slate-400 font-mono hidden sm:inline">{wStops} stops &middot; <span className="text-emerald-600">{wOk}</span> / <span className="text-red-500">{wFail}</span> / <span className="text-amber-500">{wPend}</span></span>
            </div>

            {days.map((day) => {
              const routes = dayMap.get(day)!;
              return (
                <div key={day} className="mb-2">
                  <div className="text-xs text-slate-400 font-mono mb-1 pl-1">{fmtDateLong(day)}</div>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
                    {routes.map((r) => {
                      const miles = r.total_miles ? r.total_miles.toFixed(1) + ' mi' : '--';
                      return (
                        <Link key={r.route_id} href={`/route/${r.route_id}`}
                          className="block bg-white border border-gray-200 rounded-lg p-3 hover:shadow-md hover:border-blue-300 transition cursor-pointer">
                          <div className="flex items-center gap-2">
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor(r.completed, r.failed)}`} />
                            <span className="font-mono text-sm text-slate-700 truncate flex-1">{r.name || '(unnamed)'}</span>
                          </div>
                          <div className="mt-1 text-xs text-slate-400">
                            {r.total_stops} stops &middot; {miles} &middot; {r.duration_human}
                          </div>
                          <div className="mt-2 flex gap-2 text-xs">
                            <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">{r.completed}</span>
                            <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-600 border border-red-200">{r.failed}</span>
                            {r.pending > 0 && <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-600 border border-amber-200">{r.pending}</span>}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </section>
        );
      })}
    </>
  );
}
