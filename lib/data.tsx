'use client';

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';

/* ── Types ─────────────────────────────────────────────── */

export type StopStatus = 'Completed' | 'Failed' | 'Pending' | 'SeasonalClosed';

export interface Stop {
  sequence: number;
  alias: string;
  address: string;
  city: string;
  state: string;
  workflow: 'Service' | 'Drop';
  service_time_min: number;
  status: StopStatus;
  visited_at: string | null;
  driver_note: string;
  failure_reason: string;
  photos_before: string[];
  photos_after: string[];
  r4m_address_id: string;
}

export interface Route {
  route_id: string;
  name: string;
  date: string;
  weekday: string;
  driver: string;
  member_id: number;
  total_miles: number;
  duration_seconds: number;
  duration_human: string;
  total_stops: number;
  completed: number;
  failed: number;
  pending: number;
  seasonal_closed: number;
  stops: Stop[];
}

export interface Payload {
  generated_at: string;
  range: { start: string; end: string };
  totals: {
    routes: number;
    stops: number;
    completed: number;
    failed: number;
    pending: number;
    seasonal_closed: number;
    miles: number;
  };
  routes: Route[];
}

export interface Filters {
  q: string;
  driver: string;
  status: string;
  workflow: string;
}

/* ── Helpers ───────────────────────────────────────────── */

export function mondayOf(ymd: string): string {
  const d = new Date(ymd + 'T12:00:00Z');
  const day = d.getUTCDay();
  const diff = (day === 0 ? -6 : 1) - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

export function addDays(ymd: string, n: number): string {
  const d = new Date(ymd + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function fmtDate(ymd: string): string {
  return new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function fmtDateLong(ymd: string): string {
  return new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

export function fmtWeekLabel(mon: string): string {
  return `${fmtDate(mon)} – ${fmtDate(addDays(mon, 6))}`;
}

export function stopMatch(stop: Stop, f: Filters): boolean {
  if (f.status && stop.status !== f.status) return false;
  if (f.workflow && stop.workflow !== f.workflow) return false;
  if (!f.q) return true;
  const hay = `${stop.alias} ${stop.address} ${stop.city} ${stop.state} ${stop.driver_note} ${stop.failure_reason}`.toLowerCase();
  return hay.includes(f.q);
}

export function routeMatch(r: Route, f: Filters): boolean {
  if (f.driver && r.driver !== f.driver) return false;
  if (f.q && !`${r.name} ${r.driver}`.toLowerCase().includes(f.q)) {
    return r.stops.some((s) => stopMatch(s, f));
  }
  return true;
}

export function formatNote(raw: string): string {
  if (!raw) return '';
  const s = raw.trim();
  if (!s.startsWith('{') && !s.startsWith('[')) return s;
  try {
    const obj = JSON.parse(s);
    const items = Array.isArray(obj) ? obj : [obj];
    const parts: string[] = [];
    for (const it of items) {
      const q = it['question title'] || it.title || '';
      const ans = (it.options?.answers || []).map((a: { value: string }) => a.value).filter(Boolean);
      if (ans.length) parts.push(`${q}: ${ans.join(', ')}`);
    }
    return parts.length ? parts.join(' · ') : s;
  } catch {
    return s;
  }
}

export function dotColor(ok: number, fail: number): string {
  if (fail > 0 && ok > 0) return 'bg-amber-400';
  if (fail > 0) return 'bg-red-400';
  if (ok > 0) return 'bg-emerald-400';
  return 'bg-gray-600';
}

/** Success rate excludes seasonal-closed (not a real attempt failure). */
export function successRate(completed: number, totalStops: number, seasonalClosed: number): number {
  const denom = totalStops - seasonalClosed;
  if (denom <= 0) return 0;
  return Math.round((completed / denom) * 100);
}

/* ── Driver-centric data ──────────────────────────────── */

export interface DriverStats {
  name: string;
  routes: Route[];
  totalStops: number;
  completed: number;
  failed: number;
  pending: number;
  seasonalClosed: number;
  miles: number;
  rate: number;
  /** Routes grouped by date */
  byDate: Map<string, Route[]>;
}

export function buildDriverMap(routes: Route[]): Map<string, DriverStats> {
  const map = new Map<string, DriverStats>();
  for (const r of routes) {
    const key = r.driver || 'Unknown';
    if (!map.has(key)) {
      map.set(key, { name: key, routes: [], totalStops: 0, completed: 0, failed: 0, pending: 0, seasonalClosed: 0, miles: 0, rate: 0, byDate: new Map() });
    }
    const d = map.get(key)!;
    d.routes.push(r);
    d.totalStops += r.total_stops;
    d.completed += r.completed;
    d.failed += r.failed;
    d.pending += r.pending;
    d.seasonalClosed += r.seasonal_closed || 0;
    d.miles += r.total_miles;
    if (!d.byDate.has(r.date)) d.byDate.set(r.date, []);
    d.byDate.get(r.date)!.push(r);
  }
  for (const d of map.values()) {
    d.rate = successRate(d.completed, d.totalStops, d.seasonalClosed);
    d.routes.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
  }
  return map;
}

/* ── Week bucketing (still useful for week views) ──────── */

export type DayMap = Map<string, Route[]>;
export type WeekMap = Map<string, DayMap>;

export function bucketRoutes(routes: Route[]): { weeks: WeekMap; weeksSorted: string[] } {
  const weeks: WeekMap = new Map();
  for (const r of routes) {
    if (!r.date) continue;
    const wk = mondayOf(r.date);
    if (!weeks.has(wk)) weeks.set(wk, new Map());
    const day = weeks.get(wk)!;
    if (!day.has(r.date)) day.set(r.date, []);
    day.get(r.date)!.push(r);
  }
  return { weeks, weeksSorted: [...weeks.keys()].sort() };
}

/* ── Context ───────────────────────────────────────────── */

interface Ctx {
  data: Payload;
  filters: Filters;
  setFilters: (f: Filters) => void;
  weeks: WeekMap;
  weeksSorted: string[];
  drivers: string[];
  driverMap: Map<string, DriverStats>;
  byRouteId: Map<string, Route>;
}

const DataCtx = createContext<Ctx | null>(null);

export function useData(): Ctx {
  const ctx = useContext(DataCtx);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Payload | null>(null);
  const [filters, setFiltersRaw] = useState<Filters>({ q: '', driver: '', status: '', workflow: '' });
  const [error, setError] = useState('');

  const setFilters = useCallback((f: Filters) => setFiltersRaw(f), []);

  useEffect(() => {
    fetch('/data.json')
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => {
        console.log('[data] loaded', d.totals?.routes, 'routes');
        setData(d);
      })
      .catch((e) => {
        console.error('[data] load failed', e);
        setError('Failed to load data.json');
      });
  }, []);

  if (error) {
    return <div className="flex items-center justify-center h-screen bg-ink-950 text-red-300">
      <div className="border border-red-500/40 bg-red-500/10 rounded-lg p-6 max-w-md">
        <p className="font-semibold mb-1">Data load failed</p>
        <p className="text-sm text-gray-400">Run <code className="font-mono text-red-200">npm run pull</code> from the main project to generate <code className="font-mono">public/data.json</code>.</p>
      </div>
    </div>;
  }

  if (!data) {
    return <div className="flex items-center justify-center h-screen bg-ink-950 text-gray-400">
      <div className="animate-pulse text-brand-400 font-mono text-sm">Loading route data...</div>
    </div>;
  }

  const filteredRoutes = data.routes.filter((r) => routeMatch(r, filters));
  const { weeks, weeksSorted } = bucketRoutes(filteredRoutes);
  const drivers = [...new Set(data.routes.map((r) => r.driver).filter(Boolean))].sort();
  const driverMap = buildDriverMap(filteredRoutes);
  const byRouteId = new Map(data.routes.map((r) => [r.route_id, r]));

  return (
    <DataCtx.Provider value={{ data, filters, setFilters, weeks, weeksSorted, drivers, driverMap, byRouteId }}>
      {children}
    </DataCtx.Provider>
  );
}
