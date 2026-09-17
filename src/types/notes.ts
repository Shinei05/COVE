export interface NoteFolder {
  id: string;
  name: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export type NoteKind = 'doc' | 'checklist';

export interface Note {
  id: string;
  folderId: string;
  title: string;
  kind: NoteKind;
  /** Rich text HTML — used when kind === 'doc'. */
  html: string;
  /** Used when kind === 'checklist'. */
  items: ChecklistItem[];
  /** Passcode protection, opt-in per note. */
  locked: boolean;
  passcode: string | null;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}