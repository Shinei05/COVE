import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { format, isSameDay } from 'date-fns';
import {
  ArrowUpRightIcon,
  CalendarIcon,
  CheckSquareIcon,
  FlameIcon,
  KanbanSquareIcon,
  LayersIcon,
} from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { useSession } from '../../contexts/SessionContext';
import {
  type ActivityCategory,
  type DayActivity,
  buildActivityGrid,
  buildWorkspaceActivities,
  getActivityDateRange,
} from '../../utils/activityTracker';
import { cn } from '../../utils/cn';

interface ActivityCalendarProps {
  className?: string;
}

type TimeRangeOption = 3 | 6 | 12;

export function ActivityCalendar({ className }: ActivityCalendarProps) {
  const { events, calendars, cards, boards, notes } = useWorkspace();
  const { user } = useSession();
  const weekStartsOn = (user?.weekStartsOn ?? 1) as 0 | 1;
  const userId = user?.id ?? 'guest';

  const [categoryFilter, setCategoryFilter] = useState<'all' | ActivityCategory>('all');
  const [monthsCount, setMonthsCount] = useState<TimeRangeOption>(12);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [liveTrigger, setLiveTrigger] = useState(0);
  const calendarScrollRef = useRef<HTMLDivElement>(null);
  const today = useMemo(() => new Date(), []);

  // Listen to live accomplishment notifications
  useEffect(() => {
    const handleUpdate = () => setLiveTrigger((prev) => prev + 1);
    window.addEventListener('cove:activity-updated', handleUpdate);
    return () => window.removeEventListener('cove:activity-updated', handleUpdate);
  }, []);

  const timeZone = user?.timeZone ?? 'UTC';

  // Compute all activities from workspace + stored logs
  const allActivities = useMemo(() => {
    return buildWorkspaceActivities({
      userId,
      timeZone,
      events,
      calendars,
      cards,
      boards,
      notes,
      version: liveTrigger,
    });
  }, [userId, timeZone, events, calendars, cards, boards, notes, liveTrigger]);

  // Compute date range
  const { startDate, endDate } = useMemo(() => {
    return getActivityDateRange(monthsCount, today);
  }, [monthsCount, today]);

  // Generate grid structure
  const { weeks, monthHeaders, stats } = useMemo(() => {
    return buildActivityGrid({
      activities: allActivities,
      startDate,
      endDate,
      statsEndDate: today,
      categoryFilter,
      weekStartsOn,
    });
  }, [allActivities, startDate, endDate, today, categoryFilter, weekStartsOn]);


  // Day of week labels based on weekStartsOn
  const dayLabels = useMemo(() => {
    // 0 = Sunday, 1 = Monday
    if (weekStartsOn === 1) {
      return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    }
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  }, [weekStartsOn]);

  // Color generator for day square based on level and category
  const getCellClasses = (day: DayActivity): string => {
    if (day.total === 0) {
      return 'bg-sunken border-line/60 hover:border-line-strong';
    }

    const cat = categoryFilter === 'all' ? day.dominantCategory || 'calendar' : categoryFilter;

    // Calendar styling (Solid Blue shades: 200 -> 400 -> 600 -> 900)
    if (cat === 'calendar') {
      if (day.intensityLevel === 1) return 'bg-blue-200 border-blue-300 hover:brightness-95';
      if (day.intensityLevel === 2) return 'bg-blue-400 border-blue-500 hover:brightness-95';
      if (day.intensityLevel === 3) return 'bg-blue-600 border-blue-700 text-white hover:brightness-95';
      return 'bg-blue-900 border-blue-950 text-white hover:brightness-110';
    }

    // Kanban styling (Solid Purple shades: 200 -> 400 -> 600 -> 900)
    if (cat === 'kanban') {
      if (day.intensityLevel === 1) return 'bg-purple-200 border-purple-300 hover:brightness-95';
      if (day.intensityLevel === 2) return 'bg-purple-400 border-purple-500 hover:brightness-95';
      if (day.intensityLevel === 3) return 'bg-purple-600 border-purple-700 text-white hover:brightness-95';
      return 'bg-purple-900 border-purple-950 text-white hover:brightness-110';
    }

    // Checklist styling (Solid Emerald shades: 200 -> 400 -> 600 -> 900)
    if (cat === 'checklist') {
      if (day.intensityLevel === 1) return 'bg-emerald-200 border-emerald-300 hover:brightness-95';
      if (day.intensityLevel === 2) return 'bg-emerald-400 border-emerald-500 hover:brightness-95';
      if (day.intensityLevel === 3) return 'bg-emerald-600 border-emerald-700 text-white hover:brightness-95';
      return 'bg-emerald-900 border-emerald-950 text-white hover:brightness-110';
    }

    // Default fallback (Solid Blue shades)
    if (day.intensityLevel === 1) return 'bg-blue-200 border-blue-300 hover:brightness-95';
    if (day.intensityLevel === 2) return 'bg-blue-400 border-blue-500 hover:brightness-95';
    if (day.intensityLevel === 3) return 'bg-blue-600 border-blue-700 text-white hover:brightness-95';
    return 'bg-blue-900 border-blue-950 text-white hover:brightness-110';
  };

  const getLegendClasses = (level: 0 | 1 | 2 | 3 | 4): string => {
    if (level === 0) return 'border-line/70 bg-sunken';
    const cat = categoryFilter === 'all' ? 'calendar' : categoryFilter;

    if (cat === 'calendar') {
      if (level === 1) return 'bg-blue-200 border-blue-300';
      if (level === 2) return 'bg-blue-400 border-blue-500';
      if (level === 3) return 'bg-blue-600 border-blue-700';
      return 'bg-blue-900 border-blue-950';
    }
    if (cat === 'kanban') {
      if (level === 1) return 'bg-purple-200 border-purple-300';
      if (level === 2) return 'bg-purple-400 border-purple-500';
      if (level === 3) return 'bg-purple-600 border-purple-700';
      return 'bg-purple-900 border-purple-950';
    }
    if (cat === 'checklist') {
      if (level === 1) return 'bg-emerald-200 border-emerald-300';
      if (level === 2) return 'bg-emerald-400 border-emerald-500';
      if (level === 3) return 'bg-emerald-600 border-emerald-700';
      return 'bg-emerald-900 border-emerald-950';
    }
    if (level === 1) return 'bg-blue-200 border-blue-300';
    if (level === 2) return 'bg-blue-400 border-blue-500';
    if (level === 3) return 'bg-blue-600 border-blue-700';
    return 'bg-blue-900 border-blue-950';
  };

  const days = weeks.flat();
  const todayKey = format(today, 'yyyy-MM-dd');
  const startKey = format(startDate, 'yyyy-MM-dd');
  const latestActivityDay = [...days].reverse().find((day) => day.total > 0 && day.date >= startKey && day.date <= todayKey) ?? null;
  const focusDay = latestActivityDay ?? days.find((day) => day.date === todayKey) ?? days[days.length - 1];
  const activeInspectDay = (selectedDate ? days.find((day) => day.date === selectedDate) : null) ?? latestActivityDay;

  useLayoutEffect(() => {
    const viewport = calendarScrollRef.current;
    if (!viewport || !focusDay) return;
    const cell = viewport.querySelector<HTMLElement>(`[data-activity-date="${focusDay.date}"]`);
    if (!cell) return;
    viewport.scrollLeft += cell.getBoundingClientRect().right - viewport.getBoundingClientRect().right + 24;
  }, [focusDay?.date, monthsCount]);

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {/* ── Top Bar: Title & Controls ────────────────────────────────────────── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-[14px] font-semibold text-ink">Productivity Activity</h2>
            {stats.currentStreak > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-warn/30 bg-warn-soft px-2 py-0.5 text-[11px] font-medium text-warn">
                <FlameIcon className="h-3 w-3 fill-current text-warn" />
                {stats.currentStreak} day streak
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[12.5px] text-ink-muted">
            Daily record of calendar events attended, cards finished, and checklists completed.
          </p>
        </div>

        {/* Time range selector */}
        <div className="flex items-center gap-1 rounded-lg border border-line bg-sunken p-0.5 self-start sm:self-auto">
          {([12, 6, 3] as TimeRangeOption[]).map((range) => (
            <button
              key={range}
              type="button"
              onClick={() => { setMonthsCount(range); setSelectedDate(null); }}
              className={cn(
                'rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors duration-150',
                monthsCount === range
                  ? 'border border-line bg-surface text-ink shadow-soft'
                  : 'text-ink-muted hover:text-ink'
              )}
            >
              {range === 12 ? 'Jan–Dec' : `${range}M`}
            </button>
          ))}
        </div>
      </div>

      {/* ── Category Filter Pills ───────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-line pb-3">
        <button
          type="button"
          onClick={() => setCategoryFilter('all')}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12.5px] font-medium transition-colors duration-150',
            categoryFilter === 'all'
              ? 'border-accent bg-accent-soft text-accent font-semibold'
              : 'border-transparent text-ink-muted hover:bg-surface-alt hover:text-ink'
          )}
        >
          <LayersIcon className="h-3.5 w-3.5" />
          All Accomplishments
          <span className="ml-1 rounded-md bg-sunken px-1.5 py-0.2 text-[10.5px] font-semibold text-ink">
            {stats.totalAccomplishments}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setCategoryFilter('calendar')}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12.5px] font-medium transition-colors duration-150',
            categoryFilter === 'calendar'
              ? 'border-blue-400 bg-blue-100 text-blue-900 font-semibold'
              : 'border-transparent text-ink-muted hover:bg-surface-alt hover:text-ink'
          )}
        >
          <span className="h-2 w-2 rounded-full bg-blue-600" />
          Calendar Events
          <span className="ml-1 rounded-md bg-sunken px-1.5 py-0.2 text-[10.5px] font-semibold text-ink">
            {stats.calendarTotal}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setCategoryFilter('kanban')}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12.5px] font-medium transition-colors duration-150',
            categoryFilter === 'kanban'
              ? 'border-purple-400 bg-purple-100 text-purple-900 font-semibold'
              : 'border-transparent text-ink-muted hover:bg-surface-alt hover:text-ink'
          )}
        >
          <span className="h-2 w-2 rounded-full bg-purple-600" />
          Kanban Tasks
          <span className="ml-1 rounded-md bg-sunken px-1.5 py-0.2 text-[10.5px] font-semibold text-ink">
            {stats.kanbanTotal}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setCategoryFilter('checklist')}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12.5px] font-medium transition-colors duration-150',
            categoryFilter === 'checklist'
              ? 'border-emerald-400 bg-emerald-100 text-emerald-900 font-semibold'
              : 'border-transparent text-ink-muted hover:bg-surface-alt hover:text-ink'
          )}
        >
          <span className="h-2 w-2 rounded-full bg-emerald-600" />
          Checklists Checked
          <span className="ml-1 rounded-md bg-sunken px-1.5 py-0.2 text-[10.5px] font-semibold text-ink">
            {stats.checklistTotal}
          </span>
        </button>
      </div>

      {/* ── Summary Stats Strip ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-lg border border-line bg-surface-alt p-2.5">
          <p className="text-[11px] font-medium text-ink-subtle">Total Completed</p>
          <p className="mt-0.5 text-[18px] font-semibold tabular-nums text-ink">
            {stats.totalAccomplishments}
          </p>
          <p className="text-[10.5px] text-ink-muted">{stats.completionRateText}</p>
        </div>

        <div className="rounded-lg border border-line bg-surface-alt p-2.5">
          <p className="text-[11px] font-medium text-ink-subtle">Current Streak</p>
          <p className="mt-0.5 flex items-baseline gap-1 text-[18px] font-semibold tabular-nums text-ink">
            {stats.currentStreak}
            <span className="text-[11.5px] font-normal text-ink-muted">days</span>
          </p>
          <p className="text-[10.5px] text-ink-muted">Best: {stats.longestStreak} days</p>
        </div>

        <div className="rounded-lg border border-line bg-surface-alt p-2.5">
          <p className="text-[11px] font-medium text-ink-subtle">Active Days</p>
          <p className="mt-0.5 text-[18px] font-semibold tabular-nums text-ink">
            {stats.activeDaysCount}
          </p>
          <p className="text-[10.5px] text-ink-muted">in selected period</p>
        </div>

        <div className="rounded-lg border border-line bg-surface-alt p-2.5">
          <p className="text-[11px] font-medium text-ink-subtle">Dominant Activity</p>
          <p className="mt-0.5 truncate text-[14px] font-semibold text-ink capitalize">
            {stats.kanbanTotal >= stats.calendarTotal && stats.kanbanTotal >= stats.checklistTotal
              ? 'Kanban & Tasks'
              : stats.calendarTotal >= stats.checklistTotal
              ? 'Calendar Events'
              : 'Checklists'}
          </p>
          <p className="text-[10.5px] text-ink-muted">primary focus</p>
        </div>
      </div>

      {/* ── Heatmap Grid Container ─────────────────────────────────────────── */}
      <div className="relative rounded-xl border border-line bg-surface-alt/70 p-3 sm:p-4">
        <div ref={calendarScrollRef} className="overflow-x-auto pb-2 pt-1">
          <div className="inline-block min-w-full">
            {/* Month labels row */}
            <div className="relative mb-1.5 flex h-4 text-[10.5px] font-medium text-ink-subtle">
              <div className="w-8 shrink-0" aria-hidden="true" />
              <div className="relative flex-1">
                {monthHeaders.map((header) => (
                  <span
                    key={`${header.label}-${header.weekIndex}`}
                    className="absolute select-none"
                    style={{ left: `${header.weekIndex * 15.5}px` }}
                  >
                    {header.label}
                  </span>
                ))}
              </div>
            </div>

            {/* Grid rows */}
            <div className="flex gap-1">
              {/* Day-of-week labels */}
              <div
                className="flex w-8 shrink-0 flex-col justify-between py-0.5 text-[10px] font-medium text-ink-subtle select-none"
                aria-hidden="true"
              >
                <span>{dayLabels[1]}</span>
                <span>{dayLabels[3]}</span>
                <span>{dayLabels[5]}</span>
              </div>

              {/* Weeks columns */}
              <div className="flex gap-[3px]">
                {weeks.map((week, wIdx) => (
                  <div key={wIdx} className="flex flex-col gap-[3px]">
                    {week.map((day) => {
                      const isSelected = activeInspectDay?.date === day.date;
                      const isToday = isSameDay(day.dateObj, today);

                      return (
                        <button
                          key={day.date}
                          data-activity-date={day.date}
                          type="button"
                          tabIndex={0}
                          title={`${day.total} ${day.total === 1 ? 'accomplishment' : 'accomplishments'} on ${format(day.dateObj, 'EEE, MMM d, yyyy')}`}
                          aria-label={`${day.total} accomplishments on ${format(day.dateObj, 'MMMM d, yyyy')}`}
                          onClick={() => setSelectedDate(day.date)}
                          className={cn(
                            'h-3 w-3 rounded-[3px] border transition-transform duration-100 ease-out sm:h-[13px] sm:w-[13px]',
                            getCellClasses(day),
                            isSelected && 'ring-2 ring-accent ring-offset-1 ring-offset-surface z-10 scale-125',
                            isToday && !isSelected && 'ring-1 ring-ink-subtle'
                          )}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {/* Legend & hints */}
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 text-[11px] text-ink-muted">
              {/* Category key */}
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-blue-600" />
                  Calendar
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-purple-600" />
                  Kanban
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" />
                  Checklist
                </span>
              </div>

              {/* Intensity level scale */}
              <div className="flex items-center gap-1.5">
                <span>Less</span>
                <span className={cn('h-2.5 w-2.5 rounded-[2px] border', getLegendClasses(0))} />
                <span className={cn('h-2.5 w-2.5 rounded-[2px] border', getLegendClasses(1))} />
                <span className={cn('h-2.5 w-2.5 rounded-[2px] border', getLegendClasses(2))} />
                <span className={cn('h-2.5 w-2.5 rounded-[2px] border', getLegendClasses(3))} />
                <span className={cn('h-2.5 w-2.5 rounded-[2px] border', getLegendClasses(4))} />
                <span>More</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Day Inspector / Activity Breakdown ───────────────────────────────── */}
      <div className="rounded-xl border border-line bg-surface p-4 shadow-soft">
        {activeInspectDay ? (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
              <div className="flex items-center gap-2">
                <h3 className="text-[13.5px] font-semibold text-ink">
                  {format(activeInspectDay.dateObj, 'EEEE, MMMM d, yyyy')}
                </h3>
                {isSameDay(activeInspectDay.dateObj, today) && (
                  <span className="rounded-md bg-accent-soft px-1.5 py-0.5 text-[10.5px] font-medium text-accent">
                    Today
                  </span>
                )}
              </div>
              <span className="text-[12px] font-medium text-ink-muted">
                {activeInspectDay.total}{' '}
                {activeInspectDay.total === 1 ? 'accomplishment' : 'accomplishments'}
              </span>
            </div>

            {activeInspectDay.items.length === 0 ? (
              <div className="py-5 text-center">
                <p className="text-[12.5px] text-ink-muted">
                  No activity recorded for this day. Complete a card, checklist, or event to log progress!
                </p>
              </div>
            ) : (
              <div className="mt-3 flex flex-col divide-y divide-line/60">
                {activeInspectDay.items.map((item) => {
                  let CatIcon = CheckSquareIcon;
                  let catColor = 'text-emerald-700 bg-emerald-100 border-emerald-300';
                  let catBadge = 'Checklist';

                  if (item.category === 'calendar') {
                    CatIcon = CalendarIcon;
                    catColor = 'text-blue-700 bg-blue-100 border-blue-300';
                    catBadge = 'Calendar';
                  } else if (item.category === 'kanban') {
                    CatIcon = KanbanSquareIcon;
                    catColor = 'text-purple-700 bg-purple-100 border-purple-300';
                    catBadge = 'Kanban';
                  }

                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-1 transition-colors hover:bg-surface-alt/60 px-1 rounded-md"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={cn(
                            'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border',
                            catColor
                          )}
                        >
                          <CatIcon className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-medium text-ink">
                            {item.title}
                          </p>
                          <p className="truncate text-[11.5px] text-ink-muted">
                            <span className="font-medium text-ink-subtle">{catBadge}</span> · {item.detail}
                          </p>
                        </div>
                      </div>

                      {item.link && (
                        <Link
                          to={item.link}
                          className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-medium text-accent transition-colors hover:bg-accent-soft"
                        >
                          Open
                          <ArrowUpRightIcon className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="py-4 text-center text-[12.5px] text-ink-muted">
            Click any day on the calendar above to inspect accomplishments.
          </div>
        )}
      </div>
    </div>
  );
}
