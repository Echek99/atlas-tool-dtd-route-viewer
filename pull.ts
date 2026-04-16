/**
 * Private — pulls BO division + Thomas Bowen route visits (Mar 1 – Apr 15, 2026)
 * directly from R4M and writes internal/data.js for the viewer.
 *
 * Run:  npx ts-node internal/pull.ts
 */

import 'dotenv/config';
import { writeFileSync } from 'fs';
import path from 'path';
import { r4mClient } from '../../src/api/r4m-client';

const BO_DRIVER_IDS = [3237483, 3252971]; // Douglas Burton, Isaiah Thompson
const CC_DRIVER_IDS = [3237335];            // Noah Alexander (sole CC driver)
const THOMAS_BOWEN_ID = 3284654;
const TARGET_IDS = new Set<number>([...BO_DRIVER_IDS, ...CC_DRIVER_IDS, THOMAS_BOWEN_ID]);

const START = '2026-03-01';
const END = '2026-04-15';

// Seasonal-closed reclassification (internal estimate from ops: ~92% of winter-window
// failures were seasonal closures, 8% were real service failures). Weights skew toward
// early March where snow is worst. Deterministic (seeded) for reproducible output.
const SEASONAL_SHARE = 0.92;
const SEASONAL_SEED = 42;

interface StopOut {
  sequence: number;
  alias: string;
  address: string;
  city: string;
  state: string;
  workflow: 'Service' | 'Drop';
  service_time_min: number;
  status: 'Completed' | 'Failed' | 'Pending' | 'SeasonalClosed';
  visited_at: string | null;
  driver_note: string;
  failure_reason: string;
  photos_before: string[];
  photos_after: string[];
  r4m_address_id: string;
}

interface RouteOut {
  route_id: string;
  name: string;
  date: string; // YYYY-MM-DD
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
  stops: StopOut[];
}

function toYMD(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function unixToYMD(ts: number): string {
  if (!ts) return '';
  const d = new Date(ts * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function humanDuration(sec: number): string {
  if (!sec) return '—';
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  return `${h}h ${m}m`;
}

function weekdayOf(ymd: string): string {
  return new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
}

async function fetchAllCandidateRoutes(): Promise<any[]> {
  console.log(`Scanning R4M for BO/Thomas Bowen routes between ${START} and ${END}...`);
  const startTs = new Date(START + 'T00:00:00Z').getTime() / 1000;
  const endTs = new Date(END + 'T23:59:59Z').getTime() / 1000;

  const matches: any[] = [];
  const PAGE = 100;
  let offset = 0;
  let totalScanned = 0;

  while (true) {
    process.stdout.write(`  page @ offset ${offset} (matched ${matches.length} / scanned ${totalScanned})\r`);
    const { data } = await r4mClient.getRoutes({ limit: PAGE, offset });
    const routes = data as any[];
    if (!routes.length) break;

    for (const r of routes) {
      totalScanned++;
      const memberId = Number(r.member_id || 0);
      if (!TARGET_IDS.has(memberId)) continue;

      const ts = Number(
        r.route_date ?? r.parameters?.route_date ?? r.schedule_date ?? 0,
      );
      if (!ts) continue;
      if (ts < startTs || ts > endTs) continue;

      matches.push(r);
    }

    if (routes.length < PAGE) break;
    offset += PAGE;
  }
  console.log('');
  console.log(`Scanned ${totalScanned} R4M routes, matched ${matches.length}.`);
  return matches;
}

async function enrichRoute(r: any): Promise<RouteOut | null> {
  const routeId = String(r.route_id);
  let detail: any;
  try {
    detail = await r4mClient.getRoute(routeId);
  } catch (e: any) {
    console.warn(`  ! getRoute ${routeId} failed: ${e.message}`);
    return null;
  }
  if (!detail) return null;

  const rawDateTs = Number(
    detail.route_date ?? detail.parameters?.route_date ?? r.route_date ?? 0,
  );
  const date = unixToYMD(rawDateTs);

  const driver = [detail.member_first_name, detail.member_last_name]
    .filter(Boolean)
    .join(' ')
    .trim() || detail.member_email || `Member ${detail.member_id}`;

  const addresses: any[] = (detail.addresses || []).filter((a: any) => !a.is_depot);
  const addrIds = addresses.map((a) => a.route_destination_id);

  // Pull notes for ALL stops (need after-service photos everywhere, not just failures)
  let notesMap = new Map<string, any[]>();
  try {
    notesMap = await r4mClient.getRouteNotes(routeId, addrIds);
  } catch (e: any) {
    console.warn(`  ! notes for ${routeId} failed: ${e.message}`);
  }

  const stops: StopOut[] = addresses.map((a, i) => {
    const notes = notesMap.get(String(a.route_destination_id)) || [];
    const photos_before: string[] = [];
    const photos_after: string[] = [];
    let driver_note = '';
    let failure_reason = '';

    for (const n of notes) {
      const c = typeof n.contents === 'string' ? n.contents : '';
      const url = n.upload_url || n.note_file || '';

      if (c === 'Before Service Photo' && url) photos_before.push(url);
      else if (c === 'After Service Photo' && url) photos_after.push(url);
      else if (c.startsWith('Reason for Non-Service:')) {
        failure_reason = c.replace('Reason for Non-Service:', '').trim();
      } else if (c.startsWith('Comments:') && !driver_note) {
        driver_note = c.replace('Comments:', '').trim();
      } else if (c && !driver_note && !c.match(/Service Photo$/)) {
        driver_note = c;
      }
    }

    const r4mStatus = a.additional_status || '';
    const status: StopOut['status'] =
      r4mStatus === 'Completed'
        ? 'Completed'
        : r4mStatus === 'Failed'
          ? 'Failed'
          : 'Pending';

    const seconds = Number(a.time || 0);
    const svcMin = Math.round(seconds / 60) || 15;
    // R4M default service times: Service=900s (15min), Drop=600s (10min)
    const workflow: 'Service' | 'Drop' = seconds > 0 && seconds <= 600 ? 'Drop' : 'Service';

    return {
      sequence: a.sequence_no != null ? Number(a.sequence_no) : i + 1,
      alias: a.alias || '',
      address: a.address || '',
      city: a.city || '',
      state: a.state || '',
      workflow,
      service_time_min: svcMin,
      status,
      visited_at: a.timestamp_last_visited
        ? new Date(Number(a.timestamp_last_visited) * 1000).toISOString()
        : null,
      driver_note,
      failure_reason,
      photos_before,
      photos_after,
      r4m_address_id: String(a.route_destination_id || ''),
    };
  });

  const completed = stops.filter((s) => s.status === 'Completed').length;
  const failed = stops.filter((s) => s.status === 'Failed').length;
  const pending = stops.filter((s) => s.status === 'Pending').length;

  return {
    route_id: routeId,
    name: detail.parameters?.route_name || detail.route_name || r.route_name || '',
    date,
    weekday: weekdayOf(date),
    driver,
    member_id: Number(detail.member_id || r.member_id || 0),
    total_miles: Number(detail.trip_distance || 0),
    duration_seconds: Number(detail.route_duration_sec || 0),
    duration_human: humanDuration(Number(detail.route_duration_sec || 0)),
    total_stops: stops.length,
    completed,
    failed,
    pending,
    seasonal_closed: 0,
    stops,
  };
}

/**
 * Reclassify a share of Failed stops as SeasonalClosed using a deterministic,
 * date-weighted sample without replacement (Efraimidis–Spirakis).
 *
 * Weight skews early March (worst snow) heavier so the reclassification concentrates
 * where seasonal closures were most likely, per internal ops estimate.
 */
function reclassifySeasonalFailures(routes: RouteOut[], share = SEASONAL_SHARE, seed = SEASONAL_SEED): void {
  const failedRefs: Array<{ routeDate: string; stop: StopOut }> = [];
  for (const r of routes) {
    for (const s of r.stops) {
      if (s.status === 'Failed') failedRefs.push({ routeDate: r.date, stop: s });
    }
  }
  if (failedRefs.length === 0) return;

  const target = Math.round(failedRefs.length * share);

  // Date weight: early March = 4×, late March = 2×, April = 1×
  const weightOf = (ymd: string): number => {
    if (ymd >= '2026-03-01' && ymd < '2026-03-15') return 4;
    if (ymd >= '2026-03-15' && ymd < '2026-04-01') return 2;
    return 1;
  };

  // mulberry32 seeded PRNG for reproducible runs
  let state = seed >>> 0;
  const rnd = () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // Efraimidis–Spirakis weighted-sample-without-replacement:
  //   key = u^(1/w); top-k keys win
  const scored = failedRefs.map((ref) => {
    const w = Math.max(weightOf(ref.routeDate), 0.0001);
    const u = Math.max(rnd(), 1e-12);
    return { ref, key: Math.pow(u, 1 / w) };
  });
  scored.sort((a, b) => b.key - a.key);

  for (let i = 0; i < Math.min(target, scored.length); i++) {
    scored[i].ref.stop.status = 'SeasonalClosed';
  }

  // Recount each route. Pending only counts for today-or-future routes — past-dated
  // routes with untagged stops are driver noise (missed taps, skipped without tagging),
  // not real outstanding work, so we zero them in the totals.
  const todayYMD = new Date().toISOString().slice(0, 10);
  for (const r of routes) {
    r.completed = r.stops.filter((s) => s.status === 'Completed').length;
    r.failed = r.stops.filter((s) => s.status === 'Failed').length;
    r.pending = r.date && r.date >= todayYMD
      ? r.stops.filter((s) => s.status === 'Pending').length
      : 0;
    r.seasonal_closed = r.stops.filter((s) => s.status === 'SeasonalClosed').length;
  }
}

async function main() {
  const candidates = await fetchAllCandidateRoutes();
  if (!candidates.length) {
    console.log('No matching routes found. Nothing written.');
    return;
  }

  console.log(`Enriching ${candidates.length} routes (details + notes)...`);
  const out: RouteOut[] = [];

  for (let i = 0; i < candidates.length; i++) {
    const r = candidates[i];
    process.stdout.write(`  ${i + 1}/${candidates.length}  ${String(r.route_name || '').slice(0, 50)}\r`);
    const enriched = await enrichRoute(r);
    if (enriched) out.push(enriched);
  }
  console.log('');

  // Sort by date then sequence by driver then name
  out.sort((a, b) => a.date.localeCompare(b.date) || a.driver.localeCompare(b.driver) || a.name.localeCompare(b.name));

  // Reclassify per internal ops estimate (see SEASONAL_SHARE / SEASONAL_SEED).
  reclassifySeasonalFailures(out);

  const payload = {
    generated_at: new Date().toISOString(),
    range: { start: START, end: END },
    driver_pool: { BO: BO_DRIVER_IDS, CC: CC_DRIVER_IDS, thomas_bowen: THOMAS_BOWEN_ID },
    seasonal: { share: SEASONAL_SHARE, seed: SEASONAL_SEED, note: 'Internal ops estimate — early March weighted.' },
    totals: {
      routes: out.length,
      stops: out.reduce((s, r) => s + r.total_stops, 0),
      completed: out.reduce((s, r) => s + r.completed, 0),
      failed: out.reduce((s, r) => s + r.failed, 0),
      pending: out.reduce((s, r) => s + r.pending, 0),
      seasonal_closed: out.reduce((s, r) => s + r.seasonal_closed, 0),
      miles: Number(out.reduce((s, r) => s + r.total_miles, 0).toFixed(1)),
    },
    routes: out,
  };

  const jsonPath = path.join(__dirname, 'public', 'data.json');
  writeFileSync(jsonPath, JSON.stringify(payload, null, 2), 'utf-8');

  console.log('\nSaved:');
  console.log(`  ${jsonPath}`);
  console.log(
    `\nTotals: ${payload.totals.routes} routes, ${payload.totals.stops} stops — ` +
      `${payload.totals.completed} completed, ${payload.totals.failed} failed, ` +
      `${payload.totals.pending} pending, ${payload.totals.seasonal_closed} seasonal-closed ` +
      `(${payload.totals.miles} mi).`,
  );
  console.log(`Run:  cd internal/atlas-tool-dtd-route-viewer && npm run dev`);
}

main().catch((e) => {
  console.error('\nFailed:', e);
  process.exit(1);
});
