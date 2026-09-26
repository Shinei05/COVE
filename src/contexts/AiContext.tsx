import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { AiConfig, AiExecutionResult } from '../types/ai';
import { DEFAULT_AI_CONFIG } from '../types/ai';
import { api } from '../lib/api';
import { chatCompletion } from '../lib/ollamaClient';
import { buildSystemPrompt, parseAiResponse } from '../lib/aiPrompt';
import { chatContext, clearAiChat, loadAiChat, saveAiChat, type AiChatTurn } from '../lib/aiChatHistory';
import type { WorkspaceSnapshot } from '../lib/aiPrompt';
import { useWorkspace } from './WorkspaceContext';
import { useSession } from './SessionContext';
import { useToast } from './ToastContext';

// ─── Context shape ──────────────────────────────────────────────────────────

interface AiContextValue {
  config: AiConfig;
  isConfigured: boolean;
  commandBarOpen: boolean;
  chatTurns: AiChatTurn[];
  appendChatTurn: (turn: AiChatTurn) => void;
  updateChatTurn: (id: string, patch: Partial<AiChatTurn>) => void;
  startNewChat: () => void;
  openCommandBar: () => void;
  closeCommandBar: () => void;
  saveConfig: (patch: Partial<AiConfig>) => Promise<void>;
  resetConfig: () => Promise<void>;
  runPrompt: (userText: string, signal?: AbortSignal) => Promise<AiExecutionResult>;
  runDirectPrompt: (systemPrompt: string, userText: string, signal?: AbortSignal) => Promise<string>;
}

const AiCtx = createContext<AiContextValue | null>(null);

// ─── Provider ───────────────────────────────────────────────────────────────

export function AiProvider({ children }: { children: React.ReactNode }) {
  const { success, error: toastError } = useToast();
  const [config, setConfig] = useState<AiConfig>(DEFAULT_AI_CONFIG);
  const [commandBarOpen, setCommandBarOpen] = useState(false);
  const [conversation, setConversation] = useState<{ ownerId: string | null; turns: AiChatTurn[] }>({ ownerId: null, turns: [] });
  const {
    calendars,
    events,
    boards,
    cards,
    noteFolders,
    notes,
    bookmarkGroups,
    bookmarks,
  } = useWorkspace();
  const { user, loading: sessionLoading } = useSession();
  const userId = user?.id;
  const chatTurns = useMemo(() => conversation.ownerId === userId ? conversation.turns : [], [conversation, userId]);

  useEffect(() => {
    if (sessionLoading) return;
    if (!userId) {
      clearAiChat();
      setConversation({ ownerId: null, turns: [] });
      setCommandBarOpen(false);
      return;
    }
    setConversation({ ownerId: userId, turns: loadAiChat(userId) });
  }, [userId, sessionLoading]);

  useEffect(() => {
    if (userId && conversation.ownerId === userId) saveAiChat(userId, conversation.turns);
  }, [conversation, userId]);

  const appendChatTurn = useCallback((turn: AiChatTurn) => {
    if (!userId) return;
    setConversation((previous) => ({ ownerId: userId,
      turns: [...(previous.ownerId === userId ? previous.turns : []), turn].slice(-50) }));
  }, [userId]);

  const updateChatTurn = useCallback((id: string, patch: Partial<AiChatTurn>) => {
    setConversation((previous) => ({ ...previous,
      turns: previous.turns.map((turn) => turn.id === id ? { ...turn, ...patch } : turn) }));
  }, []);

  const startNewChat = useCallback(() => {
    setConversation((previous) => ({ ...previous, turns: [] }));
    clearAiChat();
  }, []);

  // Load config from server when user changes
  useEffect(() => {
    if (sessionLoading) return;
    if (!userId) {
      setConfig(DEFAULT_AI_CONFIG);
      return;
    }
    api.get<AiConfig>('/ai-config').then(setConfig).catch(() => {/* use defaults */});
  }, [userId, sessionLoading]);

  const isConfigured = config.enabled && config.ollamaModel !== '';

  const openCommandBar = useCallback(() => {
    if (isConfigured) setCommandBarOpen(true);
  }, [isConfigured]);

  const closeCommandBar = useCallback(() => setCommandBarOpen(false), []);

  const saveConfig = useCallback(async (patch: Partial<AiConfig>) => {
    try {
      const next = await api.put<AiConfig>('/ai-config', { ...config, ...patch });
      setConfig(next);
      success('AI settings saved');
    } catch (cause) {
      toastError('Could not save AI settings', cause instanceof Error ? cause.message : undefined);
      throw cause;
    }
  }, [config, success, toastError]);

  const resetConfig = useCallback(async () => {
    try {
      const defaults = await api.delete<AiConfig>('/ai-config');
      setConfig(defaults);
      success('AI settings reset');
    } catch (cause) {
      toastError('Could not reset AI settings', cause instanceof Error ? cause.message : undefined);
      throw cause;
    }
  }, [success, toastError]);

  const runPrompt = useCallback(
    async (userText: string, signal?: AbortSignal): Promise<AiExecutionResult> => {
      try {
        const snapshot: WorkspaceSnapshot = {
          calendars,
          events,
          boards,
          cards,
          noteFolders,
          notes: notes.filter((note) => !note.locked),
          bookmarkGroups,
          bookmarks,
          timeZone: user?.timeZone ?? 'UTC',
        };

        const systemPrompt = buildSystemPrompt(snapshot);
        const raw = await chatCompletion(config.ollamaUrl, config.ollamaModel, systemPrompt, userText, signal, chatContext(chatTurns));
        return parseAiResponse(raw, snapshot);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Failed to reach AI.';
        return { ok: false, error: message };
      }
    },
    [
      calendars,
      events,
      boards,
      cards,
      noteFolders,
      notes,
      bookmarkGroups,
      bookmarks,
      config.ollamaUrl,
      config.ollamaModel,
      user?.timeZone,
      chatTurns,
    ],
  );

  const runDirectPrompt = useCallback(
    async (systemPrompt: string, userText: string, signal?: AbortSignal): Promise<string> => {
      if (!isConfigured) throw new Error('AI is not configured.');
      return chatCompletion(config.ollamaUrl, config.ollamaModel, systemPrompt, userText, signal);
    },
    [config.ollamaUrl, config.ollamaModel, isConfigured]
  );

  const value: AiContextValue = {
    config,
    isConfigured,
    commandBarOpen,
    chatTurns,
    appendChatTurn,
    updateChatTurn,
    startNewChat,
    openCommandBar,
    closeCommandBar,
    saveConfig,
    resetConfig,
    runPrompt,
    runDirectPrompt,
  };

  return <AiCtx.Provider value={value}>{children}</AiCtx.Provider>;
}

// ─── Hook ───────────────────────────────────────────────────────────────────

export function useAi(): AiContextValue {
  const ctx = useContext(AiCtx);
  if (!ctx) throw new Error('useAi must be used inside <AiProvider>');
  return ctx;
}
