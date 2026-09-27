import { useEffect, useRef, useState } from 'react';
import { format, parseISO } from 'date-fns';
import {
  LockIcon,
  LockOpenIcon,
  PinIcon,
  Trash2Icon,
  SparklesIcon,
  Wand2Icon,
  CheckSquareIcon,
  KanbanIcon,
  MessageSquareTextIcon,
  Loader2Icon,
  PencilIcon,
} from 'lucide-react';
import type { Note, NoteFolder } from '../../types/notes';
import { RichTextEditor } from './RichTextEditor';
import { ChecklistEditor } from './ChecklistEditor';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Menu } from '../ui/Menu';
import { PromptDialog } from '../ui/PromptDialog';
import { useAi } from '../../contexts/AiContext';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { useToast } from '../../contexts/ToastContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import {
  extractPlainTextFromNote,
  markdownToHtml,
  parseChecklistItems,
} from '../../utils/aiNoteTransform';
import { cn } from '../../utils/cn';

export interface NoteEditorProps {
  note: Note;
  folders: NoteFolder[];
  unlocked: boolean;
  onUnlock: (passcode: string) => Promise<Note>;
  onRelock: () => Promise<void>;
  onPatch: (patch: Partial<Note>) => Promise<Note>;
  onProtect: () => void;
  onUnprotect: () => void;
  onDelete: () => void;
}

export function NoteEditor({
  note,
  folders,
  unlocked,
  onUnlock,
  onRelock,
  onPatch,
  onProtect,
  onUnprotect,
  onDelete,
}: NoteEditorProps) {
  const [attempt, setAttempt] = useState('');
  const [error, setError] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  // AI Assistant State
  const { isConfigured, config, runDirectPrompt } = useAi();
  const ws = useWorkspace();
  const { success, error: toastError, warning } = useToast();
  const { confirm } = useConfirm();

  const [aiMenuOpen, setAiMenuOpen] = useState(false);
  const [customPromptOpen, setCustomPromptOpen] = useState(false);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiStatus, setAiStatus] = useState<string | null>(null);
  const aiMenuRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const aiRequest = useRef<AbortController | null>(null);
  useEffect(() => () => { aiRequest.current?.abort(); }, [note.id]);
  const runNotePrompt = async (systemPrompt: string, userText: string) => {
    aiRequest.current?.abort();
    const controller = new AbortController();
    aiRequest.current = controller;
    const response = await runDirectPrompt(systemPrompt, userText, controller.signal);
    if (controller.signal.aborted) throw new DOMException('AI request was superseded.', 'AbortError');
    return response;
  };

  // Close AI dropdown on click outside or Escape
  useEffect(() => {
    if (!aiMenuOpen) return undefined;
    const onDown = (e: MouseEvent) => {
      if (aiMenuRef.current && !aiMenuRef.current.contains(e.target as Node)) {
        setAiMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAiMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [aiMenuOpen]);

  // ── AI Action Handlers ───────────────────────────────────────────────────

  const checkAiReady = async (): Promise<boolean> => {
    if (!isConfigured) {
      warning('AI Not Configured', 'Set your AI API key in Settings to use Note AI tools.');
      return false;
    }
    if (note.locked) return confirm({
      title: 'Send protected note to AI?',
      message: `This action sends the note title and content to ${config.ollamaUrl}.`,
      variant: 'info', icon: SparklesIcon, confirmLabel: 'Send to AI',
    });
    return true;
  };

  const handleSummarize = async () => {
    if (!await checkAiReady()) return;
    const text = extractPlainTextFromNote(note);
    if (!text) {
      warning('Note is empty', 'Add some text first to generate a summary.');
      return;
    }

    try {
      setIsAiLoading(true);
      setAiStatus('Summarizing...');
      const prompt = `Summarize the following note into a concise executive summary with 3-5 bullet points and key takeaways in Markdown:\n\nTitle: ${note.title}\nContent:\n${text}`;
      const response = await runNotePrompt(
        'You are Cove AI. Generate an executive summary in Markdown format.',
        prompt
      );

      const summaryHtml = markdownToHtml(response);
      const summaryBlock = `<blockquote><strong>Summary</strong><br/>${summaryHtml}</blockquote><br/>`;

      if (note.kind === 'doc') {
        await onPatch({ html: summaryBlock + (note.html || '') });
      } else {
        const newItems = parseChecklistItems(response);
        await onPatch({ items: [...newItems, ...note.items] });
      }

      success('Note summarized', 'Executive summary added to your note.');
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const msg = err instanceof Error ? err.message : 'Failed to summarize note.';
      toastError('Summarization failed', msg);
    } finally {
      setIsAiLoading(false);
      setAiStatus(null);
    }
  };

  const handleExtractChecklist = async () => {
    if (!await checkAiReady()) return;
    const text = extractPlainTextFromNote(note);
    if (!text) {
      warning('Note is empty', 'Add some text first to extract action items.');
      return;
    }

    try {
      setIsAiLoading(true);
      setAiStatus('Extracting tasks...');
      const prompt = `Extract all actionable tasks, action items, and todos from the following note. Output ONLY a clean list where every single item starts with "- [ ] ":\n\nTitle: ${note.title}\nContent:\n${text}`;
      const response = await runNotePrompt(
        'You are Cove AI. Extract tasks as a checklist. Return ONLY markdown checklist items starting with "- [ ] ".',
        prompt
      );

      const extractedItems = parseChecklistItems(response);
      if (extractedItems.length === 0) {
        warning('No action items found', 'Could not detect actionable tasks in this note.');
        return;
      }

      if (note.kind === 'checklist') {
        await onPatch({ items: [...note.items, ...extractedItems] });
      } else {
        const checklistHtml = `<h3>Action Items</h3><ul>${extractedItems
          .map((i) => `<li>[ ] ${i.text}</li>`)
          .join('')}</ul>`;
        await onPatch({
          html: note.html ? `${note.html}<br/>${checklistHtml}` : checklistHtml,
        });
      }

      success('Action items extracted', `Added ${extractedItems.length} tasks to your note.`);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const msg = err instanceof Error ? err.message : 'Failed to extract action items.';
      toastError('Extraction failed', msg);
    } finally {
      setIsAiLoading(false);
      setAiStatus(null);
    }
  };

  const handlePolish = async () => {
    if (!await checkAiReady()) return;
    const text = extractPlainTextFromNote(note);
    if (!text) {
      warning('Note is empty', 'Add some text first to polish writing.');
      return;
    }

    try {
      setIsAiLoading(true);
      setAiStatus('Polishing text...');
      const prompt = `Improve the writing, grammar, flow, and visual structure of this note while preserving its core message, facts, and tone. Output clean Markdown:\n\nTitle: ${note.title}\nContent:\n${text}`;
      const response = await runNotePrompt(
        'You are Cove AI, a master editor. Rewrite and polish the content with great clarity and formatting in Markdown.',
        prompt
      );

      if (note.kind === 'doc') {
        const polishedHtml = markdownToHtml(response);
        await onPatch({ html: polishedHtml });
      } else {
        const polishedItems = parseChecklistItems(response);
        await onPatch({ items: polishedItems });
      }

      success('Writing polished', 'Note content improved and formatted.');
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const msg = err instanceof Error ? err.message : 'Failed to polish note.';
      toastError('Polish failed', msg);
    } finally {
      setIsAiLoading(false);
      setAiStatus(null);
    }
  };

  const handleConvertToBoard = async () => {
    if (!await checkAiReady()) return;
    const text = extractPlainTextFromNote(note);
    if (!text) {
      warning('Note is empty', 'Add some text first to convert to a board.');
      return;
    }

    try {
      setIsAiLoading(true);
      setAiStatus('Creating board...');
      const prompt = `Analyze this note and generate a Kanban Project Board structure. Output ONLY a valid JSON object with:
{
  "name": "Board Name (string)",
  "description": "Board Description (string)",
  "cards": [
    { "title": "Task title", "description": "optional description" }
  ]
}
Do not include markdown fences or any other text outside the JSON object.

Title: ${note.title}
Content:
${text}`;

      const response = await runNotePrompt(
        'You are Cove AI. Return ONLY valid JSON for board creation.',
        prompt
      );

      let cleaned = response.trim();
      if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '');
      }

      const jsonStart = cleaned.indexOf('{');
      const jsonEnd = cleaned.lastIndexOf('}');
      if (jsonStart === -1 || jsonEnd === -1) {
        throw new Error('AI did not return structured board data.');
      }

      const parsed = JSON.parse(cleaned.slice(jsonStart, jsonEnd + 1));
      const boardName = parsed.name || note.title || 'Note Tasks Board';
      const boardDesc = parsed.description || `Generated from note: ${note.title || 'Untitled'}`;
      const cards: Array<{ title: string; description?: string }> = Array.isArray(parsed.cards)
        ? parsed.cards
        : [];

      const board = await ws.createBoard(boardName, boardDesc);
      const defaultColId = board.columns[0]?.id;
      if (!defaultColId) throw new Error('The saved board has no columns.');

      for (const card of cards) {
        if (card.title) {
          await ws.createCard(board.id, defaultColId, card.title, {
            description: card.description,
          });
        }
      }

      success(
        'Kanban Board created!',
        `Created board "${boardName}" with ${cards.length} task cards.`
      );
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const msg = err instanceof Error ? err.message : 'Failed to create board from note.';
      toastError('Board creation failed', msg);
    } finally {
      setIsAiLoading(false);
      setAiStatus(null);
    }
  };

  const handleCustomPrompt = async (instruction: string) => {
    if (!await checkAiReady()) return;
    const text = extractPlainTextFromNote(note);

    try {
      setIsAiLoading(true);
      setAiStatus('Applying AI...');
      const prompt = `Instruction: ${instruction}\n\nNote Title: ${note.title}\nNote Content:\n${text}`;
      const response = await runNotePrompt(
        'You are Cove AI. Execute the user instruction accurately and output your result cleanly in Markdown.',
        prompt
      );

      if (note.kind === 'doc') {
        const resultHtml = markdownToHtml(response);
        await onPatch({
          html: note.html ? `${note.html}<br/>${resultHtml}` : resultHtml,
        });
      } else {
        const resultItems = parseChecklistItems(response);
        if (resultItems.length > 0) {
          await onPatch({ items: [...note.items, ...resultItems] });
        }
      }

      success('AI update applied', 'Executed custom instruction on note.');
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const msg = err instanceof Error ? err.message : 'Failed to apply AI prompt.';
      toastError('AI Error', msg);
    } finally {
      setIsAiLoading(false);
      setAiStatus(null);
    }
  };

  if (note.locked && !unlocked) {
    return (
      <div className="flex min-h-[26rem] flex-col items-center justify-center rounded-xl border border-line bg-surface px-6 py-12 text-center shadow-card lg:min-h-0">
        <span className="grid h-11 w-11 place-items-center rounded-lg border border-warn/30 bg-warn-soft text-warn">
          <LockIcon className="h-5 w-5" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-[15px] font-semibold text-ink">{note.title || 'Protected note'}</h2>
        <p className="mt-1 max-w-xs text-[13px] leading-relaxed text-ink-muted">
          This one is passcode protected. Enter the passcode to read or edit it.
        </p>
        <form
          className="mt-4 flex w-full max-w-[16rem] flex-col gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (unlocking) return;
            setUnlocking(true);
            try {
              await onUnlock(attempt);
              setAttempt('');
              setError('');
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Could not unlock note.');
            } finally { setUnlocking(false); }
          }}
        >
          <Input
            type="password"
            value={attempt}
            autoFocus
            placeholder="Passcode"
            aria-label="Passcode"
            onChange={(e) => {
              setAttempt(e.target.value);
              setError('');
            }}
          />
          <Button variant="primary" type="submit" disabled={unlocking}>
            {unlocking ? 'Unlocking…' : 'Unlock'}
          </Button>
          {error && (
            <p role="alert" className="text-[12px] text-danger">
              {error}
            </p>
          )}
        </form>
      </div>
    );
  }

  return (
    <div className="flex min-h-[26rem] flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-card lg:min-h-0">
      <div className="group/title flex items-center gap-2 border-b border-line px-4 py-3">
        <div className="relative min-w-0 shrink overflow-hidden">
          <span aria-hidden="true" className="invisible block whitespace-pre px-1 py-1 text-[17px] font-semibold">
            {note.title || 'Untitled'}
          </span>
          <input
            ref={titleRef}
            value={note.title}
            onChange={(e) => onPatch({ title: e.target.value })}
            placeholder="Untitled"
            aria-label={note.kind === 'checklist' ? 'Checklist title' : 'Note title'}
            className="absolute inset-0 h-full w-full min-w-0 border-0 bg-transparent px-1 py-1 text-[17px] font-semibold text-ink placeholder:text-ink-subtle focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            titleRef.current?.focus();
            titleRef.current?.select();
          }}
          aria-label={note.kind === 'checklist' ? 'Edit checklist title' : 'Edit note title'}
          title={note.kind === 'checklist' ? 'Edit checklist title' : 'Edit note title'}
          className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-ink-subtle transition-opacity hover:bg-sunken hover:text-ink focus-visible:opacity-100 sm:opacity-0 sm:group-hover/title:opacity-100 sm:group-focus-within/title:opacity-100"
        >
          <PencilIcon className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <div className="min-w-0 flex-1" aria-hidden="true" />

        {/* AI Assistant Menu */}
        <div ref={aiMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setAiMenuOpen((v) => !v)}
            disabled={isAiLoading}
            aria-label="AI Note Assistant"
            title="AI Note Assistant"
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[12px] font-semibold transition-all duration-150 shadow-xs',
              isAiLoading
                ? 'border-accent/40 bg-accent-soft text-accent cursor-wait animate-pulse'
                : 'border-accent/30 bg-accent/[0.07] text-accent hover:bg-accent-soft hover:border-accent/50'
            )}
          >
            {isAiLoading ? (
              <Loader2Icon className="h-3.5 w-3.5 animate-spin text-accent" />
            ) : (
              <SparklesIcon className="h-3.5 w-3.5 text-accent" />
            )}
            <span>{isAiLoading ? aiStatus || 'AI working...' : 'AI Tools'}</span>
          </button>

          {aiMenuOpen && (
            <div
              role="menu"
              className="absolute right-0 z-30 mt-1.5 w-56 overflow-hidden rounded-xl border border-line bg-surface py-1.5 shadow-pop animate-in fade-in zoom-in-95 duration-100"
            >
              <div className="px-3 py-1.5 border-b border-line text-[10.5px] font-semibold text-ink-subtle uppercase tracking-wider">
                Note AI Assistant
              </div>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAiMenuOpen(false);
                  handleSummarize();
                }}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[12.5px] text-ink hover:bg-surface-alt transition-colors"
              >
                <Wand2Icon className="h-4 w-4 text-accent shrink-0" />
                <div>
                  <div className="font-medium">Summarize Note</div>
                  <div className="text-[11px] text-ink-muted">Add executive summary</div>
                </div>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAiMenuOpen(false);
                  handleExtractChecklist();
                }}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[12.5px] text-ink hover:bg-surface-alt transition-colors"
              >
                <CheckSquareIcon className="h-4 w-4 text-accent shrink-0" />
                <div>
                  <div className="font-medium">Extract Action Items</div>
                  <div className="text-[11px] text-ink-muted">Convert todos into checklist</div>
                </div>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAiMenuOpen(false);
                  handlePolish();
                }}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[12.5px] text-ink hover:bg-surface-alt transition-colors"
              >
                <SparklesIcon className="h-4 w-4 text-accent shrink-0" />
                <div>
                  <div className="font-medium">Improve & Polish</div>
                  <div className="text-[11px] text-ink-muted">Fix grammar & formatting</div>
                </div>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAiMenuOpen(false);
                  handleConvertToBoard();
                }}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[12.5px] text-ink hover:bg-surface-alt transition-colors"
              >
                <KanbanIcon className="h-4 w-4 text-accent shrink-0" />
                <div>
                  <div className="font-medium">Convert to Board</div>
                  <div className="text-[11px] text-ink-muted">Create Kanban & cards</div>
                </div>
              </button>
              <div className="my-1 border-t border-line" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAiMenuOpen(false);
                  setCustomPromptOpen(true);
                }}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[12.5px] text-ink hover:bg-surface-alt transition-colors"
              >
                <MessageSquareTextIcon className="h-4 w-4 text-ink-muted shrink-0" />
                <div>
                  <div className="font-medium">Custom Prompt...</div>
                  <div className="text-[11px] text-ink-muted">Custom instruction for note</div>
                </div>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => onPatch({ pinned: !note.pinned })}
          aria-pressed={note.pinned}
          aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
          title={note.pinned ? 'Unpin note' : 'Pin note'}
          className={cn(
            'grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors duration-150 ease-out',
            note.pinned ? 'bg-accent-soft text-accent' : 'text-ink-subtle hover:bg-sunken hover:text-ink'
          )}
        >
          <PinIcon className="h-4 w-4" />
        </button>
        <Menu
          label="Note options"
          items={[
            ...(note.locked ? [{ label: 'Lock now', icon: LockIcon,
              onSelect: () => { void onRelock().catch((err: unknown) => toastError('Could not lock note', err instanceof Error ? err.message : 'Save failed.')); } }] : []),
            note.locked
              ? { label: 'Remove passcode', icon: LockOpenIcon, onSelect: onUnprotect }
              : { label: 'Protect with passcode', icon: LockIcon, onSelect: onProtect },
            { label: 'Delete note', icon: Trash2Icon, onSelect: onDelete, destructive: true },
          ]}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-alt px-4 py-2">
        <Select
          value={note.folderId}
          aria-label="Folder"
          className="h-8 w-auto text-[12.5px]"
          onChange={(e) => onPatch({ folderId: e.target.value })}
        >
          {folders.map((folder) => (
            <option key={folder.id} value={folder.id}>
              {folder.name}
            </option>
          ))}
        </Select>
        <span className="text-[11.5px] text-ink-subtle">
          {note.kind === 'checklist' ? 'Checklist' : 'Rich text note'} ·{' '}
          {ws.noteSaves[note.id]?.status === 'saving' ? 'Saving…' : ws.noteSaves[note.id]?.status === 'error' ? 'Save failed — draft kept in this session' : 'Saved'}
          {' · '}{format(parseISO(note.updatedAt), 'd MMM yyyy, HH:mm')}
          {ws.noteSaves[note.id]?.status === 'error' && <button className="ml-2 text-danger underline" onClick={() => ws.retryNote(note.id)}>Retry</button>}
        </span>
        {note.locked && (
          <span className="ml-auto inline-flex items-center gap-1 rounded-md border border-warn/25 bg-warn-soft px-1.5 py-0.5 text-[11px] font-medium text-warn">
            <LockIcon className="h-3 w-3" aria-hidden="true" />
            Protected
          </span>
        )}
      </div>

      {note.kind === 'checklist' ? (
        <ChecklistEditor items={note.items} onChange={(items) => onPatch({ items })} />
      ) : (
        <RichTextEditor noteId={note.id} html={note.html} onChange={(html) => onPatch({ html })} />
      )}

      {/* Custom Prompt Dialog */}
      <PromptDialog
        open={customPromptOpen}
        title="Note AI Assistant"
        label="Custom Instruction"
        placeholder="e.g. Translate to French, Add a pros & cons section, Draft an email..."
        submitLabel="Apply with AI"
        onClose={() => setCustomPromptOpen(false)}
        onSubmit={(instruction) => handleCustomPrompt(instruction)}
      />
    </div>
  );
}
