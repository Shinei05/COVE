import type { Board, KanbanCard } from '../types/kanban';
import { at, on } from '../utils/seedTime';

export const seedBoards: Board[] = [
{
  id: 'board_product',
  name: 'Product Roadmap',
  description: 'Everything in flight for the core product.',
  columns: [
  { id: 'col_backlog', title: 'Backlog' },
  { id: 'col_progress', title: 'In progress' },
  { id: 'col_review', title: 'In review' },
  { id: 'col_done', title: 'Done' }],

  labels: [
  { id: 'lbl_design', name: 'Design', color: '#7a5cc4' },
  { id: 'lbl_frontend', name: 'Frontend', color: '#2563c9' },
  { id: 'lbl_research', name: 'Research', color: '#1c7a52' },
  { id: 'lbl_urgent', name: 'Urgent', color: '#c0392f' }]

},
{
  id: 'board_life',
  name: 'Life Admin',
  description: 'The small things that pile up.',
  columns: [
  { id: 'col_todo', title: 'To do' },
  { id: 'col_doing', title: 'Doing' },
  { id: 'col_waiting', title: 'Waiting on someone' },
  { id: 'col_closed', title: 'Closed' }],

  labels: [
  { id: 'lbl_home', name: 'Home', color: '#a5661a' },
  { id: 'lbl_money', name: 'Money', color: '#1c7a52' },
  { id: 'lbl_health', name: 'Health', color: '#0f8f9e' }]

},
{
  id: 'board_launch',
  name: 'Q4 Launch',
  description: 'Marketing site and launch comms.',
  columns: [
  { id: 'col_ideas', title: 'Ideas' },
  { id: 'col_scoped', title: 'Scoped' },
  { id: 'col_building', title: 'Building' },
  { id: 'col_shipped', title: 'Shipped' }],

  labels: [
  { id: 'lbl_copy', name: 'Copy', color: '#a9502a' },
  { id: 'lbl_web', name: 'Web', color: '#2563c9' },
  { id: 'lbl_social', name: 'Social', color: '#7a5cc4' }]

}];


export const seedCards: KanbanCard[] = [
{
  id: 'card_onboarding',
  boardId: 'board_product',
  columnId: 'col_progress',
  title: 'Ship onboarding revamp',
  description: 'Four-step guided tour with skip. Ties into the new dashboard empty states.',
  dueDate: on(3),
  labelIds: ['lbl_design', 'lbl_frontend'],
  attachments: [{ id: 'att_1', name: 'onboarding-flow-v3.pdf', size: 842_000, url: '' }],
  linkedEventId: 'ev_ship',
  createdAt: at(-9, '10:00'),
  completed: false
},
{
  id: 'card_perf',
  boardId: 'board_product',
  columnId: 'col_progress',
  title: 'Cut dashboard load to under 1s',
  description: 'Defer the activity feed and memoise the stat aggregations.',
  dueDate: on(-1),
  labelIds: ['lbl_frontend', 'lbl_urgent'],
  attachments: [],
  linkedEventId: null,
  createdAt: at(-12, '09:00'),
  completed: false
},
{
  id: 'card_interviews',
  boardId: 'board_product',
  columnId: 'col_review',
  title: 'Synthesise 8 user interviews',
  description: 'Themes are clustering around "I lost track of where things live".',
  dueDate: on(0),
  labelIds: ['lbl_research'],
  attachments: [
  { id: 'att_2', name: 'interview-notes.docx', size: 210_400, url: '' },
  { id: 'att_3', name: 'affinity-map.png', size: 1_240_000, url: '' }],

  linkedEventId: null,
  createdAt: at(-6, '14:00'),
  completed: false
},
{
  id: 'card_tokens',
  boardId: 'board_product',
  columnId: 'col_backlog',
  title: 'Audit colour tokens across themes',
  description: 'Six themes now — check contrast on every surface pairing.',
  dueDate: on(7),
  labelIds: ['lbl_design'],
  attachments: [],
  linkedEventId: null,
  createdAt: at(-3, '11:00'),
  completed: false
},
{
  id: 'card_search',
  boardId: 'board_product',
  columnId: 'col_backlog',
  title: 'Global search across notes and files',
  description: 'One command palette, results grouped by area.',
  dueDate: null,
  labelIds: ['lbl_frontend', 'lbl_research'],
  attachments: [],
  linkedEventId: null,
  createdAt: at(-2, '16:20'),
  completed: false
},
{
  id: 'card_empty',
  boardId: 'board_product',
  columnId: 'col_done',
  title: 'Empty states for every page',
  description: 'Shipped with copy review from Nadia.',
  dueDate: on(-5),
  labelIds: ['lbl_design'],
  attachments: [],
  linkedEventId: null,
  createdAt: at(-20, '10:00'),
  completed: true
},
{
  id: 'card_a11y',
  boardId: 'board_product',
  columnId: 'col_done',
  title: 'Keyboard navigation pass',
  description: 'Focus rings, tab order and skip link.',
  dueDate: on(-8),
  labelIds: ['lbl_frontend'],
  attachments: [],
  linkedEventId: null,
  createdAt: at(-24, '10:00'),
  completed: true
},
{
  id: 'card_insurance',
  boardId: 'board_life',
  columnId: 'col_todo',
  title: 'Renew home insurance',
  description: 'Compare two quotes before the current policy lapses.',
  dueDate: on(2),
  labelIds: ['lbl_home', 'lbl_money'],
  attachments: [{ id: 'att_4', name: 'policy-2025.pdf', size: 512_000, url: '' }],
  linkedEventId: null,
  createdAt: at(-4, '19:00'),
  completed: false
},
{
  id: 'card_dentist',
  boardId: 'board_life',
  columnId: 'col_doing',
  title: 'Book the follow-up dentist visit',
  description: '',
  dueDate: on(5),
  labelIds: ['lbl_health'],
  attachments: [],
  linkedEventId: 'ev_dentist',
  createdAt: at(-1, '08:30'),
  completed: false
},
{
  id: 'card_taxes',
  boardId: 'board_life',
  columnId: 'col_waiting',
  title: 'Send receipts to the accountant',
  description: 'Waiting on the Q3 statement.',
  dueDate: on(-2),
  labelIds: ['lbl_money'],
  attachments: [],
  linkedEventId: null,
  createdAt: at(-14, '12:00'),
  completed: false
},
{
  id: 'card_plants',
  boardId: 'board_life',
  columnId: 'col_closed',
  title: 'Repot the fiddle leaf',
  description: '',
  dueDate: on(-6),
  labelIds: ['lbl_home'],
  attachments: [],
  linkedEventId: null,
  createdAt: at(-18, '17:00'),
  completed: true
},
{
  id: 'card_hero',
  boardId: 'board_launch',
  columnId: 'col_scoped',
  title: 'Rewrite the hero headline',
  description: 'Lead with the "one calm place" idea rather than the feature list.',
  dueDate: on(1),
  labelIds: ['lbl_copy', 'lbl_web'],
  attachments: [],
  linkedEventId: null,
  createdAt: at(-5, '13:00'),
  completed: false
},
{
  id: 'card_pricing',
  boardId: 'board_launch',
  columnId: 'col_building',
  title: 'Pricing page comparison table',
  description: '',
  dueDate: on(4),
  labelIds: ['lbl_web'],
  attachments: [],
  linkedEventId: null,
  createdAt: at(-7, '15:00'),
  completed: false
},
{
  id: 'card_launchpost',
  boardId: 'board_launch',
  columnId: 'col_ideas',
  title: 'Launch day thread',
  description: 'Six posts, one per area of the app.',
  dueDate: null,
  labelIds: ['lbl_social', 'lbl_copy'],
  attachments: [],
  linkedEventId: null,
  createdAt: at(-2, '09:40'),
  completed: false
}];