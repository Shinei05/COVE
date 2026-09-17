import {
  BookmarkIcon,
  CalendarIcon,
  KanbanSquareIcon,
  LayoutDashboardIcon,
  LibraryIcon,
  NotebookPenIcon,
  type LucideIcon } from
'lucide-react';

export interface OnboardingStep {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  icon: LucideIcon;
  highlights: string[];
}

export const onboardingSteps: OnboardingStep[] = [
{
  id: 'dashboard',
  eyebrow: 'Start here',
  title: 'One home for the whole day',
  body: 'The dashboard pulls together what is due, what is overdue and what is coming next — from your calendar and every board at once.',
  icon: LayoutDashboardIcon,
  highlights: ['Live counts for today and overdue', 'A single prioritised “up next” list']
},
{
  id: 'calendar',
  eyebrow: 'Plan',
  title: 'A calendar that handles real life',
  body: 'Day, week and month views with recurring events, reminders and time zones. Drag an event to a new slot to reschedule it.',
  icon: CalendarIcon,
  highlights: ['Colour-coded calendars for Work, Personal and Health', 'Daily, weekly, monthly or custom repeats']
},
{
  id: 'boards',
  eyebrow: 'Do',
  title: 'Boards for every project',
  body: 'Create as many boards as you need, name your own columns, and drag cards across them as work moves.',
  icon: KanbanSquareIcon,
  highlights: ['Due dates, labels and attachments per card', 'Optionally link a card to a calendar event']
},
{
  id: 'notes',
  eyebrow: 'Think',
  title: 'Notes and checklists, organised',
  body: 'Write rich text that keeps its formatting when you paste it in, or switch to a checklist. Group notes into folders and lock the private ones.',
  icon: NotebookPenIcon,
  highlights: ['Passcode protection per note', 'Folders that mirror how you think']
},
{
  id: 'saved',
  eyebrow: 'Keep',
  title: 'Links and files in their own corner',
  body: 'Paste a URL and Cove fetches the title and icon straight away — rename it to whatever makes sense to you. Documents get shelves of their own.',
  icon: BookmarkIcon,
  highlights: ['Custom titles that override the fetched one', 'PDF, DOCX, XLSX and more in the library']
},
{
  id: 'ready',
  eyebrow: 'Make it yours',
  title: 'Six themes, three light and three dark',
  body: 'Pick the one that suits your room. You can change it any time from Settings, along with your profile and password.',
  icon: LibraryIcon,
  highlights: ['Harbor, Sand and Sage for daylight', 'Midnight, Plum and Deep Sea after dark']
}];