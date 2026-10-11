// Client checklist IDs identify items only; the API always checks account ownership.
export function newItemId() { return `item-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`; }
