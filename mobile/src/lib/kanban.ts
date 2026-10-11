import type { Card } from './api';

export function insertionPosition(cards: Card[], moving: Card, columnId: string, beforeId?: string | null) {
  const ordered = cards.filter(card => card.boardId === moving.boardId && card.columnId === columnId && card.id !== moving.id).sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
  if (!beforeId) return (ordered.at(-1)?.position ?? 0) + 1000;
  const index = ordered.findIndex(card => card.id === beforeId);
  if (index < 0) throw new Error('The destination card changed. Refresh the board and try again.');
  const next = ordered[index].position;
  const previous = ordered[index - 1]?.position;
  const position = previous === undefined ? next - 1000 : previous + (next - previous) / 2;
  if (!Number.isFinite(position) || (previous !== undefined && (position <= previous || position >= next))) throw new Error('The card order changed. Refresh the board and try again.');
  return position;
}
