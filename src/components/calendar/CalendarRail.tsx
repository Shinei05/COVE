import { useMemo, useState } from 'react';
import { useAsyncTask } from '../../utils/useAsyncTask';
import { addDays, format, isToday, isTomorrow } from 'date-fns';
import { BellIcon, CheckIcon, PlusIcon } from 'lucide-react';
import type { CalendarSource } from '../../types/calendar';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Panel } from '../ui/Panel';
import { Select } from '../ui/Select';
import {
  TIME_ZONES,
  describeReminder,
  expandOccurrences,
  formatTime,
  zoneCity } from
'../../utils/date';
import { cn } from '../../utils/cn';
import { EVENT_COLOR_OPTIONS, eventColor } from '../../utils/eventColor';

export interface CalendarRailProps {
  timeZone: string;
  onTimeZoneChange: (zone: string) => void;
}

export function CalendarRail({ timeZone, onTimeZoneChange }: CalendarRailProps) {
  const { calendars, events, toggleCalendar, addCalendar } = useWorkspace();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const task = useAsyncTask();

  const reminders = useMemo(() => {
    const now = new Date();
    const visible = new Set(calendars.filter((c) => c.visible).map((c) => c.id));
    return expandOccurrences(
      events.filter((e) => e.reminderMinutes !== null && visible.has(e.calendarId)),
      now,
      addDays(now, 7),
      timeZone
    ).
    filter((occ) => occ.start >= now).
    slice(0, 4);
  }, [calendars, events, timeZone]);

  const colorFor = (calendar: CalendarSource) => calendar.color;

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    void task.run(async () => {
      await addCalendar(trimmed, EVENT_COLOR_OPTIONS[calendars.length % EVENT_COLOR_OPTIONS.length].value);
      setName(''); setAdding(false);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {task.error && <p role="alert" className="text-danger">{task.error}</p>}
      <Panel padded={false}>
        <div className="flex items-center justify-between px-4 pb-2 pt-4">
          <h2 className="text-[13px] font-semibold text-ink">Calendars</h2>
          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            aria-label="Add a calendar category"
            className="grid h-7 w-7 place-items-center rounded-md text-ink-subtle transition-colors duration-150 ease-out hover:bg-sunken hover:text-ink">
            
            <PlusIcon className="h-4 w-4" />
          </button>
        </div>
        <ul className="px-2 pb-2">
          {calendars.map((calendar) =>
          <li key={calendar.id}>
              <button
              type="button"
              onClick={() => toggleCalendar(calendar.id)}
              aria-pressed={calendar.visible}
              className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors duration-150 ease-out hover:bg-surface-alt">
              
                <span
                className={cn(
                  'grid h-4 w-4 shrink-0 place-items-center rounded-[5px] border',
                  !calendar.visible && 'border-line-strong'
                )}
                style={
                calendar.visible ?
                { backgroundColor: colorFor(calendar), borderColor: colorFor(calendar) } :
                undefined
                }>
                
                  {calendar.visible && <CheckIcon className="h-3 w-3 text-white" strokeWidth={3} />}
                </span>
                <span
                className={cn(
                  'truncate text-[13px]',
                  calendar.visible ? 'text-ink' : 'text-ink-subtle'
                )}>
                
                  {calendar.name}
                </span>
              </button>
            </li>
          )}
        </ul>
        {adding &&
        <div className="flex items-center gap-2 border-t border-line px-4 py-3">
            <Input
            autoFocus
            value={name}
            disabled={task.busy}
            placeholder="Category name"
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit();
              if (e.key === 'Escape') setAdding(false);
            }}
            className="h-9" />
          
            <Button size="sm" variant="primary" onClick={submit} disabled={task.busy}>
              Add
            </Button>
          </div>
        }
      </Panel>

      <Panel>
        <h2 className="mb-2 text-[13px] font-semibold text-ink">Time zone</h2>
        <p className="mb-3 text-[12px] leading-relaxed text-ink-muted">
          Events keep the zone they were created in. Cove converts them into the one you pick here.
        </p>
        <Select
          value={timeZone}
          aria-label="Display time zone"
          onChange={(e) => onTimeZoneChange(e.target.value)}>
          
          {(TIME_ZONES.includes(timeZone) ? TIME_ZONES : [timeZone, ...TIME_ZONES]).map((zone) =>
          <option key={zone} value={zone}>
              {zoneCity(zone)}
            </option>
          )}
        </Select>
      </Panel>

      <Panel padded={false}>
        <h2 className="flex items-center gap-1.5 px-4 pb-1 pt-4 text-[13px] font-semibold text-ink">
          <BellIcon className="h-3.5 w-3.5 text-ink-subtle" aria-hidden="true" />
          Next reminders
        </h2>
        {reminders.length === 0 ?
        <p className="px-4 pb-4 pt-1 text-[12.5px] text-ink-muted">
            Nothing scheduled to remind you about this week.
          </p> :

        <ul className="divide-y divide-line px-4 pb-2 pt-1">
            {reminders.map((occ) => {
            const day = isToday(occ.start) ?
            'Today' :
            isTomorrow(occ.start) ?
            'Tomorrow' :
            format(occ.start, 'EEE d MMM');
            return (
              <li key={occ.key} className="flex gap-2.5 py-2.5">
                  <span
                  className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: eventColor(occ.event) }}
                  aria-hidden="true" />
                
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-ink">{occ.event.title}</p>
                    <p className="text-[11.5px] text-ink-muted">
                      {day} {formatTime(occ.start)} · {describeReminder(occ.event.reminderMinutes)}
                    </p>
                  </div>
                </li>);

          })}
          </ul>
        }
      </Panel>
    </div>);

}
