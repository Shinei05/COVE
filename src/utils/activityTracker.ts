import {
  addDays,
  differenceInCalendarDays,
  endOfYear,
  endOfWeek,
  format,
  isAfter,
  isBefore,
  isSameDay,
  parseISO,
  startOfDay,
  startOfYear,
  startOfWeek,
  subDays,
  subMonths,
} from 'date-fns';
import type { CalendarEvent, CalendarSource } from '../types/calendar';
import type { Board, KanbanCard } from '../types/kanban';
import type { Note } from '../types/notes';
import { expandOccurrences, formatTime } from './date';

export type ActivityCategory = 'calendar' | 'kanban' | 'checklist';

export interface ActivityItem {
  id: string;
  category: ActivityCategory;
  title: string;
  detail: string;
  timestamp: string;
  date: string; // 'yyyy-MM-dd'
  link?: string;
}

export interface DayActivity {
  date: string; // 'yyyy-MM-dd'
  dateObj: Date;
  total: number;
  calendarCount: number;
  kanbanCount: number;
  checklistCount: number;
  dominantCategory: ActivityCategory | null;
  intensityLevel: 0 | 1 | 2 | 3 | 4;
  items: ActivityItem[];
}

export interface ActivityStreakStats {
  currentStreak: number;
  longestStreak: number;
  totalAccomplishments: number;
  calendarTotal: number;
  kanbanTotal: number;
  checklistTotal: number;
  activeDaysCount: number;
  completionRateText: string;
}

const STORAGE_PREFIX = 'cove_activity_log_';
const ACTIVITY_UPDATE_EVENT = 'cove:activity-updated';

/**
 * Record a live accomplishment to persistent local storage and notify listeners.
 */
export function recordAccomplishment(
  userId: string,
  entry: {
    category: ActivityCategory;
    title: string;
    detail: string;
    link?: string;
    timestamp?: string;
  }
): void {
  try {
    const key = `${STORAGE_PREFIX}${userId}`;
    const raw = localStorage.getItem(key);
    const existing: ActivityItem[] = raw ? (JSON.parse(raw) as ActivityItem[]) : [];

    const now = entry.timestamp ? parseISO(entry.timestamp) : new Date();
    const newItem: ActivityItem = {
      id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      category: entry.category,
      title: entry.title,
      detail: entry.detail,
      timestamp: now.toISOString(),
      date: format(now, 'yyyy-MM-dd'),
      link: entry.link,
    };

    const next = [newItem, ...existing].slice(0, 1000);
    localStorage.setItem(key, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(ACTIVITY_UPDATE_EVENT, { detail: newItem }));
  } catch {
    // Local storage full or unavailable
  }
}

/**
 * Retrieve user-logged accomplishments from local storage.
 */
export function getSavedAccomplishments(userId: string): ActivityItem[] {
  try {
    const key = `${STORAGE_PREFIX}${userId}`;
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as ActivityItem[]) : [];
  } catch {
    return [];
  }
}


/**
 * Derive activity entries from the current workspace objects:
 * - Past & scheduled calendar events (including recurring occurrences)
 * - Completed Kanban cards (or cards in Done/Closed columns)
 * - Done checklist items inside Kanban cards
 * - Done checklist items inside Checklist Notes
 * - Stored user activity log
 */
export function buildWorkspaceActivities(params: {
  userId: string;
  timeZone?: string;
  events: CalendarEvent[];
  calendars: CalendarSource[];
  cards: KanbanCard[];
  boards: Board[];
  notes: Note[];
  version?: number;
  now?: Date;
}): ActivityItem[] {
  const {
    userId,
    timeZone = 'UTC',
    events,
    calendars,
    cards,
    boards,
    notes,
    version = 0,
    now = new Date(),
  } = params;
  void version;
  const items: ActivityItem[] = [];

  const calendarMap = new Map(calendars.map((c) => [c.id, c.name]));
  const boardMap = new Map(boards.map((b) => [b.id, b]));

  // 1. Calendar Events (past occurrences up to today, including recurrence)
  const rangeStart = subMonths(now, 12);
  const pastOccurrences = expandOccurrences(events, rangeStart, now, timeZone);
  for (const occ of pastOccurrences) {
    const calName = calendarMap.get(occ.event.calendarId) ?? 'Calendar';
    const timePart = occ.event.allDay ? 'All day' : formatTime(occ.start);
    items.push({
      id: `ev_${occ.key}`,
      category: 'calendar',
      title: occ.event.title || 'Untitled event',
      detail: `${calName} · ${timePart}`,
      timestamp: occ.start.toISOString(),
      date: format(occ.start, 'yyyy-MM-dd'),
      link: '/calendar',
    });
  }

  // 2. Kanban cards and their checklists
  for (const card of cards) {
    const board = boardMap.get(card.boardId);
    const boardTitle = board?.name ?? 'Board';
    const column = board?.columns.find((col) => col.id === card.columnId);
    const colTitle = (column?.title ?? '').toLowerCase();

    const isDoneColumn =
      colTitle.includes('done') ||
      colTitle.includes('closed') ||
      colTitle.includes('shipped') ||
      colTitle.includes('finish') ||
      colTitle.includes('completed');

    if (card.completed || isDoneColumn) {
      let cardDateStr = format(now, 'yyyy-MM-dd');
      if (card.dueDate) {
        cardDateStr = card.dueDate;
      } else if (card.createdAt) {
        cardDateStr = card.createdAt.slice(0, 10);
      }

      items.push({
        id: `card_${card.id}`,
        category: 'kanban',
        title: card.title,
        detail: `${boardTitle} · ${column?.title ?? 'Completed'}`,
        timestamp: card.createdAt || now.toISOString(),
        date: cardDateStr,
        link: `/boards/${card.boardId}`,
      });
    }

    // Card checklists
    if (card.checklists) {
      for (const checklist of card.checklists) {
        for (const checkItem of checklist.items) {
          if (checkItem.done) {
            const itemDateStr = card.dueDate ?? (card.createdAt ? card.createdAt.slice(0, 10) : format(now, 'yyyy-MM-dd'));
            items.push({
              id: `card_chk_${card.id}_${checkItem.id}`,
              category: 'kanban',
              title: checkItem.text,
              detail: `Card: ${card.title} (${boardTitle})`,
              timestamp: card.createdAt || now.toISOString(),
              date: itemDateStr,
              link: `/boards/${card.boardId}`,
            });
          }
        }
      }
    }
  }

  // 3. Notes checklists
  for (const note of notes) {
    if (note.kind === 'checklist' && Array.isArray(note.items)) {
      const noteDateStr = note.updatedAt ? note.updatedAt.slice(0, 10) : (note.createdAt ? note.createdAt.slice(0, 10) : format(now, 'yyyy-MM-dd'));
      for (const checkItem of note.items) {
        if (checkItem.done) {
          items.push({
            id: `note_chk_${note.id}_${checkItem.id}`,
            category: 'checklist',
            title: checkItem.text,
            detail: `Note: ${note.title || 'Checklist'}`,
            timestamp: note.updatedAt || note.createdAt || now.toISOString(),
            date: noteDateStr,
            link: '/notes',
          });
        }
      }
    }
  }

  // 4. Stored user log
  const userSaved = getSavedAccomplishments(userId);
  items.push(...userSaved);

  // Deduplicate items
  const seenIds = new Set<string>();
  const uniqueItems: ActivityItem[] = [];
  for (const item of items) {
    if (!seenIds.has(item.id)) {
      seenIds.add(item.id);
      uniqueItems.push(item);
    }
  }

  return uniqueItems;
}

/**
 * Group activities into a structured DayActivity record for each day in a range.
 */
export function buildActivityGrid(params: {
  activities: ActivityItem[];
  startDate: Date;
  endDate: Date;
  statsEndDate?: Date;
  categoryFilter: 'all' | ActivityCategory;
  weekStartsOn: 0 | 1;
}): {
  weeks: DayActivity[][];
  monthHeaders: { label: string; weekIndex: number }[];
  stats: ActivityStreakStats;
  totalDays: number;
} {
  const { activities, startDate, endDate, statsEndDate, categoryFilter, weekStartsOn } = params;
  const statsCutoff = statsEndDate && isBefore(statsEndDate, endDate) ? startOfDay(statsEndDate) : startOfDay(endDate);

  // Filter activities if a specific category is requested
  const filtered =
    categoryFilter === 'all'
      ? activities
      : activities.filter((act) => act.category === categoryFilter);

  // Group by date 'yyyy-MM-dd'
  const dateMap = new Map<string, ActivityItem[]>();
  for (const item of filtered) {
    const existing = dateMap.get(item.date);
    if (existing) {
      existing.push(item);
    } else {
      dateMap.set(item.date, [item]);
    }
  }

  // Calculate full grid aligned to startOfWeek / endOfWeek
  const gridStart = startOfWeek(startDate, { weekStartsOn });
  const gridEnd = endOfWeek(endDate, { weekStartsOn });

  const totalGridDays = differenceInCalendarDays(gridEnd, gridStart) + 1;
  const weeks: DayActivity[][] = [];
  let currentWeek: DayActivity[] = [];

  const monthHeaders: { label: string; weekIndex: number }[] = [];
  let lastMonth = -1;

  let totalAccomplishments = 0;
  let calendarTotal = 0;
  let kanbanTotal = 0;
  let checklistTotal = 0;
  let activeDaysCount = 0;

  for (let i = 0; i < totalGridDays; i++) {
    const currentDay = addDays(gridStart, i);
    const dayKey = format(currentDay, 'yyyy-MM-dd');
    const dayItems = dateMap.get(dayKey) ?? [];

    const isWithinTargetRange = !isBefore(currentDay, startOfDay(startDate)) && !isAfter(currentDay, startOfDay(endDate));

    let calCount = 0;
    let kanCount = 0;
    let chkCount = 0;

    for (const item of dayItems) {
      if (item.category === 'calendar') calCount++;
      else if (item.category === 'kanban') kanCount++;
      else if (item.category === 'checklist') chkCount++;
    }

    const total = dayItems.length;

    if (isWithinTargetRange && !isAfter(currentDay, statsCutoff) && total > 0) {
      totalAccomplishments += total;
      calendarTotal += calCount;
      kanbanTotal += kanCount;
      checklistTotal += chkCount;
      activeDaysCount++;
    }

    // Determine dominant category
    let dominant: ActivityCategory | null = null;
    if (total > 0) {
      if (calCount >= kanCount && calCount >= chkCount) dominant = 'calendar';
      else if (kanCount >= calCount && kanCount >= chkCount) dominant = 'kanban';
      else dominant = 'checklist';
    }

    // Intensity level: 0 to 4
    let intensityLevel: 0 | 1 | 2 | 3 | 4 = 0;
    if (total >= 7) intensityLevel = 4;
    else if (total >= 5) intensityLevel = 3;
    else if (total >= 3) intensityLevel = 2;
    else if (total >= 1) intensityLevel = 1;

    const dayActivity: DayActivity = {
      date: dayKey,
      dateObj: currentDay,
      total,
      calendarCount: calCount,
      kanbanCount: kanCount,
      checklistCount: chkCount,
      dominantCategory: dominant,
      intensityLevel,
      items: dayItems,
    };

    currentWeek.push(dayActivity);

    // Track month headers on first occurrence of a new month
    const currentWeekIndex = weeks.length;
    const dayMonth = currentDay.getMonth();
    if (dayMonth !== lastMonth && currentDay.getDate() <= 7 && isWithinTargetRange) {
      monthHeaders.push({
        label: format(currentDay, 'MMM'),
        weekIndex: currentWeekIndex,
      });
      lastMonth = dayMonth;
    }

    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }

  if (currentWeek.length > 0) {
    weeks.push(currentWeek);
  }

  // Calculate streaks
  const { currentStreak, longestStreak } = calculateStreaks(dateMap, statsCutoff);

  const totalRangeDays = Math.max(1, differenceInCalendarDays(statsCutoff, startDate) + 1);
  const completionRatePct = Math.round((activeDaysCount / totalRangeDays) * 100);

  const stats: ActivityStreakStats = {
    currentStreak,
    longestStreak,
    totalAccomplishments,
    calendarTotal,
    kanbanTotal,
    checklistTotal,
    activeDaysCount,
    completionRateText: `${completionRatePct}% of days active`,
  };

  return {
    weeks,
    monthHeaders,
    stats,
    totalDays: totalRangeDays,
  };
}

/**
 * Calculates current streak (days counting back from today/endDate) and all-time longest streak.
 */
function calculateStreaks(
  dateMap: Map<string, ActivityItem[]>,
  endDate: Date
): { currentStreak: number; longestStreak: number } {
  let currentStreak = 0;
  let countingCurrent = true;

  let longestStreak = 0;
  let runningStreak = 0;

  const today = startOfDay(endDate);

  // Check up to 400 days in the past
  for (let d = 0; d < 400; d++) {
    const checkDay = subDays(today, d);
    const key = format(checkDay, 'yyyy-MM-dd');
    const hasActivity = (dateMap.get(key)?.length ?? 0) > 0;

    if (hasActivity) {
      runningStreak++;
      if (runningStreak > longestStreak) {
        longestStreak = runningStreak;
      }
      if (countingCurrent) {
        currentStreak++;
      }
    } else {
      // If today has no activity yet, allow checking yesterday before breaking current streak
      if (d === 0 && isSameDay(checkDay, new Date())) {
        // Today has no activity yet; streak might still be intact from yesterday
        continue;
      }
      countingCurrent = false;
      runningStreak = 0;
    }
  }

  return { currentStreak, longestStreak };
}

/**
 * Show the current calendar year for 12M; shorter ranges roll back from today.
 */
export function getActivityDateRange(monthsCount: 3 | 6 | 12, anchorDate = new Date()): {
  startDate: Date;
  endDate: Date;
} {
  if (monthsCount === 12) {
    return { startDate: startOfYear(anchorDate), endDate: endOfYear(anchorDate) };
  }
  const endDate = startOfDay(anchorDate);
  const startDate = startOfDay(subMonths(endDate, monthsCount));
  return { startDate, endDate };
}
