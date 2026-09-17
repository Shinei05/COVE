import React from 'react';
import { ChevronLeftIcon, ChevronRightIcon, GlobeIcon, PlusIcon } from 'lucide-react';
import { format } from 'date-fns';
import type { CalendarViewMode } from '../../types/calendar';
import { Button } from '../ui/Button';
import { SegmentedControl } from '../ui/SegmentedControl';
import { weekDays, zoneAbbreviation, zoneCity } from '../../utils/date';

export interface CalendarToolbarProps {
  anchor: Date;
  view: CalendarViewMode;
  weekStartsOn: 0 | 1;
  timeZone: string;
  onView: (view: CalendarViewMode) => void;
  onStep: (direction: -1 | 1) => void;
  onToday: () => void;
  onCreate: () => void;
}

function rangeLabel(anchor: Date, view: CalendarViewMode, weekStartsOn: 0 | 1): string {
  if (view === 'day') return format(anchor, 'EEEE d MMMM yyyy');
  if (view === 'month') return format(anchor, 'MMMM yyyy');
  const days = weekDays(anchor, weekStartsOn);
  const start = days[0];
  const end = days[6];
  const sameMonth = start.getMonth() === end.getMonth();
  return sameMonth ?
  `${format(start, 'd')} – ${format(end, 'd MMMM yyyy')}` :
  `${format(start, 'd MMM')} – ${format(end, 'd MMM yyyy')}`;
}

export function CalendarToolbar({
  anchor,
  view,
  weekStartsOn,
  timeZone,
  onView,
  onStep,
  onToday,
  onCreate
}: CalendarToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex items-center gap-1">
          <Button size="icon-sm" variant="secondary" onClick={() => onStep(-1)} aria-label="Previous period">
            <ChevronLeftIcon className="h-4 w-4" />
          </Button>
          <Button size="icon-sm" variant="secondary" onClick={() => onStep(1)} aria-label="Next period">
            <ChevronRightIcon className="h-4 w-4" />
          </Button>
        </div>
        <Button size="sm" variant="secondary" onClick={onToday}>
          Today
        </Button>
        <h2 className="truncate text-[15px] font-semibold text-ink">
          {rangeLabel(anchor, view, weekStartsOn)}
        </h2>
      </div>

      <div className="flex items-center gap-2">
        <span
          className="hidden items-center gap-1.5 rounded-lg border border-line bg-surface-alt px-2.5 py-1.5 text-[12px] text-ink-muted sm:inline-flex"
          title={`Times shown in ${timeZone}`}>
          
          <GlobeIcon className="h-3.5 w-3.5" aria-hidden="true" />
          {zoneCity(timeZone)} · {zoneAbbreviation(timeZone)}
        </span>
        <SegmentedControl<CalendarViewMode>
          ariaLabel="Calendar view"
          value={view}
          onChange={onView}
          options={[
          { value: 'day', label: 'Day' },
          { value: 'week', label: 'Week' },
          { value: 'month', label: 'Month' }]
          } />
        
        <Button size="sm" variant="primary" onClick={onCreate}>
          <PlusIcon className="h-4 w-4" />
          New event
        </Button>
      </div>
    </div>);

}