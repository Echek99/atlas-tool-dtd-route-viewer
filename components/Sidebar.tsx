'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useData, fmtDateLong, dotColor, mondayOf, fmtWeekLabel } from '@/lib/data';

export default function Sidebar() {
  const { data, driverMap } = useData();
  const path = usePathname();
  const t = data.totals;
  const drivers = [...driverMap.values()].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <aside className="h-full overflow-y-auto bg-white border-r border-gray-200">
      {/* Overview link */}
      <div className="p-3 border-b border-gray-100">
        <Link href="/"
          className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold border shadow-sm transition active:scale-[0.98]
            ${path === '/'
              ? 'bg-blue-600 text-white border-blue-600 shadow-blue-500/20 hover:bg-blue-700'
              : 'bg-white text-slate-700 border-gray-200 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300'}`}>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" />
          </svg>
          Overview
        </Link>
        <div className="mt-2 px-3 text-[11px] text-slate-400 font-mono leading-relaxed">
          <div><b className="text-slate-600">{t.routes}</b> routes &middot; <b className="text-slate-600">{t.stops}</b> stops</div>
          <div><span className="text-emerald-600">{t.completed} ok</span> &middot; <span className="text-red-500">{t.failed} fail</span></div>
          {(t.seasonal_closed || 0) > 0 && (
            <div className="text-slate-500">{t.seasonal_closed} closed for season</div>
          )}
          <div className="text-slate-400">{t.miles.toLocaleString()} mi</div>
        </div>
      </div>

      {/* Driver tree */}
      <nav className="p-2 text-sm">
        {drivers.map((d) => {
          const driverPath = `/driver/${encodeURIComponent(d.name)}`;
          const isActive = path === driverPath;

          const weekGroups = new Map<string, Map<string, typeof d.routes>>();
          for (const r of d.routes) {
            const wk = mondayOf(r.date);
            if (!weekGroups.has(wk)) weekGroups.set(wk, new Map());
            const dm = weekGroups.get(wk)!;
            if (!dm.has(r.date)) dm.set(r.date, []);
            dm.get(r.date)!.push(r);
          }
          const weeksSorted = [...weekGroups.keys()].sort();

          return (
            <details key={d.name} className="mb-1 group" open>
              <summary className="flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer hover:bg-gray-50 text-slate-700 font-semibold text-xs">
                <span className="text-slate-400 group-open:rotate-90 transition-transform text-[10px]">&#9654;</span>
                <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor(d.completed, d.failed)}`} />
                <Link href={driverPath}
                  className={`flex-1 truncate hover:text-slate-900 ${isActive ? 'text-blue-600' : ''}`}
                  onClick={(e) => e.stopPropagation()}>
                  {d.name}
                </Link>
                <span className="text-[10px] text-slate-400 font-mono">{d.routes.length}</span>
              </summary>
              <div className="pl-3">
                {weeksSorted.map((wk) => {
                  const dayMap = weekGroups.get(wk)!;
                  const days = [...dayMap.keys()].sort();
                  let wOk = 0, wFail = 0;
                  for (const routes of dayMap.values()) for (const r of routes) { wOk += r.completed; wFail += r.failed; }

                  return (
                    <details key={wk} className="mb-0.5 group/wk">
                      <summary className="flex items-center gap-2 px-2 py-1 rounded-lg cursor-pointer hover:bg-gray-50 text-slate-500 text-xs">
                        <span className="text-slate-300 group-open/wk:rotate-90 transition-transform text-[10px]">&#9654;</span>
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor(wOk, wFail)}`} />
                        <span className="flex-1 truncate">Wk {fmtWeekLabel(wk)}</span>
                      </summary>
                      <div className="pl-4">
                        {days.map((day) => {
                          const routes = dayMap.get(day)!;
                          return (
                            <details key={day} className="mb-0.5 group/day">
                              <summary className="flex items-center gap-2 px-2 py-0.5 rounded cursor-pointer hover:bg-gray-50 text-slate-400 text-[11px]">
                                <span className="text-slate-300 group-open/day:rotate-90 transition-transform text-[10px]">&#9654;</span>
                                <span className="flex-1 truncate">{fmtDateLong(day)}</span>
                                <span className="text-[10px] text-slate-400 font-mono">{routes.length}</span>
                              </summary>
                              <div className="pl-4">
                                {routes.map((r) => {
                                  const active = path === `/route/${r.route_id}`;
                                  return (
                                    <Link key={r.route_id} href={`/route/${r.route_id}`}
                                      className={`flex items-center gap-2 px-2 py-0.5 rounded text-[11px] font-mono transition
                                        ${active ? 'bg-blue-50 text-blue-700 border-l-2 border-blue-500 pl-[calc(.5rem-2px)]' : 'text-slate-400 hover:bg-gray-50 hover:text-slate-700'}`}>
                                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor(r.completed, r.failed)}`} />
                                      <span className="truncate flex-1">{r.name || '(unnamed)'}</span>
                                      <span className="text-[10px] text-slate-300">{r.total_stops}</span>
                                    </Link>
                                  );
                                })}
                              </div>
                            </details>
                          );
                        })}
                      </div>
                    </details>
                  );
                })}
              </div>
            </details>
          );
        })}
      </nav>
    </aside>
  );
}
