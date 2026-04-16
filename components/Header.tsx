'use client';

import { useRouter } from 'next/navigation';
import { useData } from '@/lib/data';

export default function Header({ onToggleSidebar }: { onToggleSidebar: () => void }) {
  const { filters, setFilters, drivers } = useData();
  const router = useRouter();
  const hasFilters = filters.q || filters.driver || filters.status || filters.workflow;

  const set = (key: string, val: string) =>
    setFilters({ ...filters, [key]: val });

  return (
    <header className="h-auto min-h-[3.5rem] flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2 bg-white border-b border-gray-200 shrink-0 shadow-sm flex-wrap">
      <button onClick={onToggleSidebar} className="lg:hidden text-gray-500" title="Menu">
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
      </button>
      <div className="flex items-center gap-2 shrink-0">
        <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
          <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" /></svg>
        </div>
        <h1 className="font-semibold text-slate-800 text-sm whitespace-nowrap">BO Route Viewer</h1>
        <span className="text-xs text-slate-400 font-mono hidden sm:inline">internal</span>
      </div>
      <div className="flex-1 min-w-0" />
      {/* Filters row — wraps on mobile */}
      <div className="flex items-center gap-2 flex-wrap order-last w-full sm:order-none sm:w-auto sm:flex-nowrap">
        <input
          value={filters.q}
          onChange={(e) => set('q', e.target.value)}
          placeholder="Search...  ( / )"
          className="flex-1 min-w-[120px] sm:w-48 md:w-56 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition"
        />
        <select value={filters.driver} onChange={(e) => set('driver', e.target.value)}
          className="bg-gray-50 border border-gray-200 rounded-lg px-2 py-1.5 text-sm text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 min-w-0">
          <option value="">All drivers</option>
          {drivers.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <select value={filters.status} onChange={(e) => set('status', e.target.value)}
          className="bg-gray-50 border border-gray-200 rounded-lg px-2 py-1.5 text-sm text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 hidden sm:block">
          <option value="">Any status</option>
          <option value="Completed">Completed</option>
          <option value="Failed">Failed</option>
          <option value="SeasonalClosed">Closed for season</option>
        </select>
        <select value={filters.workflow} onChange={(e) => set('workflow', e.target.value)}
          className="bg-gray-50 border border-gray-200 rounded-lg px-2 py-1.5 text-sm text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 hidden md:block">
          <option value="">Service + Drop</option>
          <option value="Service">Service</option>
          <option value="Drop">Drop</option>
        </select>
        {hasFilters && (
          <button
            onClick={() => { setFilters({ q: '', driver: '', status: '', workflow: '' }); router.push('/'); }}
            className="text-xs text-slate-400 hover:text-red-500 transition px-2 py-1.5 rounded-lg hover:bg-red-50 shrink-0"
            title="Reset filters">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        )}
      </div>
    </header>
  );
}
