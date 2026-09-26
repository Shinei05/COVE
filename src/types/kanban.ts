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

export interface KanbanCard {
  position?: number;
  id: string;
  boardId: string;
  columnId: string;
  title: string;
  description: string;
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
  columns: BoardColumn[];
  labels: BoardLabel[];
}
