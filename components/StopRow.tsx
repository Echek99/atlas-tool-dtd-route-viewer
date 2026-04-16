'use client';

import { useState } from 'react';
import { Stop, formatNote } from '@/lib/data';

function StatusChip({ status }: { status: Stop['status'] }) {
  if (status === 'Completed')
    return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">done</span>;
  if (status === 'Failed')
    return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-600 border border-red-200">failed</span>;
  if (status === 'SeasonalClosed')
    return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-500 border border-slate-200">closed for season</span>;
  return null;
}

function WorkflowChip({ workflow }: { workflow: Stop['workflow'] }) {
  return workflow === 'Drop'
    ? <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-600 border border-blue-200">DROP</span>
    : <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-50 text-slate-500 border border-slate-200">service</span>;
}

export default function StopRow({ stop }: { stop: Stop }) {
  const [lightbox, setLightbox] = useState<string | null>(null);
  const isSeasonal = stop.status === 'SeasonalClosed';
  // Driver notes + failure reasons are hidden for seasonal-closed stops: those rows
  // reflect an external factor (location closed for the season), not the driver's
  // attempt. Only the small remaining real-Failed group keeps its notes visible.
  const note = isSeasonal ? '' : formatNote(stop.driver_note);
  const visitTime = stop.visited_at
    ? new Date(stop.visited_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <>
      <li className="border-t border-gray-100 py-3">
        <div className="flex items-start gap-2 sm:gap-3">
          <div className="font-mono text-xs text-slate-400 w-6 sm:w-8 pt-1 shrink-0 text-right">
            {String(stop.sequence).padStart(2, '0')}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <span className="font-medium text-slate-700 text-sm sm:text-base">{stop.alias || <em className="text-slate-400">unknown</em>}</span>
              <StatusChip status={stop.status} />
              <WorkflowChip workflow={stop.workflow} />
              {visitTime && <span className="text-slate-400 font-mono text-xs">{visitTime}</span>}
            </div>
            <div className="text-xs text-slate-400 font-mono mt-0.5 truncate">
              {stop.address}{stop.city ? `, ${stop.city}` : ''}{stop.state ? ` ${stop.state}` : ''}
            </div>
            {stop.workflow === 'Drop' && !isSeasonal && (
              <div className="mt-1 text-xs text-blue-600 font-medium">Drop delivery</div>
            )}
            {!isSeasonal && stop.failure_reason && (
              <div className="mt-1 text-sm text-red-500"><b>Reason:</b> {stop.failure_reason}</div>
            )}
            {!isSeasonal && note && (
              <div className="mt-1 text-sm text-slate-500"><b className="text-slate-600">Note:</b> {note}</div>
            )}
            {!isSeasonal && (stop.photos_after.length > 0 || stop.photos_before.length > 0) && (
              <div className="mt-2 flex flex-wrap gap-3">
                {stop.photos_after.length > 0 && (
                  <div>
                    <div className="text-[10px] uppercase tracking-wide text-emerald-600 font-semibold mb-1">After</div>
                    <div className="flex gap-1 flex-wrap">
                      {stop.photos_after.map((u, i) => (
                        <img key={i} src={u} alt="after" loading="lazy"
                          className="w-20 h-20 sm:w-[104px] sm:h-[104px] object-cover rounded-lg border border-emerald-200 bg-gray-50 cursor-zoom-in hover:shadow-md transition"
                          onClick={() => setLightbox(u)} />
                      ))}
                    </div>
                  </div>
                )}
                {stop.photos_before.length > 0 && (
                  <div>
                    <div className="text-[10px] uppercase tracking-wide text-amber-600 font-semibold mb-1">Before</div>
                    <div className="flex gap-1 flex-wrap">
                      {stop.photos_before.map((u, i) => (
                        <img key={i} src={u} alt="before" loading="lazy"
                          className="w-20 h-20 sm:w-[104px] sm:h-[104px] object-cover rounded-lg border border-amber-200 bg-gray-50 cursor-zoom-in hover:shadow-md transition"
                          onClick={() => setLightbox(u)} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </li>

      {lightbox && (
        <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8 cursor-pointer"
          onClick={() => setLightbox(null)}>
          <img src={lightbox} alt="photo" className="max-w-[95vw] sm:max-w-[92vw] max-h-[90vh] sm:max-h-[92vh] rounded-xl shadow-2xl" />
        </div>
      )}
    </>
  );
}
