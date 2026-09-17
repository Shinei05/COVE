import type { CalendarEvent, CalendarSource } from '../types/calendar';
import { at } from '../utils/seedTime';

export const LOCAL_ZONE =
Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Los_Angeles';

export const seedCalendars: CalendarSource[] = [
{ id: 'cal_work', name: 'Work', color: '#2563c9', visible: true },
{ id: 'cal_personal', name: 'Personal', color: '#7a5cc4', visible: true },
{ id: 'cal_health', name: 'Health', color: '#1c7a52', visible: true },
{ id: 'cal_focus', name: 'Focus', color: '#a5661a', visible: true }];


const noRepeat = { freq: 'none', interval: 1 } as const;

export const seedEvents: CalendarEvent[] = [
{
  id: 'ev_standup',
  title: 'Team standup',
  notes: 'Quick round-up — blockers first.',
  location: 'Meet',
  calendarId: 'cal_work',
  start: at(0, '09:15'),
  end: at(0, '09:35'),
  allDay: false,
  timeZone: LOCAL_ZONE,
  recurrence: { freq: 'weekly', interval: 1, weekdays: [1, 2, 3, 4, 5], until: null },
  reminderMinutes: 5,
  linkedCardId: null
},
{
  id: 'ev_deep',
  title: 'Deep work — onboarding flow',
  notes: 'No meetings. Wireframes for step 3 and 4.',
  calendarId: 'cal_focus',
  start: at(0, '10:00'),
  end: at(0, '12:00'),
  allDay: false,
  timeZone: LOCAL_ZONE,
  recurrence: { freq: 'weekly', interval: 1, weekdays: [1, 3, 5], until: null },
  reminderMinutes: null,
  linkedCardId: null
},
{
  id: 'ev_review',
  title: 'Design review',
  notes: 'Walk through the new dashboard states.',
  location: 'Studio B',
  calendarId: 'cal_work',
  start: at(0, '13:30'),
  end: at(0, '14:30'),
  allDay: false,
  timeZone: LOCAL_ZONE,
  recurrence: noRepeat,
  reminderMinutes: 10,
  linkedCardId: null
},
{
  id: 'ev_gym',
  title: 'Strength session',
  calendarId: 'cal_health',
  start: at(0, '07:00'),
  end: at(0, '08:00'),
  allDay: false,
  timeZone: LOCAL_ZONE,
  recurrence: { freq: 'weekly', interval: 1, weekdays: [1, 3, 6], until: null },
  reminderMinutes: 30,
  linkedCardId: null
},
{
  id: 'ev_1on1',
  title: '1:1 with Priya',
  notes: 'Career goals for the next quarter.',
  calendarId: 'cal_work',
  start: at(1, '11:00'),
  end: at(1, '11:45'),
  allDay: false,
  timeZone: LOCAL_ZONE,
  recurrence: { freq: 'weekly', interval: 2, weekdays: [], until: null },
  reminderMinutes: 10,
  linkedCardId: null
},
{
  id: 'ev_kickoff',
  title: 'Client kickoff — Nordwind',
  notes: 'Scheduled in Berlin time. Cove converts it for you.',
  location: 'Zoom',
  calendarId: 'cal_work',
  start: at(2, '16:00'),
  end: at(2, '17:00'),
  allDay: false,
  timeZone: 'Europe/Berlin',
  recurrence: noRepeat,
  reminderMinutes: 60,
  linkedCardId: null
},
{
  id: 'ev_ship',
  title: 'Ship onboarding revamp',
  notes: 'Linked to the roadmap card.',
  calendarId: 'cal_work',
  start: at(3, '15:00'),
  end: at(3, '16:00'),
  allDay: false,
  timeZone: LOCAL_ZONE,
  recurrence: noRepeat,
  reminderMinutes: 30,
  linkedCardId: 'card_onboarding'
},
{
  id: 'ev_dentist',
  title: 'Dentist',
  location: '4th & Pine',
  calendarId: 'cal_health',
  start: at(5, '15:30'),
  end: at(5, '16:15'),
  allDay: false,
  timeZone: LOCAL_ZONE,
  recurrence: noRepeat,
  reminderMinutes: 1440,
  linkedCardId: null
},
{
  id: 'ev_dinner',
  title: "Mum's birthday dinner",
  calendarId: 'cal_personal',
  start: at(6, '19:00'),
  end: at(6, '21:30'),
  allDay: false,
  timeZone: LOCAL_ZONE,
  recurrence: noRepeat,
  reminderMinutes: 1440,
  linkedCardId: null
},
{
  id: 'ev_retro',
  title: 'Monthly retro',
  calendarId: 'cal_work',
  start: at(-2, '15:00'),
  end: at(-2, '16:00'),
  allDay: false,
  timeZone: LOCAL_ZONE,
  recurrence: { freq: 'monthly', interval: 1, until: null },
  reminderMinutes: 10,
  linkedCardId: null
},
{
  id: 'ev_planning',
  title: 'Quarter planning workshop',
  notes: 'Bring the roadmap board up on the big screen.',
  calendarId: 'cal_work',
  start: at(4, '09:30'),
  end: at(4, '12:00'),
  allDay: false,
  timeZone: LOCAL_ZONE,
  recurrence: noRepeat,
  reminderMinutes: 30,
  linkedCardId: null
},
{
  id: 'ev_reading',
  title: 'Reading hour',
  calendarId: 'cal_personal',
  start: at(1, '20:30'),
  end: at(1, '21:30'),
  allDay: false,
  timeZone: LOCAL_ZONE,
  recurrence: { freq: 'custom', interval: 3, unit: 'day', until: null },
  reminderMinutes: null,
  linkedCardId: null
}];