import type { LibraryDocument, LibraryShelf } from '../types/library';
import { at } from '../utils/seedTime';

export const seedShelves: LibraryShelf[] = [
{ id: 'shelf_contracts', name: 'Contracts', description: 'Signed agreements and statements of work.' },
{ id: 'shelf_specs', name: 'Design specs', description: 'Handoff documents and redlines.' },
{ id: 'shelf_finance', name: 'Finance', description: 'Invoices, statements and receipts.' },
{ id: 'shelf_reference', name: 'Reference', description: 'Things worth keeping around.' }];


export const seedDocuments: LibraryDocument[] = [
{
  id: 'doc_sow',
  shelfId: 'shelf_contracts',
  name: 'Nordwind — statement of work.pdf',
  ext: 'pdf',
  size: 1_840_000,
  uploadedAt: at(-5, '10:12'),
  url: '',
  starred: true
},
{
  id: 'doc_nda',
  shelfId: 'shelf_contracts',
  name: 'Mutual NDA (countersigned).pdf',
  ext: 'pdf',
  size: 620_000,
  uploadedAt: at(-21, '09:00'),
  url: '',
  starred: false
},
{
  id: 'doc_contract',
  shelfId: 'shelf_contracts',
  name: 'Contractor agreement 2026.docx',
  ext: 'docx',
  size: 96_400,
  uploadedAt: at(-40, '14:30'),
  url: '',
  starred: false
},
{
  id: 'doc_redlines',
  shelfId: 'shelf_specs',
  name: 'Dashboard redlines v4.pdf',
  ext: 'pdf',
  size: 3_420_000,
  uploadedAt: at(-2, '16:40'),
  url: '',
  starred: true
},
{
  id: 'doc_tokens',
  shelfId: 'shelf_specs',
  name: 'Theme token matrix.xlsx',
  ext: 'xlsx',
  size: 148_000,
  uploadedAt: at(-3, '11:05'),
  url: '',
  starred: false
},
{
  id: 'doc_copy',
  shelfId: 'shelf_specs',
  name: 'Onboarding copy deck.pptx',
  ext: 'pptx',
  size: 5_120_000,
  uploadedAt: at(-4, '18:20'),
  url: '',
  starred: false
},
{
  id: 'doc_invoice',
  shelfId: 'shelf_finance',
  name: 'Invoice 0042 — September.pdf',
  ext: 'pdf',
  size: 88_000,
  uploadedAt: at(-1, '08:10'),
  url: '',
  starred: false
},
{
  id: 'doc_statement',
  shelfId: 'shelf_finance',
  name: 'Q3 statement.csv',
  ext: 'csv',
  size: 24_600,
  uploadedAt: at(-9, '12:00'),
  url: '',
  starred: false
},
{
  id: 'doc_receipts',
  shelfId: 'shelf_finance',
  name: 'Receipts — Q3.zip',
  ext: 'zip',
  size: 12_800_000,
  uploadedAt: at(-9, '12:04'),
  url: '',
  starred: false
},
{
  id: 'doc_research',
  shelfId: 'shelf_reference',
  name: 'Interview transcripts.docx',
  ext: 'docx',
  size: 412_000,
  uploadedAt: at(-6, '15:15'),
  url: '',
  starred: false
},
{
  id: 'doc_notes',
  shelfId: 'shelf_reference',
  name: 'Accessibility checklist.md',
  ext: 'md',
  size: 9_800,
  uploadedAt: at(-12, '09:30'),
  url: '',
  starred: true
}];