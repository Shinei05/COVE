import type { Note, NoteFolder } from '../types/notes';
import { at } from '../utils/seedTime';

export const seedNoteFolders: NoteFolder[] = [
{ id: 'fld_work', name: 'Work' },
{ id: 'fld_personal', name: 'Personal' },
{ id: 'fld_reading', name: 'Reading' }];


export const seedNotes: Note[] = [
{
  id: 'note_kickoff',
  folderId: 'fld_work',
  title: 'Nordwind kickoff prep',
  kind: 'doc',
  html: `<h2>Nordwind kickoff</h2><p>Goal: leave the call with a <strong>signed-off scope</strong> and a named decision maker.</p><ul><li>Walk the current dashboard, then the calendar</li><li>Ask about their reporting cadence</li><li>Flag the Berlin/Pacific time difference early</li></ul><p>Open question: do they want <em>per-team</em> boards or one shared board?</p>`,
  items: [],
  locked: false,
  passcode: null,
  pinned: true,
  createdAt: at(-6, '09:00'),
  updatedAt: at(-1, '17:20')
},
{
  id: 'note_packing',
  folderId: 'fld_personal',
  title: 'Weekend trip checklist',
  kind: 'checklist',
  html: '',
  items: [
  { id: 'chk_1', text: 'Charge the camera batteries', done: true },
  { id: 'chk_2', text: 'Download the offline map', done: true },
  { id: 'chk_3', text: 'Confirm the Saturday reservation', done: false },
  { id: 'chk_4', text: 'Water the plants before leaving', done: false },
  { id: 'chk_5', text: 'Return the library books', done: false }],

  locked: false,
  passcode: null,
  pinned: true,
  createdAt: at(-3, '20:00'),
  updatedAt: at(0, '08:15')
},
{
  id: 'note_review',
  folderId: 'fld_work',
  title: 'Design review notes',
  kind: 'doc',
  html: `<p>Pasted straight from the shared doc — formatting held up.</p><h3>What landed</h3><p>The stat row reads clearly at a glance. Nobody asked what a number meant.</p><h3>What did not</h3><ol><li>Four cards of equal weight — no sense of what is urgent</li><li>Overdue items hide below the fold</li></ol><blockquote>"I want the thing I am late on to be the loudest element."</blockquote>`,
  items: [],
  locked: false,
  passcode: null,
  pinned: false,
  createdAt: at(-2, '14:30'),
  updatedAt: at(-2, '15:10')
},
{
  id: 'note_finances',
  folderId: 'fld_personal',
  title: 'Accounts & renewals',
  kind: 'doc',
  html: `<p>Passcode protected — renewal dates and account references live here.</p><ul><li>Home insurance renews next month</li><li>Domain auto-renews in March</li></ul>`,
  items: [],
  locked: true,
  passcode: '2468',
  pinned: false,
  createdAt: at(-30, '11:00'),
  updatedAt: at(-9, '11:00')
},
{
  id: 'note_reading',
  folderId: 'fld_reading',
  title: 'Reading queue',
  kind: 'checklist',
  html: '',
  items: [
  { id: 'chk_6', text: 'Shape Up — chapters 4 to 6', done: true },
  { id: 'chk_7', text: 'The Design of Everyday Things', done: false },
  { id: 'chk_8', text: 'Refactoring UI — spacing chapter again', done: false }],

  locked: false,
  passcode: null,
  pinned: false,
  createdAt: at(-11, '21:00'),
  updatedAt: at(-4, '22:10')
},
{
  id: 'note_ideas',
  folderId: 'fld_reading',
  title: 'Quotes worth keeping',
  kind: 'doc',
  html: `<blockquote>"Deciding what to leave out is the design."</blockquote><p>Applies to the dashboard. Two things above the fold, everything else one click away.</p>`,
  items: [],
  locked: false,
  passcode: null,
  pinned: false,
  createdAt: at(-15, '19:00'),
  updatedAt: at(-15, '19:20')
}];