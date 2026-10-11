export type OverlayFrame = { x: number; y: number; width: number; height: number };

export function placeDropdown(anchor: OverlayFrame, viewport: OverlayFrame, desiredHeight: number, topInset: number, bottomInset: number, keyboardTop?: number) {
  const margin = 8;
  const topLimit = Math.min(viewport.height, topInset + margin);
  const bottomLimit = Math.max(topLimit, Math.min(viewport.height - bottomInset - margin, keyboardTop === undefined ? viewport.height : keyboardTop - viewport.y - margin));
  const anchorTop = anchor.y - viewport.y;
  const anchorBottom = anchorTop + anchor.height;
  const below = Math.max(0, bottomLimit - anchorBottom - 4);
  const above = Math.max(0, anchorTop - 4 - topLimit);
  const downward = below >= desiredHeight || below >= above;
  const available = downward ? below : above;
  // In very constrained windows, use the available overlay area instead of an offscreen anchor.
  const height = Math.min(desiredHeight, available >= 96 ? available : bottomLimit - topLimit);
  const width = Math.max(0, Math.min(anchor.width, viewport.width - margin * 2));
  const left = Math.max(margin, Math.min(anchor.x - viewport.x, viewport.width - width - margin));
  const preferredTop = downward ? anchorBottom + 4 : anchorTop - 4 - height;
  const top = Math.max(topLimit, Math.min(preferredTop, bottomLimit - height));
  return { left, top, width, maxHeight: Math.max(0, height) };
}
