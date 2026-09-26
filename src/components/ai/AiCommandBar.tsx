import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2Icon,
  CheckIcon,
  ArrowUpIcon,
  AlertCircleIcon,
  CircleIcon,
  CopyIcon,
  FileTextIcon,
  Loader2Icon,
  MessageSquareTextIcon,
  PlusIcon,
  ShieldCheckIcon,
  SparklesIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react';
import { useAi } from '../../contexts/AiContext';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { useSession } from '../../contexts/SessionContext';
import type { AiAction, AiActionStatus } from '../../types/ai';
import { validateAiAction } from '../../lib/aiValidation';
import { executeAiAction, type AiActionProgress } from '../../lib/aiExecution';
import { escapeHtml } from '../../utils/sanitizeHtml';
import { ApiError } from '../../lib/api';
import { AiActionCard } from './AiActionCard';
import { AiMessageContent } from './AiMessageContent';
import { actionTitle, ACTION_LABELS } from '../../lib/aiActionPresentation';
import { Button } from '../ui/Button';
import { cn } from '../../utils/cn';
import type { AiChatTurn } from '../../lib/aiChatHistory';

type Phase = 'input' | 'executing' | 'loading' | 'preview' | 'success' | 'error';

const MAX_WORDS = 1000;
const SUGGESTIONS = [
  { label: 'Plan my day', prompt: 'What should I focus on today based on my calendar and open cards?' },
  { label: 'Find overdue work', prompt: 'Which cards are overdue, and what should I prioritize?' },
  { label: 'Summarize my week', prompt: 'Summarize my upcoming events and important tasks this week.' },
];

function countWords(str: string): number {
  const trimmed = str.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

type ActionResult = { status: AiActionStatus; error?: string };

function ActionProgressList({ actions, results, workspace }: {
  actions: AiAction[];
  results: ActionResult[];
  workspace: ReturnType<typeof useWorkspace>;
}) {
  return <ol className="space-y-2">
    {actions.map((action, index) => {
      const result = results[index];
      const status = result?.status ?? 'pending';
      const Icon = status === 'success' ? CheckCircle2Icon : status === 'failed' ? AlertCircleIcon
        : status === 'saving' ? Loader2Icon : CircleIcon;
      const statusText = status === 'success' ? 'Saved' : status === 'saving' ? 'Saving'
        : status === 'failed' ? 'Failed' : status === 'skipped' ? 'Not run' : 'Waiting';
      return <li key={`${action.type}-${index}`} className="flex items-start gap-3 rounded-xl border border-line bg-surface px-3.5 py-3">
        <span className={cn('mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full',
          status === 'success' ? 'bg-ok-soft text-ok' : status === 'failed' ? 'bg-danger-soft text-danger' : 'bg-sunken text-ink-subtle')}>
          <Icon className={cn('h-4 w-4', status === 'saving' && 'animate-spin')} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-ink">{actionTitle(action, workspace)}</p>
          <p className="text-[11.5px] text-ink-muted">{ACTION_LABELS[action.type]} · {statusText}</p>
          {result?.error && <p className="mt-1 text-[11.5px] text-danger">{result.error}</p>}
        </div>
      </li>;
    })}
  </ol>;
}

function ChatHistory({ turns }: { turns: AiChatTurn[] }) {
  return <div className="mx-auto max-w-[680px] space-y-5" aria-label="AI chat history">
    {turns.map((turn) => <div key={turn.id} className="space-y-3">
      <div className="ml-auto max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-tr-md bg-accent-soft px-4 py-3 text-[13px] leading-relaxed text-ink sm:max-w-[75%]">
        {turn.prompt}
      </div>
      <div className="flex items-start gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><SparklesIcon className="h-4 w-4" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-line bg-surface px-4 py-3 shadow-soft">
          {turn.reply && <AiMessageContent text={turn.reply} />}
          {turn.actionSummaries.length > 0 && <div className={cn('text-[11.5px] text-ink-muted', turn.reply && 'mt-3 border-t border-line pt-3')}>
            <p className="font-semibold text-ink">{turn.status === 'applied' ? 'Changes applied' : turn.status === 'partial' ? 'Some changes applied' : 'Changes not applied'}</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">{turn.actionSummaries.map((summary, index) => <li key={index}>{summary}</li>)}</ul>
          </div>}
        </div>
      </div>
    </div>)}
  </div>;
}

export function AiCommandBar() {
  const {
    commandBarOpen,
    closeCommandBar,
    runPrompt,
    config,
    chatTurns,
    appendChatTurn,
    updateChatTurn,
    startNewChat,
  } = useAi();

  const ws = useWorkspace();
  const { user } = useSession();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const historyRef = useRef<HTMLDivElement>(null);
  const executing = useRef(false);
  const promptController = useRef<AbortController | null>(null);
  const requestId = useRef(0);
  const progress = useRef<Record<number, AiActionProgress>>({});

  const [phase, setPhase] = useState<Phase>('input');
  const [prompt, setPrompt] = useState('');
  const [submittedPrompt, setSubmittedPrompt] = useState('');
  const [activeTurnId, setActiveTurnId] = useState<string | null>(null);
  const [actions, setActions] = useState<AiAction[]>([]);
  const [actionResults, setActionResults] = useState<{ status: AiActionStatus; error?: string }[]>([]);
  const [actionError, setActionError] = useState(false);
  const [retryBlocked, setRetryBlocked] = useState(false);
  const [responseMessage, setResponseMessage] = useState<string | undefined>(undefined);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const [savedAsNote, setSavedAsNote] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [noteSaveError, setNoteSaveError] = useState('');

  const wordCount = useMemo(() => countWords(prompt), [prompt]);

  const adjustHeight = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, []);

  useEffect(() => {
    adjustHeight();
  }, [prompt, adjustHeight]);

  useEffect(() => {
    if (commandBarOpen) historyRef.current?.scrollTo({ top: historyRef.current.scrollHeight });
  }, [chatTurns, commandBarOpen, phase]);

  useEffect(() => {
    if (!commandBarOpen || (phase !== 'preview' && phase !== 'success')) return;
    const timer = setTimeout(() => textareaRef.current?.focus(), 0);
    return () => clearTimeout(timer);
  }, [commandBarOpen, phase]);

  const handlePromptChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    const words = val.trim() ? val.trim().split(/\s+/) : [];
    if (words.length > MAX_WORDS) {
      const truncated = words.slice(0, MAX_WORDS).join(' ');
      setPrompt(truncated);
    } else {
      setPrompt(val);
    }
  };

  // Closing the panel preserves the conversation and the current review.
  useEffect(() => {
    if (commandBarOpen) {
      setTimeout(() => {
        if (textareaRef.current && !textareaRef.current.disabled) {
          textareaRef.current.focus();
        }
      }, 120);
    } else {
      requestId.current++;
      promptController.current?.abort();
      promptController.current = null;
      setPhase((current) => current === 'loading' ? 'input' : current);
    }
  }, [commandBarOpen]);

  // ─── Submit prompt ──────────────────────────────────────────────────────────

  const handleSubmit = useCallback(async () => {
    if (!prompt.trim() || executing.current || phase === 'loading' || phase === 'executing') return;
    const currentPrompt = prompt.trim();
    if (phase === 'preview' && actions.length > 0 && activeTurnId) {
      updateChatTurn(activeTurnId, {
        status: actionResults.some((result) => result.status === 'success') ? 'partial' : 'not_applied',
      });
    }
    promptController.current?.abort();
    const controller = new AbortController();
    promptController.current = controller;
    const id = ++requestId.current;
    setPhase('loading');
    setActionError(false);
    setRetryBlocked(false);
    setSubmittedPrompt(currentPrompt);
    const result = await runPrompt(currentPrompt, controller.signal);
    if (id !== requestId.current || controller.signal.aborted) return;

    if (result.ok) {
      setActions(result.actions);
      setActionResults(result.actions.map(() => ({ status: 'pending' })));
      setResponseMessage(result.message);
      const id = crypto.randomUUID();
      setActiveTurnId(id);
      appendChatTurn({ id, prompt: currentPrompt, reply: result.message ?? '',
        actionSummaries: result.actions.map((action) => `${ACTION_LABELS[action.type]}: ${actionTitle(action, ws)}`),
        status: result.actions.length ? 'proposed' : 'answered' });
      setPrompt('');
      setPhase('preview');
    } else {
      setErrorMsg(result.error);
      setPhase('error');
    }
  }, [prompt, phase, actions.length, activeTurnId, actionResults, updateChatTurn, runPrompt, appendChatTurn, ws]);

  // ─── Edit / dismiss actions ─────────────────────────────────────────────────

  const updateAction = useCallback((index: number, updated: AiAction) => {
    const next = actions.map((action, i) => i === index ? updated : action);
    setActions(next);
    if (activeTurnId) updateChatTurn(activeTurnId, { actionSummaries: next.map((action) => `${ACTION_LABELS[action.type]}: ${actionTitle(action, ws)}`) });
  }, [actions, activeTurnId, updateChatTurn, ws]);

  const dismissAction = useCallback((index: number) => {
    const next = actions.filter((_, i) => i !== index);
    setActions(next);
    setActionResults((prev) => prev.filter((_, i) => i !== index));
    if (activeTurnId) updateChatTurn(activeTurnId, { actionSummaries: next.map((action) => `${ACTION_LABELS[action.type]}: ${actionTitle(action, ws)}`),
      ...(next.length === 0 ? { status: 'answered' } : {}) });
  }, [actions, activeTurnId, updateChatTurn, ws]);

  const resetReview = useCallback(() => {
    setActions([]);
    setActionResults([]);
    setActionError(false);
    setRetryBlocked(false);
    setResponseMessage(undefined);
    setSubmittedPrompt('');
    setActiveTurnId(null);
    setErrorMsg('');
    setNoteSaveError('');
    setSavedAsNote(false);
    progress.current = {};
    setPhase('input');
    setTimeout(() => textareaRef.current?.focus(), 0);
  }, []);

  const continueChat = useCallback(() => {
    if (activeTurnId && actions.length > 0 && actionResults.some((result) => result.status !== 'success')) {
      updateChatTurn(activeTurnId, { status: actionResults.some((result) => result.status === 'success') ? 'partial' : 'not_applied' });
    }
    resetReview();
  }, [activeTurnId, actions.length, actionResults, resetReview, updateChatTurn]);

  const handleNewChat = useCallback(() => {
    if (executing.current) return;
    requestId.current++;
    promptController.current?.abort();
    promptController.current = null;
    startNewChat();
    setPrompt('');
    resetReview();
  }, [resetReview, startNewChat]);

  useEffect(() => {
    requestId.current++;
    promptController.current?.abort();
    promptController.current = null;
    setPrompt('');
    resetReview();
  }, [user?.id, resetReview]);

  // ─── Quick Actions for Summary/Q&A ──────────────────────────────────────────

  const handleCopyText = useCallback(() => {
    if (!responseMessage) return;
    navigator.clipboard.writeText(responseMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [responseMessage]);

  const handleSaveAsNote = useCallback(async () => {
    if (!responseMessage || executing.current) return;
    const targetFolder = ws.noteFolders[0]?.id;
    if (!targetFolder) return;
    const title = submittedPrompt.slice(0, 45) || 'AI Synthesis';
    executing.current = true;
    setSavingNote(true);
    setNoteSaveError('');
    setPhase('executing');
    setActionError(false);
    try {
      await ws.createNote(targetFolder, 'doc', {
        title,
        html: `<p>${escapeHtml(responseMessage).replace(/\n\n/g, '</p><p>').replace(/\n/g, '<br/>')}</p>`,
      });
      setSavedAsNote(true);
      setPhase('preview');
      setTimeout(() => setSavedAsNote(false), 2000);
    } catch (error) {
      setNoteSaveError(error instanceof Error ? error.message : 'Could not save note.');
      setPhase('preview');
    } finally {
      executing.current = false;
      setSavingNote(false);
    }
  }, [responseMessage, submittedPrompt, ws]);

  // ─── Confirm & execute actions ─────────────────────────────────────────────

  const handleConfirm = useCallback(async () => {
    if (executing.current || retryBlocked) return;
    const snapshot = { ...ws, timeZone: user?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone };
    const remaining = actions.map((action, index) => ({ action, index }))
      .filter(({ index }) => actionResults[index]?.status !== 'success');
    for (const { action, index } of remaining) {
      const error = validateAiAction(action, snapshot);
      if (error) {
        setActionError(true);
        setErrorMsg(`Action ${index + 1}: ${error}`);
        setPhase('error');
        return;
      }
    }
    executing.current = true;
    setPhase('executing');
    let completedThisRun = false;
    for (const { action, index } of remaining) {
      setActionResults((prev) => prev.map((result, i) => i === index ? { status: 'saving' } : result));
      try {
        progress.current[index] ??= {};
        await executeAiAction(action, ws, snapshot.timeZone, progress.current[index]);
        completedThisRun = true;
        setActionResults((prev) => prev.map((result, i) => i === index ? { status: 'success' } : result));
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : 'Save failed.';
        const ambiguousCreate = action.type.startsWith('create_')
          && !(cause instanceof ApiError && cause.status < 500);
        setActionResults((prev) => prev.map((result, i) => i === index
          ? { status: 'failed', error: message }
          : i > index && result.status !== 'success' ? { status: 'skipped' } : result));
        setErrorMsg(`Action ${index + 1} failed: ${message} ${ambiguousCreate
          ? 'The save outcome is uncertain. Check the workspace before trying this create again.'
          : 'Completed actions will be skipped on retry.'}`);
        setActionError(true);
        setRetryBlocked(ambiguousCreate);
        if (activeTurnId) updateChatTurn(activeTurnId, { status: completedThisRun || actionResults.some((result) => result.status === 'success') ? 'partial' : 'proposed' });
        setPhase('error');
        executing.current = false;
        return;
      }
    }
    executing.current = false;
    if (activeTurnId) updateChatTurn(activeTurnId, { status: 'applied' });
    setPhase('success');
  }, [actions, actionResults, ws, user?.timeZone, retryBlocked, activeTurnId, updateChatTurn]);
  // ─── Keyboard handling ──────────────────────────────────────────────────────

  useEffect(() => {
    if (!commandBarOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !executing.current) closeCommandBar();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [commandBarOpen, closeCommandBar]);

  if (!commandBarOpen) return null;

  const hasDeletes = actions.some((a) => a.type.startsWith('delete_'));
  const hasUpdates = actions.some((a) => a.type.startsWith('update_'));
  const hasCreates = actions.some((a) => a.type.startsWith('create_'));

  const confirmLabel =
    hasDeletes && !hasCreates && !hasUpdates
      ? `Delete ${actions.length === 1 ? 'item' : `${actions.length} items`}`
      : hasCreates && !hasDeletes && !hasUpdates
      ? `Create ${actions.length === 1 ? 'item' : `${actions.length} items`}`
      : `Apply ${actions.length === 1 ? 'change' : `${actions.length} changes`}`;

  const composer = <div className="shrink-0 border-t border-line bg-surface-alt px-4 py-4 sm:px-6">
    <div className="rounded-2xl border border-line-strong bg-surface px-4 py-3 shadow-soft focus-within:border-accent/60 focus-within:ring-2 focus-within:ring-accent/15">
      <textarea ref={textareaRef} id="ai-command-input" rows={2} value={prompt}
        onChange={handlePromptChange}
        onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void handleSubmit(); } }}
        placeholder="Ask Cove AI anything about your workspace…"
        disabled={phase === 'loading'}
        className="max-h-[180px] min-h-[48px] w-full resize-none bg-transparent text-[13.5px] leading-relaxed text-ink placeholder:text-ink-subtle focus:outline-none disabled:opacity-60"
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="text-[10.5px] text-ink-subtle">
          {phase === 'preview' && actions.length > 0 ? 'Sending a message skips the proposed changes' : 'Enter to send · Shift + Enter for a new line'}
        </span>
        <div className="flex items-center gap-2">
          <span className={cn('text-[10.5px] tabular-nums text-ink-subtle', wordCount >= 900 && 'text-warn', wordCount >= 1000 && 'text-danger')}>
            {wordCount} / 1,000
          </span>
          <button type="button" onClick={() => { void handleSubmit(); }} disabled={!prompt.trim() || phase === 'loading'}
            aria-label="Send message"
            className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-accent-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40">
            {phase === 'loading' ? <Loader2Icon className="h-4 w-4 animate-spin" /> : <ArrowUpIcon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  </div>;

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <AnimatePresence>
      {commandBarOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6">
          <motion.div
            className="fixed inset-0 bg-black/55 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => { if (!executing.current) closeCommandBar(); }}
            aria-hidden="true"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Cove AI"
            className="relative z-10 flex max-h-[calc(100dvh-1.5rem)] w-full max-w-[820px] flex-col overflow-hidden rounded-[24px] border border-line bg-surface shadow-pop sm:max-h-[min(84vh,790px)]"
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 8 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            <header className="flex shrink-0 items-center gap-3 border-b border-line bg-surface px-5 py-4 sm:px-6">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
                <SparklesIcon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[15px] font-semibold leading-tight text-ink">Cove AI</h2>
                <p className="mt-0.5 text-[11.5px] text-ink-muted">Ask about your workspace or prepare changes</p>
              </div>
              {config.ollamaModel && <span className="hidden max-w-[150px] truncate rounded-full border border-line bg-surface-alt px-2.5 py-1 text-[10.5px] font-medium text-ink-muted sm:block" title={config.ollamaModel}>{config.ollamaModel}</span>}
              <button type="button" onClick={handleNewChat} disabled={phase === 'executing'}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-line px-2.5 text-[11.5px] font-medium text-ink-muted hover:bg-sunken hover:text-ink disabled:opacity-40">
                <PlusIcon className="h-3.5 w-3.5" aria-hidden="true" /> New chat
              </button>
              <button type="button" aria-label="Close Cove AI" onClick={() => { if (!executing.current) closeCommandBar(); }}
                disabled={phase === 'executing'}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink-subtle transition-colors hover:bg-sunken hover:text-ink disabled:opacity-40">
                <XIcon className="h-4 w-4" />
              </button>
            </header>

            {(phase === 'input' || phase === 'loading') && (
              <div className="flex min-h-0 flex-col">
                <div ref={historyRef} className="min-h-0 overflow-y-auto px-5 py-6 sm:px-8 sm:py-8">
                  {chatTurns.length > 0 && <ChatHistory turns={chatTurns} />}
                  {phase === 'input' && chatTurns.length === 0 ? (
                    <div className="mx-auto max-w-[640px] py-4 sm:py-8">
                      <span className="grid h-12 w-12 place-items-center rounded-2xl border border-accent/20 bg-accent-soft text-accent">
                        <MessageSquareTextIcon className="h-6 w-6" aria-hidden="true" />
                      </span>
                      <h3 className="mt-5 text-[22px] font-semibold tracking-tight text-ink">What can I help with?</h3>
                      <p className="mt-2 max-w-[500px] text-[13px] leading-relaxed text-ink-muted">
                        Ask a question, get a clear summary, or review changes before anything is saved.
                      </p>
                      <div className="mt-7 flex flex-wrap gap-2">
                        {SUGGESTIONS.map((suggestion) => <button key={suggestion.label} type="button"
                          onClick={() => { setPrompt(suggestion.prompt); textareaRef.current?.focus(); }}
                          className="rounded-full border border-line bg-surface-alt px-3 py-2 text-left text-[12px] font-medium text-ink-muted transition-colors hover:border-accent/35 hover:bg-accent-soft hover:text-accent">
                          {suggestion.label}
                        </button>)}
                      </div>
                    </div>
                  ) : phase === 'loading' ? (
                    <div className={cn('mx-auto max-w-[640px] space-y-6', chatTurns.length > 0 && 'mt-6')}>
                      <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-md bg-accent-soft px-4 py-3 text-[13px] leading-relaxed text-ink">
                        {submittedPrompt}
                      </div>
                      <div role="status" className="flex items-start gap-3">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><SparklesIcon className="h-4 w-4" /></span>
                        <div className="rounded-2xl rounded-tl-md border border-line bg-surface-alt px-4 py-3">
                          <div className="flex items-center gap-2 text-[12px] font-medium text-ink-muted"><Loader2Icon className="h-3.5 w-3.5 animate-spin text-accent" /> Thinking through your workspace…</div>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
                {composer}
              </div>
            )}
            {phase === 'executing' && <div className="min-h-0 overflow-y-auto bg-surface-alt px-5 py-6 sm:px-8">
              <div className="mx-auto max-w-[680px]">
                <div className="mb-5 flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><Loader2Icon className="h-5 w-5 animate-spin" /></span>
                  <div>
                    <h3 className="text-[16px] font-semibold text-ink">{savingNote ? 'Saving your note' : 'Applying your changes'}</h3>
                    <p className="mt-0.5 text-[12px] text-ink-muted">{savingNote ? 'Adding the answer to your notes…' : 'Each item is marked saved only after the workspace confirms it.'}</p>
                  </div>
                </div>
                {!savingNote && <ActionProgressList actions={actions} results={actionResults} workspace={ws} />}
              </div>
            </div>}

            {phase === 'preview' && (
              <div className="flex min-h-0 flex-col">
                <div ref={historyRef} className="min-h-0 space-y-7 overflow-y-auto bg-surface-alt px-4 py-5 sm:px-7 sm:py-6">
                  {chatTurns.length > 1 && <ChatHistory turns={chatTurns.filter((turn) => turn.id !== activeTurnId)} />}
                  <div className="ml-auto max-w-[88%] sm:max-w-[72%]">
                    <p className="mb-1.5 text-right text-[10.5px] font-medium text-ink-subtle">You asked</p>
                    <div className="whitespace-pre-wrap rounded-2xl rounded-tr-md bg-accent-soft px-4 py-3 text-[13px] leading-relaxed text-ink">{submittedPrompt}</div>
                  </div>

                  {responseMessage && <section className="flex items-start gap-3" aria-label="AI response">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><SparklesIcon className="h-4 w-4" /></span>
                    <div className="min-w-0 flex-1 overflow-hidden rounded-2xl rounded-tl-md border border-line bg-surface shadow-soft">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5">
                        <span className="text-[12px] font-semibold text-ink">Cove AI</span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button type="button" onClick={handleCopyText}
                            className="inline-flex h-7 items-center gap-1.5 rounded-lg px-2 text-[11px] font-medium text-ink-muted hover:bg-sunken hover:text-ink">
                            {copied ? <CheckIcon className="h-3.5 w-3.5 text-ok" /> : <CopyIcon className="h-3.5 w-3.5" />}
                            {copied ? 'Copied' : 'Copy'}
                          </button>
                          <button type="button" onClick={() => { void handleSaveAsNote(); }} disabled={ws.noteFolders.length === 0}
                            title={ws.noteFolders.length === 0 ? 'Create a note folder before saving' : undefined}
                            className="inline-flex h-7 items-center gap-1.5 rounded-lg px-2 text-[11px] font-medium text-ink-muted hover:bg-sunken hover:text-ink disabled:opacity-40">
                            {savedAsNote ? <CheckIcon className="h-3.5 w-3.5 text-ok" /> : <FileTextIcon className="h-3.5 w-3.5" />}
                            {savedAsNote ? 'Saved' : 'Save as note'}
                          </button>
                        </div>
                      </div>
                      <div className="px-4 py-4 sm:px-5"><AiMessageContent text={responseMessage} /></div>
                    </div>
                  </section>}

                  {noteSaveError && <p role="alert" className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-[12px] text-danger">Could not save note: {noteSaveError}</p>}

                  {actions.length > 0 && <section aria-label="Proposed workspace changes" className="pl-0 sm:pl-12">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <h3 className="text-[13px] font-semibold text-ink">Proposed changes</h3>
                      <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10.5px] font-semibold text-accent">{actions.length}</span>
                      <span className="w-full text-[11.5px] text-ink-muted sm:ml-auto sm:w-auto">Review each item before applying</span>
                    </div>
                    <div className="grid gap-2.5">
                      {actions.map((action, i) => (
                        <AiActionCard
                          key={action.type + '-' + i}
                          action={action}
                          index={i}
                          calendars={ws.calendars}
                          events={ws.events}
                          boards={ws.boards}
                          cards={ws.cards}
                          noteFolders={ws.noteFolders}
                          notes={ws.notes}
                          bookmarkGroups={ws.bookmarkGroups}
                          bookmarks={ws.bookmarks}
                          status={actionResults[i]?.status}
                          locked={actionResults[i]?.status === 'success' || Boolean(progress.current[i]?.board)}
                          defaultExpanded={actions.length <= 2}
                          onChange={updateAction}
                          onDismiss={dismissAction}
                        />
                      ))}
                    </div>
                  </section>}

                  {actions.length === 0 && !responseMessage && <div className="rounded-2xl border border-dashed border-line-strong bg-surface p-8 text-center text-[13px] text-ink-muted">
                    All proposed actions were removed.
                  </div>}
                </div>

                {actions.length > 0 && <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line bg-surface px-4 py-3 sm:px-6">
                  <span className="flex items-center gap-1.5 text-[11px] text-ink-muted">
                    <ShieldCheckIcon className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    Nothing changes until you apply
                  </span>
                  <div className="flex items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={continueChat}>
                      Skip changes
                    </Button>
                    <Button variant={hasDeletes && !hasCreates && !hasUpdates ? 'danger' : 'primary'} size="sm"
                      onClick={handleConfirm}>
                      {hasDeletes && !hasCreates && !hasUpdates
                        ? <Trash2Icon className="h-3.5 w-3.5" />
                        : <SparklesIcon className="h-3.5 w-3.5" />}
                      {confirmLabel}
                    </Button>
                  </div>
                </footer>}
                {composer}
              </div>
            )}
            {phase === 'success' && <div className="flex min-h-0 flex-col">
              <div className="min-h-0 overflow-y-auto bg-surface-alt px-5 py-6 sm:px-8"><div className="mx-auto max-w-[680px]">
                <div className="mb-5 flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ok-soft text-ok"><CheckCircle2Icon className="h-5 w-5" /></span>
                  <div>
                    <h3 className="text-[16px] font-semibold text-ink">Changes saved</h3>
                    <p className="mt-0.5 text-[12px] text-ink-muted">Your workspace is up to date.</p>
                  </div>
                </div>
                <ActionProgressList actions={actions} results={actionResults} workspace={ws} />
              </div></div>
              {composer}
            </div>}

            {phase === 'error' && <div className="min-h-0 overflow-y-auto bg-surface-alt px-5 py-6 sm:px-8">
              <div className="mx-auto max-w-[680px]">
                <div className="mb-5 flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-danger-soft text-danger"><AlertCircleIcon className="h-5 w-5" /></span>
                  <div>
                    <h3 className="text-[16px] font-semibold text-ink">{actionError ? 'Changes stopped' : 'Cove AI could not finish'}</h3>
                    <p role="alert" className="mt-1 text-[12.5px] leading-relaxed text-danger">{errorMsg}</p>
                  </div>
                </div>
                {actionError && actionResults.length > 0 && <ActionProgressList actions={actions} results={actionResults} workspace={ws} />}
                <div className="mt-5 flex flex-wrap justify-end gap-2">
                  {actionError && actions.length > 0 && !retryBlocked && <Button variant="primary" size="sm" onClick={handleConfirm}>Retry remaining</Button>}
                  <Button variant="secondary" size="sm" onClick={() => {
                    if (actionError && actions.length) setPhase('preview');
                    else { setPrompt(submittedPrompt); setPhase('input'); }
                  }}>{actionError && actions.length ? 'Review changes' : 'Try again'}</Button>
                  <Button variant="ghost" size="sm" onClick={closeCommandBar}>Close</Button>
                </div>
              </div>
            </div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
