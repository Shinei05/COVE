import type { Bookmark, BookmarkGroup } from '../types/bookmarks';
import { faviconFor } from '../utils/url';
import { at } from '../utils/seedTime';

export const seedBookmarkGroups: BookmarkGroup[] = [
{ id: 'grp_inspiration', name: 'Design inspiration' },
{ id: 'grp_tools', name: 'Dev tools' },
{ id: 'grp_reading', name: 'Reading list' }];


interface Seed {
  id: string;
  groupId: string;
  url: string;
  title: string;
  autoTitle: string;
  customTitle: boolean;
  note: string;
  addedAt: string;
}

const seeds: Seed[] = [
{
  id: 'bm_mobbin',
  groupId: 'grp_inspiration',
  url: 'https://mobbin.com/browse/web/apps',
  title: 'Mobbin — real product screenshots',
  autoTitle: 'Apps — Mobbin',
  customTitle: true,
  note: 'Filter by "onboarding" before the next review.',
  addedAt: at(-1, '21:10')
},
{
  id: 'bm_refactoring',
  groupId: 'grp_inspiration',
  url: 'https://www.refactoringui.com',
  title: 'Refactoring UI',
  autoTitle: 'Refactoring UI',
  customTitle: false,
  note: '',
  addedAt: at(-4, '10:05')
},
{
  id: 'bm_typewolf',
  groupId: 'grp_inspiration',
  url: 'https://www.typewolf.com/site-of-the-day',
  title: 'Typewolf — site of the day',
  autoTitle: 'Site Of The Day — Typewolf',
  customTitle: true,
  note: 'Type pairings for the marketing site.',
  addedAt: at(-8, '09:00')
},
{
  id: 'bm_tailwind',
  groupId: 'grp_tools',
  url: 'https://tailwindcss.com/docs/theme',
  title: 'Tailwind theme reference',
  autoTitle: 'Theme — Tailwind CSS',
  customTitle: true,
  note: '',
  addedAt: at(-6, '13:40')
},
{
  id: 'bm_datefns',
  groupId: 'grp_tools',
  url: 'https://date-fns.org/docs/Getting-Started',
  title: 'Getting Started — Date Fns',
  autoTitle: 'Getting Started — Date Fns',
  customTitle: false,
  note: 'Recurrence maths lives here.',
  addedAt: at(-10, '15:00')
},
{
  id: 'bm_caniuse',
  groupId: 'grp_tools',
  url: 'https://caniuse.com',
  title: 'Caniuse',
  autoTitle: 'Caniuse',
  customTitle: false,
  note: '',
  addedAt: at(-13, '11:20')
},
{
  id: 'bm_wcag',
  groupId: 'grp_tools',
  url: 'https://www.w3.org/WAI/WCAG22/quickref',
  title: 'WCAG 2.2 quick reference',
  autoTitle: 'Quickref — W3',
  customTitle: true,
  note: 'Contrast checks for the dark themes.',
  addedAt: at(-2, '16:45')
},
{
  id: 'bm_shapeup',
  groupId: 'grp_reading',
  url: 'https://basecamp.com/shapeup',
  title: 'Shape Up',
  autoTitle: 'Shapeup — Basecamp',
  customTitle: true,
  note: 'Chapter 5 for the planning workshop.',
  addedAt: at(-5, '22:00')
},
{
  id: 'bm_nielsen',
  groupId: 'grp_reading',
  url: 'https://www.nngroup.com/articles/progressive-disclosure',
  title: 'Progressive disclosure — NN/g',
  autoTitle: 'Progressive Disclosure — Nngroup',
  customTitle: true,
  note: '',
  addedAt: at(-7, '20:30')
}];


export const seedBookmarks: Bookmark[] = seeds.map((seed) => ({
  ...seed,
  favicon: faviconFor(seed.url)
}));