// ---------------------------------------------------------------------------
// Ollama REST API Client
//
// Thin wrapper that calls the local Ollama instance directly from the browser.
// Requires Ollama to be running with OLLAMA_ORIGINS=* (or the Vite origin).
// ---------------------------------------------------------------------------

interface OllamaModel {
  name: string;
  modified_at: string;
  size: number;
}

interface OllamaTagsResponse {
  models: OllamaModel[];
}

export interface OllamaChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface OllamaChatResponse {
  message: OllamaChatMessage;
  done: boolean;
}

// ─── Public API ─────────────────────────────────────────────────────────────

/**
 * Fetch the list of available model names from the Ollama instance.
 */
export async function listModels(baseUrl: string): Promise<string[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(`${normalizeUrl(baseUrl)}/api/tags`, { signal: controller.signal });
    if (!res.ok) throw new Error(`Ollama responded with ${res.status}`);
    const data: OllamaTagsResponse = await res.json();
    return (data.models ?? []).map((m) => m.name);
  } catch (error) {
    if (controller.signal.aborted) throw new Error('Ollama connection timed out after 10 seconds.');
    throw error;
  } finally { clearTimeout(timeout); }
}

/**
 * Send a chat completion request (non-streaming) and return the assistant's
 * response text.
 */
export async function chatCompletion(
  baseUrl: string,
  model: string,
  systemPrompt: string,
  userPrompt: string,
  signal?: AbortSignal,
  history: OllamaChatMessage[] = [],
): Promise<string> {
  if (signal?.aborted) throw new DOMException('AI request was cancelled.', 'AbortError');
  const messages: OllamaChatMessage[] = [
    { role: 'system', content: systemPrompt },
    ...history.filter((message) => message.role === 'user' || message.role === 'assistant'),
    { role: 'user', content: userPrompt },
  ];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new Error('AI request timed out after 60 seconds.')), 60_000);
  const abort = () => controller.abort(signal?.reason);
  signal?.addEventListener('abort', abort, { once: true });
  try {
    const res = await fetch(`${normalizeUrl(baseUrl)}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages, stream: false }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Ollama chat error ${res.status}: ${text}`);
    }

    const data: OllamaChatResponse = await res.json();
    return data.message?.content ?? '';
  } catch (error) {
    if (controller.signal.aborted && !signal?.aborted) throw new Error('AI request timed out after 60 seconds.');
    throw error;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}

/**
 * Verify that an Ollama instance is reachable and return its model list.
 */
export async function testConnection(
  baseUrl: string,
): Promise<{ ok: true; models: string[] } | { ok: false; error: string }> {
  try {
    const models = await listModels(baseUrl);
    return { ok: true, models };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return { ok: false, error: message };
  }
}

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Strip trailing slash for consistent URL construction. */
function normalizeUrl(url: string): string {
  return url.replace(/\/+$/, '');
}
