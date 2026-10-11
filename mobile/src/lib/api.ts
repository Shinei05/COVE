export type CoveUser = {
  id: string;
  name: string;
  email: string;
  timeZone: string;
  weekStartsOn: 0 | 1;
  onboarded: boolean;
  emailVerified: boolean;
};

export type Board = {
  id: string;
  name: string;
  description: string;
  starred: boolean;
  columns: { id: string; title: string }[];
  labels: { id: string; name: string; color: string }[];
};

export type Card = {
  id: string;
  position: number;
  boardId: string;
  columnId: string;
  title: string;
  description: string;
  dueDate: string | null;
  completed: boolean;
  labelIds: string[];
  createdAt: string;
  color?: string | null;
  checklists?: Checklist[];
  linkedEventId?: string | null;
};

export type CalendarSource = { id: string; name: string; color: string; visible: boolean };
export type CalendarEvent = {
  id: string;
  calendarId: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  timeZone: string;
  recurrence: {
    freq: 'none' | 'daily' | 'weekly' | 'monthly' | 'custom';
    interval: number;
    unit?: 'day' | 'week' | 'month';
    weekdays?: number[];
    until?: string | null;
  };
  color?: string | null;
  notes?: string;
  location?: string;
  reminderMinutes?: number | null;
  linkedCardId?: string | null;
};
export type DashboardNote = {
  id: string;
  title: string;
  kind: 'doc' | 'checklist';
  createdAt: string;
  updatedAt: string;
  folderId: string;
  locked: boolean;
  pinned: boolean;
  html?: string;
  items?: ChecklistItem[];
};
export type ChecklistItem = { id: string; text: string; done: boolean };
export type Checklist = { id: string; title: string; items: ChecklistItem[] };
export type NamedGroup = { id: string; name: string; description?: string };
export type Bookmark = { id: string; groupId: string; url: string; title: string; note: string; addedAt: string };
export type LibraryDocument = { id: string; shelfId: string; name: string; ext: string; size: number; uploadedAt: string; url: string; starred: boolean };

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

const baseUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');

export function apiConfigured() {
  return Boolean(baseUrl);
}

export async function apiRequest<T>(
  path: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE' = 'GET',
  body?: unknown,
  token?: string | null,
  extraHeaders?: Record<string, string>,
): Promise<T> {
  if (!baseUrl) {
    throw new Error('Set EXPO_PUBLIC_API_URL to a reachable Cove API address, then reload the app.');
  }
  if (!__DEV__ && !baseUrl.startsWith('https://')) {
    throw new Error('A released Cove app requires an HTTPS API address.');
  }
  let response: Response;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method,
      signal: controller.signal,
      headers: {
        ...extraHeaders,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error(controller.signal.aborted ? 'Cove API took too long to respond. Try again.' : 'Cove API is unreachable. Check the API address and your connection, then try again.');
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { code?: string; message?: string } | null;
    throw new ApiError(response.status, payload?.code ?? 'REQUEST_FAILED', payload?.message ?? `Request failed (${response.status}).`);
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
}
