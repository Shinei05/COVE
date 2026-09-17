import React, { useEffect, useMemo, useRef, useState } from 'react';
import { format, isSameDay, isToday } from 'date-fns';
import { RepeatIcon } from 'lucide-react';
import type { CalendarSource, EventOccurrence } from '../../types/calendar';
import { HOUR_HEIGHT, formatTime, minutesIntoDay } from '../../utils/date';
import { cn } from '../../utils/cn';

const HOURS = Array.from({ length: 24 }, (_, i) => i);

interface Placed {
  occ: EventOccurrence;
  lane: number;
  lanes: number;
}

function placeDay(occs: EventOccurrence[]): Placed[] {
  const sorted = [...occs].sort(
    (a, b) => a.start.getTime() - b.start.getTime() || b.end.getTime() - a.end.getTime()
  );
  const placed: Placed[] = [];
  let cluster: EventOccurrence[] = [];
  let clusterEnd = 0;

  const flush = () => {
    if (cluster.length === 0) return;
    const laneEnds: number[] = [];
    const assignments = cluster.map((occ) => {
      let lane = laneEnds.findIndex((end) => end <= occ.start.getTime());
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(occ.end.getTime());
      } else {
        laneEnds[lane] = occ.end.getTime();
      }
      return { occ, lane };
    });
    const lanes = laneEnds.length;
    assignments.forEach((a) => placed.push({ ...a, lanes }));
    cluster = [];
    clusterEnd = 0;
  };

  for (const occ of sorted) {
    if (cluster.length > 0 && occ.start.getTime() >= clusterEnd) flush();
    cluster.push(occ);
    clusterEnd = Math.max(clusterEnd, occ.end.getTime());
  }
  flush();
  return placed;
}

export interface TimeGridViewProps {
  days: Date[];
  occurrences: EventOccurrence[];
  calendars: CalendarSource[];
  onOpenEvent: (occ: EventOccurrence) => void;
  onCreateAt: (date: Date) => void;
  onReschedule: (eventId: string, nextStart: Date) => void;
}

export function TimeGridView({
  days,
  occurrences,
  calendars,
  onOpenEvent,
  onCreateAt,
  onReschedule
}: TimeGridViewProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [tick, setTick] = useState(() => new Date());

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 7 * HOUR_HEIGHT - 12;
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setTick(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const perDay = useMemo(
    () => days.map((day) => placeDay(occurrences.filter((occ) => isSameDay(occ.start, day)))),
    [days, occurrences]
  );

  const colorOf = (calendarId: string) =>
  calendars.find((c) => c.id === calendarId)?.color ?? 'var(--cove-accent)';

  const handleDrop = (event: React.DragEvent<HTMLDivElement>, day: Date) => {
    event.preventDefault();
    setDragOver(null);
    const raw = event.dataTransfer.getData('application/cove-event');
    if (!raw) return;
    let payload: {eventId: string;grabMinutes: number;};
    try {
      payload = JSON.parse(raw);
    } catch {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const offsetMinutes = (event.clientY - rect.top) / HOUR_HEIGHT * 60 - payload.grabMinutes;
    const snapped = Math.max(0, Math.min(23 * 60 + 45, Math.round(offsetMinutes / 15) * 15));
    const next = new Date(day);
    next.setHours(Math.floor(snapped / 60), snapped % 60, 0, 0);
    onReschedule(payload.eventId, next);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
      <div
        className="grid border-b border-line bg-surface-alt"
        style={{ gridTemplateColumns: `60px repeat(${days.length}, minmax(0, 1fr))` }}>
        
        <div aria-hidden="true" />
        {days.map((day) =>
        <div key={day.toISOString()} className="border-l border-line px-2 py-2.5 text-center">
            <p className="text-[11px] font-medium uppercase tracking-wide text-ink-subtle">
              {format(day, 'EEE')}
            </p>
            <p
            className={cn(
              'mx-auto mt-0.5 grid h-7 w-7 place-items-center rounded-full text-[13px] font-semibold',
              isToday(day) ? 'bg-accent text-accent-ink' : 'text-ink'
            )}>
            
              {format(day, 'd')}
            </p>
          </div>
        )}
      </div>

      <div ref={scroller} className="max-h-[calc(100vh-19rem)] min-h-[26rem] overflow-y-auto">
        <div
          className="grid"
          style={{ gridTemplateColumns: `60px repeat(${days.length}, minmax(0, 1fr))` }}>
          
          <div className="relative">
            {HOURS.map((hour) =>
            <div key={hour} style={{ height: HOUR_HEIGHT }} className="relative">
                <span className="absolute -top-2 right-2 text-[11px] tabular-nums text-ink-subtle">
                  {hour === 0 ? '' : format(new Date(2000, 0, 1, hour), 'h a').toLowerCase()}
                </span>
              </div>
            )}
          </div>

          {days.map((day, dayIndex) =>
          <div
            key={day.toISOString()}
            className={cn(
              'relative border-l border-line transition-colors duration-150 ease-out',
              dragOver === day.toISOString() && 'bg-accent-soft'
            )}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(day.toISOString());
            }}
            onDragLeave={() => setDragOver((prev) => prev === day.toISOString() ? null : prev)}
            onDrop={(e) => handleDrop(e, day)}>
            
              {HOURS.map((hour) =>
            <button
              key={hour}
              type="button"
              aria-label={`Add an event at ${format(new Date(2000, 0, 1, hour), 'h a')} on ${format(day, 'd MMMM')}`}
              onClick={() => {
                const start = new Date(day);
                start.setHours(hour, 0, 0, 0);
                onCreateAt(start);
              }}
              style={{ height: HOUR_HEIGHT }}
              className="block w-full border-b border-line/70 transition-colors duration-150 ease-out hover:bg-surface-alt" />

            )}

              {isToday(day) &&
            <div
              className="pointer-events-none absolute left-0 right-0 z-20 flex items-center"
              style={{ top: minutesIntoDay(tick) / 60 * HOUR_HEIGHT }}>
              
                  <span className="h-2 w-2 -translate-x-1 rounded-full bg-danger" />
                  <span className="h-px flex-1 bg-danger" />
                </div>
            }

              {perDay[dayIndex].map(({ occ, lane, lanes }) => {
              const top = minutesIntoDay(occ.start) / 60 * HOUR_HEIGHT;
              const minutes = Math.max(
                30,
                (occ.end.getTime() - occ.start.getTime()) / 60000
              );
              const height = minutes / 60 * HOUR_HEIGHT - 3;
              const color = colorOf(occ.event.calendarId);
              const width = 100 / lanes;
              return (
                <div
                  key={occ.key}
                  role="button"
                  tabIndex={0}
                  draggable
                  onDragStart={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const grabMinutes = (e.clientY - rect.top) / HOUR_HEIGHT * 60;
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData(
                      'application/cove-event',
                      JSON.stringify({ eventId: occ.event.id, grabMinutes })
                    );
                  }}
                  onClick={() => onOpenEvent(occ)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenEvent(occ);
                    }
                  }}
                  className="absolute z-10 cursor-grab overflow-hidden rounded-md border border-l-[3px] px-1.5 py-1 text-left shadow-soft transition-colors duration-150 ease-out active:cursor-grabbing"
                  style={{
                    top,
                    height,
                    left: `calc(${lane * width}% + 3px)`,
                    width: `calc(${width}% - 6px)`,
                    backgroundColor: `${color}24`,
                    borderColor: color
                  }}>
                  
                    <p className="flex items-center gap-1 truncate text-[12px] font-semibold leading-tight text-ink">
                      {occ.repeated && <RepeatIcon className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />}
                      <span className="truncate">{occ.event.title}</span>
                    </p>
                    {height > 30 &&
                  <p className="truncate text-[11px] leading-tight text-ink-muted">
                        {formatTime(occ.start)}
                      </p>
                  }
                  </div>);

            })}
            </div>
          )}
        </div>
      </div>
    </div>);

}