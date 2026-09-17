import React, { useMemo, useState } from 'react';
import { format, isSameDay, isSameMonth, isToday } from 'date-fns';
import { RepeatIcon } from 'lucide-react';
import type { CalendarSource, EventOccurrence } from '../../types/calendar';
import { formatTime, monthGrid } from '../../utils/date';
import { cn } from '../../utils/cn';

export interface MonthViewProps {
  anchor: Date;
  weekStartsOn: 0 | 1;
  occurrences: EventOccurrence[];
  calendars: CalendarSource[];
  onOpenEvent: (occ: EventOccurrence) => void;
  onCreateAt: (date: Date) => void;
  onReschedule: (eventId: string, nextStart: Date) => void;
}

const MAX_VISIBLE = 3;

export function MonthView({
  anchor,
  weekStartsOn,
  occurrences,
  calendars,
  onOpenEvent,
  onCreateAt,
  onReschedule
}: MonthViewProps) {
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const days = useMemo(() => monthGrid(anchor, weekStartsOn), [anchor, weekStartsOn]);

  const colorOf = (calendarId: string) =>
  calendars.find((c) => c.id === calendarId)?.color ?? 'var(--cove-accent)';

  const headings = days.slice(0, 7).map((day) => format(day, 'EEE'));

  const handleDrop = (event: React.DragEvent<HTMLDivElement>, day: Date) => {
    event.preventDefault();
    setDragOver(null);
    const raw = event.dataTransfer.getData('application/cove-event');
    if (!raw) return;
    try {
      const { eventId, hours, minutes } = JSON.parse(raw) as {
        eventId: string;
        hours: number;
        minutes: number;
      };
      const next = new Date(day);
      next.setHours(hours, minutes, 0, 0);
      onReschedule(eventId, next);
    } catch {

      /* ignore malformed payloads */}
  };

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
      <div className="grid grid-cols-7 border-b border-line bg-surface-alt">
        {headings.map((heading) =>
        <div
          key={heading}
          className="border-l border-line px-2 py-2 text-center text-[11px] font-medium uppercase tracking-wide text-ink-subtle first:border-l-0">
          
            {heading}
          </div>
        )}
      </div>

      <div className="grid grid-cols-7">
        {days.map((day) => {
          const key = day.toISOString();
          const dayOccs = occurrences.filter((occ) => isSameDay(occ.start, day));
          const isOpen = expanded === key;
          const visible = isOpen ? dayOccs : dayOccs.slice(0, MAX_VISIBLE);
          const outside = !isSameMonth(day, anchor);

          return (
            <div
              key={key}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(key);
              }}
              onDragLeave={() => setDragOver((prev) => prev === key ? null : prev)}
              onDrop={(e) => handleDrop(e, day)}
              className={cn(
                'min-h-[7.5rem] border-b border-l border-line p-1.5 transition-colors duration-150 ease-out first:border-l-0',
                outside && 'bg-surface-alt',
                dragOver === key && 'bg-accent-soft'
              )}>
              
              <div className="mb-1 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    const start = new Date(day);
                    start.setHours(9, 0, 0, 0);
                    onCreateAt(start);
                  }}
                  aria-label={`Add an event on ${format(day, 'd MMMM')}`}
                  className={cn(
                    'grid h-6 min-w-6 place-items-center rounded-full px-1 text-[12px] font-semibold transition-colors duration-150 ease-out',
                    isToday(day) ?
                    'bg-accent text-accent-ink' :
                    cn(outside ? 'text-ink-subtle' : 'text-ink', 'hover:bg-sunken')
                  )}>
                  
                  {format(day, 'd')}
                </button>
              </div>

              <ul className="flex flex-col gap-1">
                {visible.map((occ) => {
                  const color = colorOf(occ.event.calendarId);
                  return (
                    <li key={occ.key}>
                      <button
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData(
                            'application/cove-event',
                            JSON.stringify({
                              eventId: occ.event.id,
                              hours: occ.start.getHours(),
                              minutes: occ.start.getMinutes()
                            })
                          );
                        }}
                        onClick={() => onOpenEvent(occ)}
                        className="flex w-full cursor-grab items-center gap-1.5 rounded-[6px] border border-transparent px-1.5 py-0.5 text-left transition-colors duration-150 ease-out hover:border-line hover:bg-surface-alt active:cursor-grabbing">
                        
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: color }}
                          aria-hidden="true" />
                        
                        <span className="truncate text-[11.5px] font-medium text-ink">
                          {occ.event.title}
                        </span>
                        {occ.repeated &&
                        <RepeatIcon className="h-2.5 w-2.5 shrink-0 text-ink-subtle" aria-hidden="true" />
                        }
                        <span className="ml-auto shrink-0 text-[10.5px] tabular-nums text-ink-subtle">
                          {formatTime(occ.start)}
                        </span>
                      </button>
                    </li>);

                })}
              </ul>

              {dayOccs.length > MAX_VISIBLE &&
              <button
                type="button"
                onClick={() => setExpanded(isOpen ? null : key)}
                className="mt-1 px-1.5 text-[11px] font-medium text-accent transition-colors duration-150 ease-out hover:text-accent-hover">
                
                  {isOpen ? 'Show less' : `+${dayOccs.length - MAX_VISIBLE} more`}
                </button>
              }
            </div>);

        })}
      </div>
    </div>);

}