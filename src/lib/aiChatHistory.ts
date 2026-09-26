export type AiChatTurnStatus = 'answered' | 'proposed' | 'applied' | 'not_applied' | 'partial';

export interface AiChatTurn {
  id: string;
  prompt: string;
  reply: string;
  actionSummaries: string[];
  status: AiChatTurnStatus;
}

export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const STORAGE_KEY = 'cove-ai-chat-session-v1';
const MAX_SAVED_TURNS = 50;
const MAX_CONTEXT_TURNS = 8;

function storage(): Storage | null {
  try { return typeof window === 'undefined' ? null : window.sessionStorage; }
  catch { return null; }
}

function validTurn(value: unknown): value is AiChatTurn {
  if (!value || typeof value !== 'object') return false;
  const turn = value as Partial<AiChatTurn>;
  return typeof turn.id === 'string' && typeof turn.prompt === 'string'
    && typeof turn.reply === 'string' && Array.isArray(turn.actionSummaries)
    && turn.actionSummaries.every((summary) => typeof summary === 'string')
    && ['answered', 'proposed', 'applied', 'not_applied', 'partial'].includes(turn.status ?? '');
}

export function loadAiChat(userId: string): AiChatTurn[] {
  try {
    const raw = storage()?.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { userId?: string; turns?: unknown };
    if (parsed.userId !== userId || !Array.isArray(parsed.turns)) return [];
    // Pending approvals cannot be resumed after a page reload.
    return parsed.turns.filter(validTurn).slice(-MAX_SAVED_TURNS).map((turn) =>
      turn.status === 'proposed' ? { ...turn, status: 'not_applied' as const } : turn);
  } catch { return []; }
}

export function saveAiChat(userId: string, turns: AiChatTurn[]): void {
  try { storage()?.setItem(STORAGE_KEY, JSON.stringify({ userId, turns: turns.slice(-MAX_SAVED_TURNS) })); }
  catch { /* Chat still works in memory if session storage is unavailable. */ }
}

export function clearAiChat(): void {
  try { storage()?.removeItem(STORAGE_KEY); }
  catch { /* Nothing persisted to clear. */ }
}

export function chatContext(turns: AiChatTurn[]): AiChatMessage[] {
  return turns.slice(-MAX_CONTEXT_TURNS).flatMap((turn): AiChatMessage[] => {
    const actions = turn.actionSummaries.slice(0, 30).join('; ');
    const outcome = actions ? `\n\nWorkspace changes ${turn.status === 'applied' ? 'applied' : turn.status === 'partial' ? 'partially applied' : 'proposed but not applied'}: ${actions}` : '';
    return [
      { role: 'user', content: turn.prompt.slice(0, 4_000) },
      { role: 'assistant', content: `${turn.reply.slice(0, 6_000)}${outcome}`.trim() || 'No answer was provided.' },
    ];
  });
}
