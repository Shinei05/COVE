import React, { useMemo, useState } from 'react';
import { addDays, addMonths, endOfDay, startOfDay } from 'date-fns';
import type { CalendarEvent, CalendarViewMode, EventOccurrence } from '../types/calendar';
import { useWorkspace } from '../contexts/WorkspaceContext';
import { useSession } from '../contexts/SessionContext';
import { PageHeader } from '../components/layout/PageHeader';
import { CalendarToolbar } from '../components/calendar/CalendarToolbar';
import { CalendarRail } from '../components/calendar/CalendarRail';
import { TimeGridView } from '../components/calendar/TimeGridView';
import { MonthView } from '../components/calendar/MonthView';
import { EventDialog } from '../components/calendar/EventDialog';
import { expandOccurrences, monthGrid, weekDays } from '../utils/date';

export function CalendarPage() {
  const { calendars, events, rescheduleEvent } = useWorkspace();
  const { user, updateProfile } = useSession();
  const weekStartsOn = user?.weekStartsOn ?? 1;
  const timeZone = user?.timeZone ?? 'UTC';

  const STORAGE_KEY = 'cove_calendar_view';
  const [view, setView] = useState<CalendarViewMode>(() => {
    const saved = localStorage.getItem(STORAGE_KEY) as CalendarViewMode | null;
    return (saved === 'day' || saved === 'week' || saved === 'month') ? saved : 'month';
  });

  const handleViewChange = (next: CalendarViewMode) => {
    setView(next);
    localStorage.setItem(STORAGE_KEY, next);
  };
  const [anchor, setAnchor] = useState(() => new Date());
  const [dialog, setDialog] = useState<{ open: boolean; event: CalendarEvent | null; start: Date; }>({
    open: false,
    event: null,
    start: new Date()
  });

  const days = useMemo(() => {
    if (view === 'day') return [startOfDay(anchor)];
    if (view === 'week') return weekDays(anchor, weekStartsOn);
    return monthGrid(anchor, weekStartsOn);
  }, [view, anchor, weekStartsOn]);

  const occurrences = useMemo(() => {
    const visible = new Set(calendars.filter((c) => c.visible).map((c) => c.id));
    return expandOccurrences(
      events.filter((event) => visible.has(event.calendarId)),
      startOfDay(days[0]),
      endOfDay(days[days.length - 1]),
      timeZone
    );
  }, [calendars, events, days, timeZone]);

  const step = (direction: -1 | 1) => {
    setAnchor((prev) => {
      if (view === 'day') return addDays(prev, direction);
      if (view === 'week') return addDays(prev, direction * 7);
      return addMonths(prev, direction);
    });
  };

  const openEvent = (occ: EventOccurrence) =>
    setDialog({ open: true, event: occ.event, start: occ.start });

  const createAt = (date: Date) => setDialog({ open: true, event: null, start: date });

  const newEvent = () => {
    const start = new Date(anchor);
    start.setHours(new Date().getHours() + 1, 0, 0, 0);
    setDialog({ open: true, event: null, start });
  };

  return (
    <div className="mx-auto w-full max-w-[1500px]">
      <PageHeader
        title="Calendar"
        description="Day, week and month views with recurring events, reminders and time zones." />


      <div className="mb-4">
        <CalendarToolbar
          anchor={anchor}
          view={view}
          weekStartsOn={weekStartsOn}
          timeZone={timeZone}
          onView={handleViewChange}
          onStep={step}
          onToday={() => setAnchor(new Date())}
          onCreate={newEvent} />

      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_264px]">
        <div className="min-w-0">
          {view === 'month' ?
            <MonthView
              anchor={anchor}
              weekStartsOn={weekStartsOn}
              occurrences={occurrences}
              calendars={calendars}
              onOpenEvent={openEvent}
              onCreateAt={createAt}
              onReschedule={rescheduleEvent} /> :


            <TimeGridView
              days={days}
              occurrences={occurrences}
              calendars={calendars}
              onOpenEvent={openEvent}
              onCreateAt={createAt}
              onReschedule={rescheduleEvent} />

          }
          <p className="mt-2 text-[12px] text-ink-subtle">
            Drag an event to another slot to reschedule it. Click an empty slot to add one.
          </p>
        </div>

        <CalendarRail
          timeZone={timeZone}
          onTimeZoneChange={(zone) => updateProfile({ timeZone: zone })} />

      </div>

      <EventDialog
        open={dialog.open}
        event={dialog.event}
        defaultStart={dialog.start}
        defaultZone={timeZone}
        onClose={() => setDialog((prev) => ({ ...prev, open: false }))} />

    </div>);

}