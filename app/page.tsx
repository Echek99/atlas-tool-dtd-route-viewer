'use client';

import Link from 'next/link';
import { useData, dotColor, successRate } from '@/lib/data';

export default function OverviewPage() {
  const { data, driverMap } = useData();
  const sorted = [...driverMap.values()].sort((a, b) => b.totalStops - a.totalStops);

  const tot = data.totals;
  const seasonal = tot.seasonal_closed || 0;
  const rate = successRate(tot.completed, tot.stops, seasonal);

  return (
    <>
      <div className="mb-6">
        <h2 className="text-2xl font-semibold text-slate-800">Overview</h2>
        <div className="text-sm text-slate-400 mt-1 font-mono">
          {data.range.start} &rarr; {data.range.end} &middot; generated {new Date(data.generated_at).toLocaleString()}
        </div>
      </div>

      {/* Global KPI */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-8">
        {([
          ['Routes', tot.routes, 'text-slate-800'],
          ['Stops', tot.stops, 'text-slate-800'],
          ['Completed', tot.completed, 'text-emerald-600'],
          ['Failed', tot.failed, 'text-red-500'],
          ['Seasonal', seasonal, 'text-slate-500'],
          ['Success rate', `${rate}%`, 'text-blue-600'],
        ] as const).map(([label, val, color]) => (
          <div key={label} className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
            <div className="text-[11px] text-slate-400 uppercase tracking-wider font-medium">{label}</div>
            <div className={`mt-1 text-2xl font-semibold font-mono ${color}`}>{typeof val === 'number' ? val.toLocaleString() : val}</div>
          </div>
        ))}
      </div>

      {/* Driver cards */}
      <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">By Driver</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {sorted.map((d) => {
          const dates = [...d.byDate.keys()].sort();
          return (
            <Link key={d.name} href={`/driver/${encodeURIComponent(d.name)}`}
              className="block bg-white border border-gray-200 rounded-xl p-5 shadow-sm hover:shadow-md hover:border-blue-300 transition cursor-pointer">
              <div className="flex items-center gap-2 mb-4">
                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotColor(d.completed, d.failed)}`} />
                <span className="font-semibold text-slate-800 text-lg">{d.name}</span>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center mb-4">
                <div>
                  <div className="text-2xl font-mono font-semibold text-slate-800">{d.routes.length}</div>
                  <div className="text-[11px] text-slate-400 uppercase">routes</div>
                </div>
                <div>
                  <div className="text-2xl font-mono font-semibold text-slate-800">{d.totalStops}</div>
                  <div className="text-[11px] text-slate-400 uppercase">stops</div>
                </div>
                <div>
                  <div className="text-2xl font-mono font-semibold text-blue-600">{d.rate}%</div>
                  <div className="text-[11px] text-slate-400 uppercase">success</div>
                </div>
              </div>
              <div className="flex gap-2 text-xs mb-3 flex-wrap">
                <span className="inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">{d.completed} ok</span>
                <span className="inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold bg-red-50 text-red-600 border border-red-200">{d.failed} fail</span>
                {d.seasonalClosed > 0 && (
                  <span className="inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-500 border border-slate-200">{d.seasonalClosed} seasonal</span>
                )}
              </div>
              <div className="text-xs text-slate-400 font-mono">
                {d.miles.toFixed(0)} mi &middot; {dates.length} active days &middot; {dates[0]} &rarr; {dates[dates.length - 1]}
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
