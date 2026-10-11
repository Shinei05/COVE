export type DropTarget = { columnId: string; beforeId: string | null };
type Rect = { x: number; y: number; width: number; height: number };

export function sameDropTarget(a: DropTarget | null, b: DropTarget | null) {
  return a?.columnId === b?.columnId && a?.beforeId === b?.beforeId;
}

export function locateDropTarget({ x, y, frame, offset, width, columns, cards, movingId, listFrames, listOffsets, cardFrames }: {
  x: number; y: number; frame: Rect; offset: number; width: number;
  columns: { id: string }[];
  cards: Record<string, { id: string }[]>;
  movingId: string;
  listFrames: Record<string, Rect>;
  listOffsets: Record<string, number>;
  cardFrames: Record<string, Rect>;
}): DropTarget | null {
  const localX = x - frame.x;
  const localY = y - frame.y;
  if (localX < 0 || localX > frame.width || localY < 0 || localY > frame.height) return null;
  const contentX = localX + offset - 12;
  const index = Math.floor(contentX / (width + 12));
  const column = columns[index];
  // The gap between columns is not a valid drop zone.
  if (!column || contentX - index * (width + 12) > width) return null;
  const list = listFrames[column.id];
  if (!list) return null;
  const contentY = localY - list.y + (listOffsets[column.id] ?? 0);
  const before = (cards[column.id] ?? []).find(card => {
    if (card.id === movingId) return false;
    const rect = cardFrames[card.id];
    return rect && contentY < rect.y + rect.height / 2;
  });
  return { columnId: column.id, beforeId: before?.id ?? null };
}

export function isUnchangedDrop(cards: { id: string; columnId: string }[], movingId: string, target: DropTarget) {
  const index = cards.findIndex(card => card.id === movingId);
  if (index < 0 || cards[index].columnId !== target.columnId) return false;
  const next = cards.slice(index + 1).find(card => card.columnId === target.columnId);
  return (next?.id ?? null) === target.beforeId;
}

export function edgeScrollVelocity(position: number, size: number, edge = 40, speed = 320) {
  if (position < 0 || position > size || size <= 0) return 0;
  if (position < edge) return -speed * (1 - position / edge);
  if (position > size - edge) return speed * (1 - (size - position) / edge);
  return 0;
}
