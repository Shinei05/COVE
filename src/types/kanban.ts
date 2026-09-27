export interface BoardLabel {
  id: string;
  name: string;
  color: string;
}

export interface BoardColumn {
  id: string;
  title: string;
}

export interface CardAttachment {
  id: string;
  name: string;
  size: number;
  /** Object URL when uploaded during the session, otherwise empty. */
  url: string;
}

export interface CardChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface CardChecklist {
  id: string;
  title: string;
  items: CardChecklistItem[];
}

export interface KanbanCard {
  position?: number;
  id: string;
  boardId: string;
  columnId: string;
  title: string;
  description: string;
  /** A card accent color; null means no color. */
  color?: string | null;
  /** Only edited in the card edit view. */
  checklists?: CardChecklist[];
  /** yyyy-MM-dd */
  dueDate: string | null;
  labelIds: string[];
  attachments: CardAttachment[];
  /** Opt-in link to a calendar event. */
  linkedEventId: string | null;
  createdAt: string;
  completed: boolean;
}

export interface Board {
  id: string;
  name: string;
  description: string;
  starred?: boolean;
  columns: BoardColumn[];
  labels: BoardLabel[];
}
