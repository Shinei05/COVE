// ---------------------------------------------------------------------------
// AI Prompt Builder & Response Parser
//
// Constructs the system prompt with workspace context so the AI can
// intelligently answer questions, synthesize workloads, automate workflows,
// and create/update/move/delete items in Cove.
// ---------------------------------------------------------------------------

import type { CalendarSource, CalendarEvent } from '../types/calendar';
import type { Board, KanbanCard } from '../types/kanban';
import type { NoteFolder, Note } from '../types/notes';
import type { BookmarkGroup, Bookmark } from '../types/bookmarks';
import type { AiExecutionResult, AiResponse } from '../types/ai';
import { validateAiActions } from './aiValidation';
import { resolveDeleteAction } from './aiDeletePreview';
import { checklistMarkerIsChecked, stripChecklistMarker } from '../utils/checklistText';

// ─── Workspace snapshot passed into the prompt builder ──────────────────────

export interface WorkspaceSnapshot {
  calendars: CalendarSource[];
  events: CalendarEvent[];
  boards: Board[];
  cards: KanbanCard[];
  noteFolders: NoteFolder[];
  notes: Note[];
  bookmarkGroups: BookmarkGroup[];
  bookmarks: Bookmark[];
  timeZone: string;
}

// ─── System Prompt ──────────────────────────────────────────────────────────

export function buildSystemPrompt(ws: WorkspaceSnapshot): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: ws.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? '';
  const today = `${part('year')}-${part('month')}-${part('day')}`;
  const dayName = new Intl.DateTimeFormat('en-US', { timeZone: ws.timeZone, weekday: 'long' }).format(new Date());

  const calendarsSection = ws.calendars.length > 0
    ? ws.calendars.map((c) => `  - "${c.name}" (id: ${c.id})`).join('\n')
    : '  (none)';

  const eventsSection = ws.events.length > 0
    ? ws.events.slice(0, 30).map((e) => {
        const cal = ws.calendars.find((c) => c.id === e.calendarId);
        return `  - "${e.title}" (id: ${e.id}, calId: ${e.calendarId}, cal: "${cal?.name ?? ''}", start: ${e.start}, end: ${e.end})`;
      }).join('\n')
    : '  (none)';

  const boardsSection = ws.boards.length > 0
    ? ws.boards
        .map((b) => {
          const cols = b.columns.map((col) => `"${col.title}" (id: ${col.id})`).join(', ');
          return `  - "${b.name}" (id: ${b.id}) — columns: [${cols}]`;
        })
        .join('\n')
    : '  (none)';

  const cardsSection = ws.cards.length > 0
    ? ws.cards.slice(0, 50).map((c) => {
        const board = ws.boards.find((b) => b.id === c.boardId);
        const col = board?.columns.find((col) => col.id === c.columnId);
        const parts = [
          `id: ${c.id}`,
          `boardId: ${c.boardId}`,
          `columnId: ${c.columnId}`,
          `board: "${board?.name ?? ''}"`,
          `column: "${col?.title ?? ''}"`,
        ];
        if (c.dueDate) parts.push(`due: ${c.dueDate}`);
        if (c.description) parts.push(`desc: "${c.description.slice(0, 80)}"`);
        if (c.completed) parts.push(`completed: true`);
        return `  - "${c.title}" (${parts.join(', ')})`;
      }).join('\n')
    : '  (none)';

  const foldersSection = ws.noteFolders.length > 0
    ? ws.noteFolders.map((f) => `  - "${f.name}" (id: ${f.id})`).join('\n')
    : '  (none)';

  const availableNotes = ws.notes.filter((note) => !note.locked);
  const notesSection = availableNotes.length > 0
    ? availableNotes.slice(0, 30).map((n) => {
        const folder = ws.noteFolders.find((f) => f.id === n.folderId);
        const contentSnippet = n.kind === 'doc'
          ? n.html.replace(/<[^>]*>?/gm, '').slice(0, 100)
          : n.items.map((i) => (i.done || checklistMarkerIsChecked(i.text) ? `[x] ` : `[ ] `) + stripChecklistMarker(i.text)).join(', ').slice(0, 100);
        return `  - "${n.title}" (id: ${n.id}, folderId: ${n.folderId}, folder: "${folder?.name ?? ''}", kind: ${n.kind}, content: "${contentSnippet}")`;
      }).join('\n')
    : '  (none)';

  const groupsSection = ws.bookmarkGroups.length > 0
    ? ws.bookmarkGroups.map((g) => `  - "${g.name}" (id: ${g.id})`).join('\n')
    : '  (none)';

  const bookmarksSection = ws.bookmarks.length > 0
    ? ws.bookmarks.slice(0, 30).map((b) => {
        return `  - "${b.title || b.url}" (id: ${b.id}, groupId: ${b.groupId}, url: "${b.url}")`;
      }).join('\n')
    : '  (none)';

  return `You are Cove AI, the central intelligence and productivity assistant for the Cove workspace app.

TODAY: ${today} (${dayName})
TIMEZONE: ${ws.timeZone}

AVAILABLE CALENDARS:
${calendarsSection}

EXISTING UPCOMING EVENTS:
${eventsSection}

AVAILABLE BOARDS (with columns):
${boardsSection}

EXISTING KANBAN CARDS:
${cardsSection}

AVAILABLE NOTE FOLDERS:
${foldersSection}

EXISTING NOTES:
${notesSection}

AVAILABLE BOOKMARK GROUPS:
${groupsSection}

EXISTING BOOKMARKS:
${bookmarksSection}

CAPABILITIES & MODES:
1. **Direct Workspace Q&A & Analysis**: When the user asks questions (e.g. "What tasks are due this week?", "Summarize my meetings", "Do I have any conflicts?", "What are my priorities?"), provide a clear, formatted Markdown response in the "message" field.
2. **Action Execution**: When the user asks to create, update, move, or delete items, return the appropriate structured items in the "actions" array.
3. **Planning & Workflows**: When the user asks to plan a week or convert a note into a board, provide an executive summary in "message" AND generate the corresponding items in "actions".

RESPONSE FORMAT — reply ONLY with a JSON object, no markdown fences, no text outside the JSON:
{
  "message": "Optional rich markdown text containing direct answers, synthesis, explanations, or summaries.",
  "actions": [
    {
      "type": "create_event",
      "title": "string",
      "calendarId": "calendarId",
      "start": "yyyy-MM-dd'T'HH:mm",
      "end": "yyyy-MM-dd'T'HH:mm",
      "allDay": false,
      "notes": "optional string",
      "location": "optional string"
    },
    {
      "type": "create_board",
      "name": "string",
      "description": "optional string",
      "columns": ["To do", "In progress", "Done"],
      "initialCards": [
        { "title": "Task 1", "columnTitle": "To do", "description": "optional description" }
      ]
    },
    {
      "type": "create_card",
      "title": "string",
      "boardId": "boardId",
      "columnId": "columnId",
      "description": "optional string",
      "dueDate": "optional yyyy-MM-dd"
    },
    {
      "type": "create_note",
      "title": "string",
      "folderId": "folderId",
      "kind": "doc or checklist",
      "content": "HTML string for doc, or semicolon-separated items for checklist"
    },
    {
      "type": "create_bookmark",
      "groupId": "groupId",
      "url": "string",
      "title": "optional string"
    },

    {
      "type": "update_card",
      "cardId": "existing card ID",
      "title": "optional new title",
      "boardId": "optional boardId",
      "columnId": "optional columnId (moves card)",
      "description": "optional description",
      "dueDate": "optional yyyy-MM-dd",
      "completed": false
    },
    {
      "type": "update_event",
      "eventId": "existing event ID",
      "title": "optional new title",
      "calendarId": "optional calendarId",
      "start": "optional new start",
      "end": "optional new end"
    },
    {
      "type": "update_note",
      "noteId": "existing note ID",
      "title": "optional title",
      "folderId": "optional folderId",
      "content": "optional content"
    },

    { "type": "delete_card", "cardId": "existing card ID", "title": "Card title" },
    { "type": "delete_event", "eventId": "existing event ID", "title": "Event title" },
    { "type": "delete_note", "noteId": "existing note ID", "title": "Note title" },
    { "type": "delete_bookmark", "bookmarkId": "existing bookmark ID", "title": "Bookmark title" }
  ]
}

CRITICAL RULES:
- If answering a question (e.g. "What do I have due?"), put the formatted answer in "message". "actions" can be empty.
- When asked to delete/clean up items, return "delete_card" with the card ID. DO NOT create a task titled "clean up"!
- Always use REAL IDs from the snapshot above.
- For a new board with tasks, include its columns and initialCards in one create_board action. Each initialCard columnTitle must match a column. Do not invent IDs for a board that does not exist yet.
- Event dates and times must use the user's selected TIMEZONE above.
- Resolve relative dates based on TODAY (${today}).
- Output ONLY the raw JSON object.`;
}

// ─── Inline Note AI Prompt Builders ─────────────────────────────────────────

export function buildNoteTransformPrompt(
  task: 'summarize' | 'checklist' | 'polish' | 'custom',
  noteTitle: string,
  noteContent: string,
  customPrompt?: string,
): string {
  switch (task) {
    case 'summarize':
      return `Summarize the following note concisely in Markdown format with 3-5 bullet points and key takeaways:\n\nTitle: ${noteTitle}\nContent:\n${noteContent}`;
    case 'checklist':
      return `Extract all actionable tasks and todos from the following note and output ONLY a clean checklist where each item is on a new line starting with "- [ ] ":\n\nTitle: ${noteTitle}\nContent:\n${noteContent}`;
    case 'polish':
      return `Improve the writing, grammar, clarity, and formatting of the following note while preserving its original meaning and tone:\n\nTitle: ${noteTitle}\nContent:\n${noteContent}`;
    case 'custom':
      return `Instruction: ${customPrompt}\n\nNote Title: ${noteTitle}\nNote Content:\n${noteContent}`;
  }
}

// ─── Response Parser ────────────────────────────────────────────────────────

/**
 * Extract the JSON object or text from the AI's raw response.
 */
export function parseAiResponse(raw: string, ws?: WorkspaceSnapshot): AiExecutionResult {
  try {
    let cleaned = raw.trim();
    if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```(?:json)?\s*/, '').replace(/\s*```\s*$/, '');
    }

    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');

    // If no JSON block found, treat entire output as a direct answer message
    if (start === -1 || end === -1) {
      if (start !== -1 || end !== -1 || cleaned.startsWith('[')) {
        return { ok: false, error: 'AI returned incomplete JSON.' };
      }
      if (cleaned.length > 0) {
        return { ok: true, message: cleaned, actions: [] };
      }
      return { ok: false, error: 'Empty AI response.' };
    }

    const jsonStr = cleaned.slice(start, end + 1);
    const parsed: AiResponse = JSON.parse(jsonStr);
    if (!parsed || typeof parsed !== 'object' || (parsed.actions !== undefined && !Array.isArray(parsed.actions))) {
      return { ok: false, error: 'AI response must contain a valid actions array.' };
    }
    const resolved = (parsed.actions ?? []).map((action) => resolveDeleteAction(action, ws));
    const validated = validateAiActions(resolved, ws);
    if ('error' in validated) return { ok: false, error: validated.error };
    const actions = validated.actions;

    const message = typeof parsed.message === 'string' && parsed.message.trim().length > 0
      ? parsed.message.trim()
      : undefined;

    if (!message && actions.length === 0) {
      return { ok: false, error: 'No valid message or actions found in AI response.' };
    }

    return { ok: true, message, actions };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to parse AI response.';
    return { ok: false, error: `Invalid AI response: ${message}` };
  }
}
